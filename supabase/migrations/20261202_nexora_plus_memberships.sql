-- Nexora Plus and Nexora Plus Max membership entitlements.
-- Run once in Supabase SQL Editor after merging this PR. Payments are intentionally not enabled.

create table if not exists public.nexora_memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null check (plan in ('plus', 'plus_max')),
  status text not null default 'active' check (status in ('active', 'revoked')),
  source text not null default 'admin' check (source in ('admin', 'subscription')),
  granted_by uuid references auth.users(id) on delete set null,
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists nexora_memberships_status_idx
  on public.nexora_memberships (status, plan);

alter table public.nexora_memberships enable row level security;

drop policy if exists "Members and Nexora staff can view memberships" on public.nexora_memberships;
create policy "Members and Nexora staff can view memberships"
  on public.nexora_memberships
  for select
  to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1
      from public.nexora_user_roles r
      where r.user_id = auth.uid()
        and r.role in ('owner', 'admin')
    )
  );

revoke insert, update, delete on public.nexora_memberships from anon, authenticated;
grant select on public.nexora_memberships to authenticated;

create or replace function public.nexora_admin_set_membership(
  _target_user_id uuid,
  _plan text,
  _active boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1
    from public.nexora_user_roles r
    where r.user_id = auth.uid()
      and r.role in ('owner', 'admin')
  ) then
    raise exception 'Only Nexora Owner and Admin accounts can manage memberships.';
  end if;

  if _target_user_id is null then
    raise exception 'Choose a member first.';
  end if;

  if _active and _plan not in ('plus', 'plus_max') then
    raise exception 'Choose a valid Nexora Plus plan.';
  end if;

  insert into public.nexora_memberships (
    user_id, plan, status, source, granted_by, starts_at, expires_at, updated_at
  )
  values (
    _target_user_id,
    coalesce(_plan, 'plus'),
    case when _active then 'active' else 'revoked' end,
    'admin',
    auth.uid(),
    now(),
    null,
    now()
  )
  on conflict (user_id) do update
  set plan = case when _active then excluded.plan else public.nexora_memberships.plan end,
      status = case when _active then 'active' else 'revoked' end,
      source = 'admin',
      granted_by = auth.uid(),
      starts_at = case when _active then now() else public.nexora_memberships.starts_at end,
      expires_at = null,
      updated_at = now();
end;
$$;

revoke all on function public.nexora_admin_set_membership(uuid, text, boolean) from public;
grant execute on function public.nexora_admin_set_membership(uuid, text, boolean) to authenticated;
