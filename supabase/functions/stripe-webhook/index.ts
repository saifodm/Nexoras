import Stripe from "https://esm.sh/stripe@17.7.0?target=deno";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const stripeSecret = Deno.env.get("STRIPE_SECRET_KEY") || "";
const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET") || "";
const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

const stripe = stripeSecret.startsWith("sk_test_")
  ? new Stripe(stripeSecret, { apiVersion: "2024-06-20", httpClient: Stripe.createFetchHttpClient() })
  : null;
const admin = supabaseUrl && serviceRoleKey
  ? createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

function isoFromUnix(value: number | null | undefined) {
  return value ? new Date(value * 1000).toISOString() : null;
}

async function applySubscription(subscription: Stripe.Subscription) {
  if (!admin) throw new Error("Supabase service configuration is missing.");

  const item = subscription.items.data[0];
  const priceId = item?.price?.id;
  const metadata = subscription.metadata || {};
  const userId = metadata.nexora_user_id;
  if (!userId || !priceId) throw new Error("Subscription is missing Nexora user or price metadata.");

  const { data: catalogPrice, error: catalogError } = await admin
    .from("nexora_membership_prices")
    .select("plan_key, billing_interval")
    .eq("provider_price_id", priceId)
    .maybeSingle();
  if (catalogError) throw catalogError;
  if (!catalogPrice || catalogPrice.plan_key !== metadata.plan_key) {
    throw new Error("Stripe price does not match the Nexora membership catalog.");
  }

  const rawStatus = subscription.status;
  const allowedStatuses = ["incomplete", "trialing", "active", "past_due", "canceled"];
  const status = allowedStatuses.includes(rawStatus)
    ? rawStatus
    : rawStatus === "incomplete_expired" || rawStatus === "unpaid"
      ? "expired"
      : "canceled";
  const periodStart = isoFromUnix(
    (subscription as any).current_period_start ?? (item as any)?.current_period_start
  );
  const periodEnd = isoFromUnix(
    (subscription as any).current_period_end ?? (item as any)?.current_period_end
  );
  const trialStart = isoFromUnix(subscription.trial_start);
  const trialEnd = isoFromUnix(subscription.trial_end);
  const customerId = typeof subscription.customer === "string"
    ? subscription.customer
    : subscription.customer?.id || null;
  const canceledAt = isoFromUnix(subscription.canceled_at);
  const now = new Date();
  const periodStillValid = Boolean(periodEnd && new Date(periodEnd).getTime() > now.getTime());

  const { error: upsertError } = await admin
    .from("nexora_billing_subscriptions")
    .upsert({
      user_id: userId,
      plan_key: catalogPrice.plan_key,
      billing_interval: catalogPrice.billing_interval,
      provider: "stripe",
      provider_customer_id: customerId,
      provider_subscription_id: subscription.id,
      status,
      current_period_start: periodStart,
      current_period_end: periodEnd,
      trial_started_at: trialStart,
      trial_ends_at: trialEnd,
      cancel_at_period_end: subscription.cancel_at_period_end,
      canceled_at: canceledAt,
      updated_at: now.toISOString(),
    }, { onConflict: "provider,provider_subscription_id" });
  if (upsertError) throw upsertError;

  const { data: existingMembership, error: membershipReadError } = await admin
    .from("nexora_memberships")
    .select("source")
    .eq("user_id", userId)
    .maybeSingle();
  if (membershipReadError) throw membershipReadError;

  // Staff-granted memberships remain under staff control and are never overwritten by Stripe.
  if (existingMembership?.source === "admin") return;

  const shouldKeepAccess = periodStillValid && (
    ["active", "trialing", "past_due"].includes(status)
    || (status === "canceled" && subscription.cancel_at_period_end)
  );

  if (shouldKeepAccess) {
    const { error } = await admin.from("nexora_memberships").upsert({
      user_id: userId,
      plan: catalogPrice.plan_key,
      status: "active",
      source: "subscription",
      granted_by: null,
      starts_at: periodStart || now.toISOString(),
      expires_at: periodEnd,
      updated_at: now.toISOString(),
    }, { onConflict: "user_id" });
    if (error) throw error;
  } else {
    const { error } = await admin.from("nexora_memberships")
      .update({ status: "revoked", expires_at: periodEnd || now.toISOString(), updated_at: now.toISOString() })
      .eq("user_id", userId)
      .eq("source", "subscription");
    if (error) throw error;
  }
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return new Response("Method not allowed.", { status: 405 });
  if (!stripe || !webhookSecret || !admin) {
    return new Response("Stripe test webhook configuration is incomplete.", { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Missing Stripe signature.", { status: 400 });

  let event: Stripe.Event;
  try {
    const body = await request.text();
    event = await stripe.webhooks.constructEventAsync(
      body,
      signature,
      webhookSecret,
      undefined,
      Stripe.createSubtleCryptoProvider(),
    );
  } catch (error) {
    console.error("Stripe webhook signature verification failed:", error instanceof Error ? error.message : String(error));
    return new Response("Invalid Stripe signature.", { status: 400 });
  }

  const object = event.data.object as any;
  const safePayload = {
    id: event.id,
    type: event.type,
    created: event.created,
    object_id: object?.id || null,
  };

  let { data: ledger, error: ledgerError } = await admin
    .from("nexora_billing_events")
    .insert({
      provider: "stripe",
      provider_event_id: event.id,
      event_type: event.type,
      processing_status: "pending",
      payload: safePayload,
    })
    .select("id, processing_status")
    .maybeSingle();

  if (ledgerError?.code === "23505") {
    const existing = await admin
      .from("nexora_billing_events")
      .select("id, processing_status")
      .eq("provider", "stripe")
      .eq("provider_event_id", event.id)
      .maybeSingle();
    if (existing.error) return new Response("Could not read webhook event state.", { status: 500 });
    if (existing.data?.processing_status === "processed") return new Response("Already processed.", { status: 200 });
    ledger = existing.data;
    if (!ledger?.id) return new Response("Webhook event record is missing.", { status: 500 });
    const retry = await admin.from("nexora_billing_events")
      .update({ processing_status: "pending", last_error: null })
      .eq("id", ledger?.id);
    if (retry.error) return new Response("Could not retry webhook event.", { status: 500 });
  } else if (ledgerError) {
    console.error("Stripe event ledger insert failed:", ledgerError.message);
    return new Response("Could not record webhook event.", { status: 500 });
  }

  try {
    if (event.type.startsWith("customer.subscription.")) {
      await applySubscription(object as Stripe.Subscription);
    } else if (event.type === "checkout.session.completed") {
      const subscriptionId = typeof object.subscription === "string"
        ? object.subscription
        : object.subscription?.id;
      if (subscriptionId) {
        const subscription = await stripe.subscriptions.retrieve(subscriptionId);
        await applySubscription(subscription);
      }
    } else if (event.type === "invoice.payment_succeeded" || event.type === "invoice.payment_failed") {
      const subscriptionId = typeof object.subscription === "string"
        ? object.subscription
        : object.parent?.subscription_details?.subscription || null;
      if (subscriptionId) {
        const subscription = await stripe.subscriptions.retrieve(subscriptionId);
        await applySubscription(subscription);
      }
    }

    const complete = await admin.from("nexora_billing_events")
      .update({ processing_status: "processed", processed_at: new Date().toISOString(), last_error: null })
      .eq("id", ledger?.id);
    if (complete.error) throw complete.error;
    return new Response("Webhook processed.", { status: 200 });
  } catch (error) {
    const message = (error instanceof Error ? error.message : String(error || "Unknown webhook processing error")).slice(0, 1000);
    console.error("Stripe webhook processing failed:", message);
    await admin.from("nexora_billing_events")
      .update({ processing_status: "failed", last_error: message })
      .eq("id", ledger?.id);
    return new Response("Webhook processing failed.", { status: 500 });
  }
});
