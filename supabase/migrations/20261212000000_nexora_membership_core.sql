-- Nexora membership core foundation.
-- Extends the existing staff-granted nexora_memberships entitlement table.
-- No payment provider, checkout, or automatic charging is enabled by this migration.

create table if not exists public.nexora_membership_plans (
  plan_key text primary key check (plan_key in ('free', 'plus', 'plus_max')),
  display_name text not null,
  description text not null default '',
  is_available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.nexora_membership_plans (plan_key, display_name, description, is_available, sort_order)
values
  ('free', 'Nexora Free', 'Essential Nexora communication and community features.', true, 0),
  ('plus', 'Nexora Plus', 'Personalization, premium cosmetics and everyday convenience.', true, 1),
  ('plus_max', 'Nexora Plus Max', 'Advanced creation tools and the complete Nexora premium ecosystem.', true, 2)
on conflict (plan_key) do update
set display_name = excluded.display_name,
    description = excluded.description,
    is_available = excluded.is_available,
    sort_order = excluded.sort_order,
    updated_at = now();

create table if not exists public.nexora_membership_features (
  feature_key text primary key,
  display_name text not null,
  description text not null default '',
  category text not null default 'general',
  created_at timestamptz not null default now()
);

insert into public.nexora_membership_features (feature_key, display_name, description, category)
values
  ('basic_messaging', 'Basic messaging', 'Send and receive messages and direct messages.', 'core'),
  ('community_access', 'Community access', 'Join and participate in communities.', 'core'),
  ('voice_access', 'Voice access', 'Join voice and stage experiences.', 'core'),
  ('basic_profile', 'Basic profile', 'Use the standard Nexora profile.', 'profile'),
  ('profile_customization', 'Profile customization', 'Use additional profile layouts and customization options.', 'profile'),
  ('animated_avatar', 'Animated avatars', 'Use supported animated profile avatars.', 'profile'),
  ('exclusive_cosmetics', 'Exclusive cosmetics', 'Unlock Plus profile decorations and cosmetic collections.', 'profile'),
  ('custom_themes', 'Custom themes', 'Use premium Nexora themes and accent colors.', 'appearance'),
  ('plus_theme_editor', 'Advanced theme editor', 'Customize supported theme colors and appearance presets.', 'appearance'),
  ('notification_sounds', 'Custom notification sounds', 'Use custom notification sounds and sound packs.', 'appearance'),
  ('profile_music', 'Custom profile music', 'Display supported music selections on the profile.', 'profile'),
  ('dashboard_widgets', 'Personal dashboard widgets', 'Add supported widgets to the personal dashboard.', 'dashboard'),
  ('animated_app_interface', 'Animated app interface', 'Use supported premium interface animations.', 'appearance'),
  ('custom_loading_screens', 'Custom loading screens', 'Choose premium loading screen presets.', 'appearance'),
  ('larger_file_uploads', 'Larger file uploads', 'Use the Plus upload limit where enabled.', 'media'),
  ('cloud_media_gallery', 'Cloud media gallery', 'Organize supported personal media in a gallery.', 'media'),
  ('personal_analytics', 'Personal analytics', 'View personal usage and activity summaries.', 'analytics'),
  ('seasonal_collectibles', 'Seasonal collectibles', 'Unlock Plus seasonal cosmetic rewards.', 'rewards'),
  ('advanced_theme_builder', 'Advanced theme builder', 'Create, customize, import and publish advanced themes.', 'creator'),
  ('max_dashboard', 'Max Dashboard', 'Use advanced dashboard layouts and configuration.', 'dashboard'),
  ('advanced_profile_effects', 'Advanced profile effects', 'Use exclusive layered profile effects.', 'profile'),
  ('exclusive_max_collectibles', 'Max collectibles', 'Unlock Plus Max exclusive cosmetic collections.', 'rewards'),
  ('custom_interface_animations', 'Custom interface animations', 'Customize supported application animation settings.', 'appearance'),
  ('expanded_personal_storage', 'Expanded personal storage', 'Use the Plus Max storage allocation where enabled.', 'media'),
  ('custom_application_startup', 'Custom application startup', 'Customize the Nexora startup experience.', 'appearance'),
  ('premium_creator_tools', 'Premium creator tools', 'Use the Nexora Creator Control Room and creator utilities.', 'creator'),
  ('advanced_stream_customization', 'Advanced stream customization', 'Use advanced supported stream overlays and layouts.', 'creator'),
  ('advanced_media_gallery', 'Advanced media gallery', 'Use advanced albums, organization and media tools.', 'media'),
  ('advanced_personal_analytics', 'Advanced personal analytics', 'View expanded personal and creator analytics.', 'analytics'),
  ('workspace_profiles', 'Workspace profiles', 'Save and switch between multiple Nexora workspaces.', 'dashboard'),
  ('widget_builder', 'Widget builder', 'Create and configure supported dashboard widgets.', 'creator'),
  ('theme_publishing', 'Theme publishing', 'Publish themes to the Nexora theme marketplace.', 'creator'),
  ('premium_integrations', 'Premium integrations', 'Connect approved external services and integrations.', 'integrations'),
  ('early_access', 'Early access', 'Opt into selected preview features before general release.', 'extras'),
  ('max_experience_packs', 'Max experience packs', 'Unlock coordinated Max visual, sound and profile collections.', 'rewards')
on conflict (feature_key) do update
set display_name = excluded.display_name,
    description = excluded.description,
    category = excluded.category;

create table if not exists public.nexora_plan_features (
  plan_key text not null references public.nexora_membership_plans(plan_key) on delete cascade,
  feature_key text not null references public.nexora_membership_features(feature_key) on delete cascade,
  is_enabled boolean not null default true,
  limit_value bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (plan_key, feature_key),
  check (limit_value is null or limit_value >= 0)
);

insert into public.nexora_plan_features (plan_key, feature_key, is_enabled)
values
  ('free', 'basic_messaging', true),
  ('free', 'community_access', true),
  ('free', 'voice_access', true),
  ('free', 'basic_profile', true),
  ('plus', 'basic_messaging', true),
  ('plus', 'community_access', true),
  ('plus', 'voice_access', true),
  ('plus', 'basic_profile', true),
  ('plus', 'profile_customization', true),
  ('plus', 'animated_avatar', true),
  ('plus', 'exclusive_cosmetics', true),
  ('plus', 'custom_themes', true),
  ('plus', 'plus_theme_editor', true),
  ('plus', 'notification_sounds', true),
  ('plus', 'profile_music', true),
  ('plus', 'dashboard_widgets', true),
  ('plus', 'animated_app_interface', true),
  ('plus', 'custom_loading_screens', true),
  ('plus', 'larger_file_uploads', true),
  ('plus', 'cloud_media_gallery', true),
  ('plus', 'personal_analytics', true),
  ('plus', 'seasonal_collectibles', true),
  ('plus_max', 'basic_messaging', true),
  ('plus_max', 'community_access', true),
  ('plus_max', 'voice_access', true),
  ('plus_max', 'basic_profile', true),
  ('plus_max', 'profile_customization', true),
  ('plus_max', 'animated_avatar', true),
  ('plus_max', 'exclusive_cosmetics', true),
  ('plus_max', 'custom_themes', true),
  ('plus_max', 'plus_theme_editor', true),
  ('plus_max', 'notification_sounds', true),
  ('plus_max', 'profile_music', true),
  ('plus_max', 'dashboard_widgets', true),
  ('plus_max', 'animated_app_interface', true),
  ('plus_max', 'custom_loading_screens', true),
  ('plus_max', 'larger_file_uploads', true),
  ('plus_max', 'cloud_media_gallery', true),
  ('plus_max', 'personal_analytics', true),
  ('plus_max', 'seasonal_collectibles', true),
  ('plus_max', 'advanced_theme_builder', true),
  ('plus_max', 'max_dashboard', true),
  ('plus_max', 'advanced_profile_effects', true),
  ('plus_max', 'exclusive_max_collectibles', true),
  ('plus_max', 'custom_interface_animations', true),
  ('plus_max', 'expanded_personal_storage', true),
  ('plus_max', 'custom_application_startup', true),
  ('plus_max', 'premium_creator_tools', true),
  ('plus_max', 'advanced_stream_customization', true),
  ('plus_max', 'advanced_media_gallery', true),
  ('plus_max', 'advanced_personal_analytics', true),
  ('plus_max', 'workspace_profiles', true),
  ('plus_max', 'widget_builder', true),
  ('plus_max', 'theme_publishing', true),
  ('plus_max', 'premium_integrations', true),
  ('plus_max', 'early_access', true),
  ('plus_max', 'max_experience_packs', true)
on conflict (plan_key, feature_key) do update
set is_enabled = excluded.is_enabled;

-- Prices are intentionally inactive and unset until costs and provider setup are finalized.
create table if not exists public.nexora_membership_prices (
  id uuid primary key default gen_random_uuid(),
  plan_key text not null references public.nexora_membership_plans(plan_key) on delete cascade
    check (plan_key in ('plus', 'plus_max')),
  billing_interval text not null check (billing_interval in ('monthly', 'yearly')),
  currency text not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  amount_minor integer check (amount_minor is null or amount_minor > 0),
  provider_price_id text,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (plan_key, billing_interval)
);

insert into public.nexora_membership_prices (plan_key, billing_interval, currency, amount_minor, is_active)
values
  ('plus', 'monthly', 'EUR', null, false),
  ('plus', 'yearly', 'EUR', null, false),
  ('plus_max', 'monthly', 'EUR', null, false),
  ('plus_max', 'yearly', 'EUR', null, false)
on conflict (plan_key, billing_interval) do nothing;

create table if not exists public.nexora_billing_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_key text not null references public.nexora_membership_plans(plan_key)
    check (plan_key in ('plus', 'plus_max')),
  billing_interval text not null check (billing_interval in ('monthly', 'yearly')),
  provider text not null,
  provider_customer_id text,
  provider_subscription_id text,
  status text not null check (status in ('incomplete', 'trialing', 'active', 'past_due', 'canceled', 'expired')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  cancel_at_period_end boolean not null default false,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (current_period_end is null or current_period_start is null or current_period_end > current_period_start),
  check (trial_ends_at is null or trial_started_at is null or trial_ends_at > trial_started_at)
);

create unique index if not exists nexora_billing_subscriptions_provider_id_idx
  on public.nexora_billing_subscriptions (provider, provider_subscription_id)
  where provider_subscription_id is not null;

create index if not exists nexora_billing_subscriptions_user_status_idx
  on public.nexora_billing_subscriptions (user_id, status, updated_at desc);

-- One introductory Plus trial per account. A verified billing checkout/webhook
-- will create this record; the trial must not silently auto-convert without consent.
create table if not exists public.nexora_membership_trials (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan_key text not null default 'plus' check (plan_key = 'plus'),
  status text not null check (status in ('trialing', 'converted', 'expired', 'canceled')),
  started_at timestamptz not null,
  ends_at timestamptz not null,
  converted_at timestamptz,
  converted_subscription_id uuid references public.nexora_billing_subscriptions(id) on delete set null,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > started_at)
);

