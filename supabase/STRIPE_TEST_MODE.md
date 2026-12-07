# Nexora Stripe test-mode billing

This backend is test-mode only. The Edge Functions reject Stripe live secret keys (sk_live_). Do not add API keys or webhook secrets to the repository, the desktop app, or Vite environment variables.

## Required Supabase Edge Function secrets

Configure these in the Supabase project's Edge Function secrets:

- STRIPE_SECRET_KEY: a Stripe test secret key beginning with sk_test_.
- STRIPE_WEBHOOK_SECRET: the signing secret for the Stripe test webhook endpoint, beginning with whsec_.
- NEXORA_BILLING_SUCCESS_URL: trusted HTTPS return page after successful Checkout. It must be able to handle the session_id query parameter.
- NEXORA_BILLING_CANCEL_URL: trusted HTTPS return page after canceled Checkout.
- NEXORA_BILLING_RETURN_URL: trusted HTTPS return page from the Stripe Billing Portal.

Supabase supplies SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY to deployed Edge Functions. Never expose the service-role key to the client.

## Price catalog

Checkout reads the selected plan and interval from public.nexora_membership_prices. A row must have:
- is_active = true
- a positive amount_minor
- a Stripe test-mode Price ID in provider_price_id

The four plan/interval rows are intentionally inactive and have no prices until Nexora pricing and test catalog entries are approved. Checkout returns a clear unavailable response until then.

## Edge Functions

Deploy:
- create-checkout-session
- create-portal-session
- stripe-webhook

The first two require a signed-in Supabase user. The webhook has JWT verification disabled in supabase/config.toml because Stripe authenticates it with the signed webhook signature.

Configure the Stripe test webhook endpoint at:

https://YOUR_SUPABASE_PROJECT_REF.supabase.co/functions/v1/stripe-webhook

Subscribe it to these events:
- checkout.session.completed
- customer.subscription.created
- customer.subscription.updated
- customer.subscription.deleted
- invoice.payment_succeeded
- invoice.payment_failed

The webhook verifies the signature, records event IDs for retry-safe processing, checks the Stripe Price ID against Nexora's catalog, updates subscription history, and synchronizes subscription-backed membership entitlements. Staff-granted memberships are never overwritten.

## Current limitations

- No prices are activated by this change.
- The Membership Center buttons remain disabled until a separate client checkout/return-flow change is ready.
- This change does not start the 7-day Plus trial; trial consent and conversion handling will be implemented and tested separately.
- Do not use live Stripe keys. Any future live billing setup must be managed by an adult account owner who meets Stripe's eligibility requirements.
