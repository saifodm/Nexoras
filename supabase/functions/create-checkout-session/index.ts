import Stripe from "https://esm.sh/stripe@17.7.0?target=deno";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json(405, { error: "Method not allowed." });

  const stripeSecret = Deno.env.get("STRIPE_SECRET_KEY") || "";
  if (!stripeSecret.startsWith("sk_test_")) {
    return json(503, { error: "Stripe test mode is not configured. Live keys are not accepted by this endpoint." });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const successUrl = Deno.env.get("NEXORA_BILLING_SUCCESS_URL");
  const cancelUrl = Deno.env.get("NEXORA_BILLING_CANCEL_URL");
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !successUrl || !cancelUrl) {
    return json(503, { error: "Billing server configuration is incomplete." });
  }
  try {
    if (new URL(successUrl).protocol !== "https:" || new URL(cancelUrl).protocol !== "https:") {
      return json(503, { error: "Billing return URLs must use HTTPS." });
    }
  } catch {
    return json(503, { error: "Billing return URLs are invalid." });
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json(401, { error: "Sign in to continue." });

  try {
    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: authError } = await authClient.auth.getUser();
    if (authError || !userData.user) return json(401, { error: "Your session is invalid or expired." });
    const user = userData.user;

    const body = await request.json();
    const planKey = body?.plan_key;
    const billingInterval = body?.billing_interval;
    if (!["plus", "plus_max"].includes(planKey) || !["monthly", "yearly"].includes(billingInterval)) {
      return json(400, { error: "Choose a valid Nexora plan and billing interval." });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: price, error: priceError } = await admin
      .from("nexora_membership_prices")
      .select("plan_key, billing_interval, currency, amount_minor, provider_price_id")
      .eq("plan_key", planKey)
      .eq("billing_interval", billingInterval)
      .eq("is_active", true)
      .maybeSingle();
    if (priceError) throw priceError;
    if (!price?.provider_price_id || !price.amount_minor) {
      return json(409, { error: "This plan is not available for checkout yet. Pricing has not been configured." });
    }

    const { data: membership, error: membershipError } = await admin
      .from("nexora_memberships")
      .select("source, status")
      .eq("user_id", user.id)
      .maybeSingle();
    if (membershipError) throw membershipError;
    if (membership?.source === "admin") {
      return json(409, { error: "This account has a staff-managed membership. Contact Nexora support before changing billing." });
    }

    const { data: subscriptions, error: subscriptionsError } = await admin
      .from("nexora_billing_subscriptions")
      .select("status, current_period_end")
      .eq("user_id", user.id)
      .in("status", ["active", "trialing", "past_due"]);
    if (subscriptionsError) throw subscriptionsError;
    const hasCurrentSubscription = (subscriptions || []).some((item) =>
      !item.current_period_end || new Date(item.current_period_end).getTime() > Date.now()
    );
    if (hasCurrentSubscription) {
      return json(409, { error: "An active subscription already exists. Use Billing settings to manage it." });
    }

    const stripe = new Stripe(stripeSecret, {
      apiVersion: "2024-06-20",
      httpClient: Stripe.createFetchHttpClient(),
    });
    const success = successUrl + (successUrl.includes("?") ? "&" : "?") + "session_id={CHECKOUT_SESSION_ID}";
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: price.provider_price_id, quantity: 1 }],
      success_url: success,
      cancel_url: cancelUrl,
      client_reference_id: user.id,
      ...(user.email ? { customer_email: user.email } : {}),
      metadata: {
        nexora_user_id: user.id,
        plan_key: planKey,
        billing_interval: billingInterval,
      },
      subscription_data: {
        metadata: {
          nexora_user_id: user.id,
          plan_key: planKey,
          billing_interval: billingInterval,
        },
      },
    }, {
      idempotencyKey: `nexora-checkout-${user.id}-${planKey}-${billingInterval}-${Math.floor(Date.now() / 60000)}`,
    });

    if (!session.url) return json(502, { error: "Stripe did not return a checkout URL." });
    return json(200, { url: session.url });
  } catch (error) {
    console.error("Nexora checkout session error:", error instanceof Error ? error.message : String(error));
    return json(500, { error: "Could not start checkout. Please try again later." });
  }
});