create table if not exists public.nexora_billing_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  provider_event_id text not null,
  event_type text not null,
  processing_status text not null default 'pending' check (processing_status in ('pending', 'processed', 'failed')),
  payload jsonb not null default '{}'::jsonb,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  last_error text,
  unique (provider, provider_event_id)
);

create table if not exists public.nexora_membership_audit_log (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  actor_user_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  plan_key text,
  billing_interval text,
  source text not null default 'system',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists nexora_membership_audit_user_created_idx
  on public.nexora_membership_audit_log (user_id, created_at desc);

-- Catalog data is readable to signed-in users; writes remain server-controlled.
alter table public.nexora_membership_plans enable row level security;
alter table public.nexora_membership_features enable row level security;
alter table public.nexora_plan_features enable row level security;
alter table public.nexora_membership_prices enable row level security;
alter table public.nexora_billing_subscriptions enable row level security;
alter table public.nexora_membership_trials enable row level security;
alter table public.nexora_billing_events enable row level security;
alter table public.nexora_membership_audit_log enable row level security;

drop policy if exists "Authenticated users can view membership plans" on public.nexora_membership_plans;
create policy "Authenticated users can view membership plans"
  on public.nexora_membership_plans for select to authenticated using (is_available);

drop policy if exists "Authenticated users can view membership features" on public.nexora_membership_features;
create policy "Authenticated users can view membership features"
  on public.nexora_membership_features for select to authenticated using (true);

drop policy if exists "Authenticated users can view plan features" on public.nexora_plan_features;
create policy "Authenticated users can view plan features"
  on public.nexora_plan_features for select to authenticated using (true);

drop policy if exists "Authenticated users can view active membership prices" on public.nexora_membership_prices;
create policy "Authenticated users can view active membership prices"
  on public.nexora_membership_prices for select to authenticated using (is_active);

drop policy if exists "Users can view their own billing subscriptions" on public.nexora_billing_subscriptions;
create policy "Users can view their own billing subscriptions"
  on public.nexora_billing_subscriptions for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Users can view their own membership trial" on public.nexora_membership_trials;
create policy "Users can view their own membership trial"
  on public.nexora_membership_trials for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Users and Nexora staff can view membership audit history" on public.nexora_membership_audit_log;
create policy "Users and Nexora staff can view membership audit history"
  on public.nexora_membership_audit_log for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.nexora_user_roles r
      where r.user_id = (select auth.uid())
        and r.role in ('owner', 'admin')
    )
  );

