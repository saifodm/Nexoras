-- Nexora Support Center and platform feature-control registry
create table if not exists public.nexora_support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null check (char_length(subject) between 4 and 120),
  message text not null check (char_length(message) between 10 and 5000),
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  admin_response text,
  assigned_to uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists nexora_support_tickets_status_created_idx
  on public.nexora_support_tickets(status, created_at desc);
create index if not exists nexora_support_tickets_user_created_idx
  on public.nexora_support_tickets(user_id, created_at desc);

alter table public.nexora_support_tickets enable row level security;

drop policy if exists "Users can create their own support tickets" on public.nexora_support_tickets;
create policy "Users can create their own support tickets"
  on public.nexora_support_tickets for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "Users and staff can read support tickets" on public.nexora_support_tickets;
create policy "Users and staff can read support tickets"
  on public.nexora_support_tickets for select to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.nexora_user_roles r
      where r.user_id = auth.uid() and r.role in ('owner', 'admin', 'moderator')
    )
  );

drop policy if exists "Platform staff can update support tickets" on public.nexora_support_tickets;
create policy "Platform staff can update support tickets"
  on public.nexora_support_tickets for update to authenticated
  using (
    exists (
      select 1 from public.nexora_user_roles r
      where r.user_id = auth.uid() and r.role in ('owner', 'admin', 'moderator')
    )
  )
  with check (
    exists (
      select 1 from public.nexora_user_roles r
      where r.user_id = auth.uid() and r.role in ('owner', 'admin', 'moderator')
    )
  );

grant select, insert, update on public.nexora_support_tickets to authenticated;

create table if not exists public.nexora_platform_feature_flags (
  flag_key text primary key check (flag_key ~ '^[a-z][a-z0-9_]{2,63}$'),
  enabled boolean not null default true,
  description text not null default '',
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.nexora_platform_feature_flags enable row level security;

drop policy if exists "Platform staff can read feature flags" on public.nexora_platform_feature_flags;
create policy "Platform staff can read feature flags"
  on public.nexora_platform_feature_flags for select to authenticated
  using (
    exists (
      select 1 from public.nexora_user_roles r
      where r.user_id = auth.uid() and r.role in ('owner', 'admin', 'moderator')
    )
  );

drop policy if exists "Platform admins can manage feature flags" on public.nexora_platform_feature_flags;
create policy "Platform admins can manage feature flags"
  on public.nexora_platform_feature_flags for all to authenticated
  using (
    exists (
      select 1 from public.nexora_user_roles r
      where r.user_id = auth.uid() and r.role in ('owner', 'admin')
    )
  )
  with check (
    exists (
      select 1 from public.nexora_user_roles r
      where r.user_id = auth.uid() and r.role in ('owner', 'admin')
    )
  );

grant select, insert, update, delete on public.nexora_platform_feature_flags to authenticated;

insert into public.nexora_platform_feature_flags(flag_key, enabled, description)
values
  ('theme_marketplace', true, 'Controls availability of the Theme Marketplace'),
  ('cloud_media_gallery', true, 'Controls availability of the Cloud Media Gallery'),
  ('premium_cosmetics', true, 'Controls availability of premium profile cosmetics'),
  ('creator_tools', true, 'Controls availability of creator tools'),
  ('nexora_elevate', true, 'Controls availability of Nexora Elevate'),
  ('new_community_creation', true, 'Controls whether members can create new communities')
on conflict (flag_key) do nothing;
