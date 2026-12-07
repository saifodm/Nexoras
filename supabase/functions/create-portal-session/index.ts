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
  const returnUrl = Deno.env.get("NEXORA_BILLING_RETURN_URL");
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !returnUrl) {
    return json(503, { error: "Billing server configuration is incomplete." });
  }
  try {
    if (new URL(returnUrl).protocol !== "https:") {
      return json(503, { error: "Billing return URL must use HTTPS." });
    }
  } catch {
    return json(503, { error: "Billing return URL is invalid." });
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

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: subscription, error: subscriptionError } = await admin
      .from("nexora_billing_subscriptions")
      .select("provider_customer_id, status, current_period_end")
      .eq("user_id", userData.user.id)
      .eq("provider", "stripe")
      .in("status", ["active", "trialing", "past_due"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (subscriptionError) throw subscriptionError;
    if (!subscription?.provider_customer_id) {
      return json(404, { error: "No Stripe customer is linked to this account yet." });
    }

    const stripe = new Stripe(stripeSecret, {
      apiVersion: "2024-06-20",
      httpClient: Stripe.createFetchHttpClient(),
    });
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: subscription.provider_customer_id,
      return_url: returnUrl,
    });
    return json(200, { url: portalSession.url });
  } catch (error) {
    console.error("Nexora billing portal error:", error instanceof Error ? error.message : String(error));
    return json(500, { error: "Could not open billing settings. Please try again later." });
  }
});
