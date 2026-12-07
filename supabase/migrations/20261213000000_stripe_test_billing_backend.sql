-- Stripe test-mode billing foundation for Nexora.
-- Live Stripe keys are explicitly rejected by the Edge Functions in this PR.

-- Make provider subscription IDs globally unique when present so webhook upserts
-- can safely use (provider, provider_subscription_id) as their conflict target.
drop index if exists public.nexora_billing_subscriptions_provider_id_idx;
create unique index nexora_billing_subscriptions_provider_id_idx
  on public.nexora_billing_subscriptions (provider, provider_subscription_id);

create unique index if not exists nexora_membership_prices_provider_price_id_idx
  on public.nexora_membership_prices (provider_price_id)
  where provider_price_id is not null;

create index if not exists nexora_billing_events_status_received_idx
  on public.nexora_billing_events (processing_status, received_at desc);

comment on index public.nexora_billing_subscriptions_provider_id_idx is
  'Unique provider subscription mapping used by verified, idempotent billing webhooks.';
comment on table public.nexora_billing_events is
  'Private Stripe webhook idempotency ledger. Only server-side service-role code should read or write provider event records.';