revoke all on public.nexora_membership_plans, public.nexora_membership_features,
  public.nexora_plan_features, public.nexora_membership_prices,
  public.nexora_billing_subscriptions, public.nexora_membership_trials,
  public.nexora_billing_events, public.nexora_membership_audit_log
  from anon, authenticated;

grant select on public.nexora_membership_plans, public.nexora_membership_features,
  public.nexora_plan_features to authenticated;
grant select on public.nexora_membership_prices to authenticated;
grant select on public.nexora_billing_subscriptions, public.nexora_membership_trials,
  public.nexora_membership_audit_log to authenticated;

-- Feature entitlement checks always resolve against the server-side membership row.
create or replace function public.nexora_has_membership_feature(_feature_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    auth.uid() is not null
    and exists (
      select 1
      from public.nexora_plan_features pf
      where pf.feature_key = _feature_key
        and pf.is_enabled
        and pf.plan_key = coalesce((
          select m.plan
          from public.nexora_memberships m
          where m.user_id = auth.uid()
            and m.status = 'active'
            and (m.expires_at is null or m.expires_at > now())
          limit 1
        ), 'free')
    );
$$;

revoke all on function public.nexora_has_membership_feature(text) from public;
grant execute on function public.nexora_has_membership_feature(text) to authenticated;

create or replace function public.nexora_get_my_membership_entitlements()
returns table (
  plan_key text,
  membership_status text,
  membership_source text,
  expires_at timestamptz,
  feature_keys text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  with effective_membership as (
    select m.plan, m.status, m.source, m.expires_at
    from public.nexora_memberships m
    where m.user_id = auth.uid()
      and m.status = 'active'
      and (m.expires_at is null or m.expires_at > now())
    limit 1
  )
  select
    coalesce(em.plan, 'free'),
    coalesce(em.status, 'free'),
    em.source,
    em.expires_at,
    coalesce((
      select array_agg(pf.feature_key order by pf.feature_key)
      from public.nexora_plan_features pf
      where pf.plan_key = coalesce(em.plan, 'free')
        and pf.is_enabled
    ), array[]::text[])
  from (select auth.uid() as user_id) u
  left join effective_membership em on true
  where u.user_id is not null;
$$;

revoke all on function public.nexora_get_my_membership_entitlements() from public;
grant execute on function public.nexora_get_my_membership_entitlements() to authenticated;

-- Eligibility only: actual trial activation is reserved for a verified checkout
-- that confirms the user's authorization for the post-trial billing terms.
create or replace function public.nexora_can_start_plus_trial()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    auth.uid() is not null
    and not exists (
      select 1 from public.nexora_membership_trials t
      where t.user_id = auth.uid()
    )
    and not exists (
      select 1 from public.nexora_memberships m
      where m.user_id = auth.uid()
        and m.status = 'active'
        and (m.expires_at is null or m.expires_at > now())
    );
$$;

revoke all on function public.nexora_can_start_plus_trial() from public;
grant execute on function public.nexora_can_start_plus_trial() to authenticated;

comment on table public.nexora_membership_prices is
  'Monthly and yearly price catalog. Prices remain inactive and unset until pricing and payment-provider configuration are approved.';
comment on table public.nexora_membership_trials is
  'One introductory Nexora Plus trial per account. Created by verified billing flow only; no automatic charge without explicit checkout consent.';
comment on table public.nexora_billing_events is
  'Private idempotency ledger for verified payment-provider webhooks. Never expose provider payloads to clients.';
comment on function public.nexora_can_start_plus_trial() is
  'Returns trial eligibility only. It does not start a trial or authorize a payment.';


-- Keep an append-only audit trail when staff or verified billing flows change
-- the effective entitlement row already used by Nexora's profile features.
create or replace function public.nexora_log_membership_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  audit_event text;
  audit_metadata jsonb;
begin
  if tg_op = 'INSERT' then
    audit_event := 'membership_granted';
    audit_metadata := jsonb_build_object(
      'status', new.status,
      'expires_at', new.expires_at,
      'source', new.source
    );
  else
    audit_event := case
      when old.status = 'active' and new.status <> 'active' then 'membership_revoked'
      when old.plan <> new.plan then 'membership_plan_changed'
      else 'membership_updated'
    end;
    audit_metadata := jsonb_build_object(
      'previous_plan', old.plan,
      'previous_status', old.status,
      'previous_expires_at', old.expires_at,
      'status', new.status,
      'expires_at', new.expires_at,
      'source', new.source
    );
  end if;

  insert into public.nexora_membership_audit_log (
    user_id, actor_user_id, event_type, plan_key, source, metadata
  )
  values (
    new.user_id,
    coalesce(new.granted_by, auth.uid()),
    audit_event,
    new.plan,
    new.source,
    audit_metadata
  );

  return new;
end;
$$;

revoke all on function public.nexora_log_membership_change() from public;

drop trigger if exists nexora_membership_audit_after_change on public.nexora_memberships;
create trigger nexora_membership_audit_after_change
after insert or update of plan, status, source, expires_at
on public.nexora_memberships
for each row execute function public.nexora_log_membership_change();
