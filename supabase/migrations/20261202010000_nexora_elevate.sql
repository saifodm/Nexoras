-- Nexora Elevate: server boosts, Plus Max entitlements, admin grants and transfers.
-- Run in Supabase SQL Editor after merging this PR. Purchases are recorded only by a trusted payment webhook.

create table if not exists public.nexora_elevate_boosts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null check (source in ('plus_max', 'purchased', 'admin')),
  community_id uuid references public.communities(id) on delete set null,
  granted_by uuid references auth.users(id) on delete set null,
  last_transferred_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists nexora_elevate_boosts_community_idx
  on public.nexora_elevate_boosts (community_id) where community_id is not null;
create index if not exists nexora_elevate_boosts_user_idx
  on public.nexora_elevate_boosts (user_id, source);

alter table public.nexora_elevate_boosts enable row level security;
drop policy if exists "Authenticated users can view server boosts" on public.nexora_elevate_boosts;
create policy "Authenticated users can view server boosts"
  on public.nexora_elevate_boosts for select to authenticated
  using (auth.uid() is not null);
revoke insert, update, delete on public.nexora_elevate_boosts from anon, authenticated;
grant select on public.nexora_elevate_boosts to authenticated;

create or replace view public.nexora_elevate_active_boosts
as
select
  b.id,
  b.user_id,
  b.source,
  b.community_id,
  b.granted_by,
  b.last_transferred_at,
  b.created_at,
  b.updated_at,
  case
    when b.last_transferred_at is null then null
    else b.last_transferred_at + interval '7 days'
  end as transfer_available_at
from public.nexora_elevate_boosts b
where
  b.source <> 'plus_max'
  or exists (
    select 1
    from public.nexora_memberships m
    where m.user_id = b.user_id
      and m.plan = 'plus_max'
      and m.status = 'active'
      and (m.expires_at is null or m.expires_at > now())
  );

grant select on public.nexora_elevate_active_boosts to authenticated;

create or replace function public.nexora_elevate_sync_plus_max_boosts(_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_active boolean;
  v_count integer;
begin
  select exists (
    select 1
    from public.nexora_memberships m
    where m.user_id = _user_id
      and m.plan = 'plus_max'
      and m.status = 'active'
      and (m.expires_at is null or m.expires_at > now())
  ) into v_active;

  if not v_active then
    delete from public.nexora_elevate_boosts
    where user_id = _user_id and source = 'plus_max';
    return;
  end if;

  select count(*) into v_count
  from public.nexora_elevate_boosts
  where user_id = _user_id and source = 'plus_max';

  if v_count < 2 then
    insert into public.nexora_elevate_boosts (user_id, source)
    select _user_id, 'plus_max'
    from generate_series(1, 2 - v_count);
  end if;
end;
$$;

create or replace function public.nexora_elevate_sync_my_plus_max_boosts()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to sync your Elevate boosts.';
  end if;
  perform public.nexora_elevate_sync_plus_max_boosts(auth.uid());
end;
$$;

revoke all on function public.nexora_elevate_sync_plus_max_boosts(uuid) from public, anon, authenticated;
revoke all on function public.nexora_elevate_sync_my_plus_max_boosts() from public, anon;
grant execute on function public.nexora_elevate_sync_my_plus_max_boosts() to authenticated;

create or replace function public.nexora_elevate_membership_sync_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.nexora_elevate_sync_plus_max_boosts(new.user_id);
  return new;
end;
$$;

drop trigger if exists nexora_elevate_membership_sync on public.nexora_memberships;
create trigger nexora_elevate_membership_sync
after insert or update of plan, status, expires_at
on public.nexora_memberships
for each row execute function public.nexora_elevate_membership_sync_trigger();

create or replace function public.nexora_elevate_transfer_boost(
  _boost_id uuid,
  _community_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_boost public.nexora_elevate_boosts%rowtype;
  v_is_staff boolean;
begin
  if auth.uid() is null then
    raise exception 'Sign in to transfer a boost.';
  end if;
  if _community_id is null then
    raise exception 'Choose a server to boost.';
  end if;

  select exists (
    select 1 from public.nexora_user_roles
    where user_id = auth.uid() and role in ('owner', 'admin')
  ) into v_is_staff;

  select * into v_boost
  from public.nexora_elevate_boosts
  where id = _boost_id and user_id = auth.uid()
  for update;

  if not found then
    raise exception 'That boost is not available on your account.';
  end if;

  if v_boost.source = 'plus_max' and not exists (
    select 1 from public.nexora_memberships m
    where m.user_id = auth.uid()
      and m.plan = 'plus_max'
      and m.status = 'active'
      and (m.expires_at is null or m.expires_at > now())
  ) then
    raise exception 'Your Nexora Plus Max membership is not active.';
  end if;

  if not exists (
    select 1 from public.community_members
    where user_id = auth.uid() and community_id = _community_id
  ) then
    raise exception 'Join that server before boosting it.';
  end if;

  if v_boost.community_id = _community_id then
    return;
  end if;

  if not v_is_staff
    and v_boost.last_transferred_at is not null
    and now() < v_boost.last_transferred_at + interval '7 days'
  then
    raise exception 'This boost can be transferred again after the 7-day cooldown.';
  end if;

  update public.nexora_elevate_boosts
  set community_id = _community_id,
      last_transferred_at = case when v_is_staff then last_transferred_at else now() end,
      updated_at = now()
  where id = _boost_id;
end;
$$;

revoke all on function public.nexora_elevate_transfer_boost(uuid, uuid) from public, anon;
grant execute on function public.nexora_elevate_transfer_boost(uuid, uuid) to authenticated;

create or replace function public.nexora_admin_manage_elevate_boost(
  _target_user_id uuid,
  _grant boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.nexora_user_roles
    where user_id = auth.uid() and role in ('owner', 'admin')
  ) then
    raise exception 'Only Nexora Owner and Admin accounts can manage Elevate boosts.';
  end if;
  if _target_user_id is null then
    raise exception 'Choose a member first.';
  end if;

  if _grant then
    insert into public.nexora_elevate_boosts (user_id, source, granted_by)
    values (_target_user_id, 'admin', auth.uid());
  else
    delete from public.nexora_elevate_boosts
    where id = (
      select id
      from public.nexora_elevate_boosts
      where user_id = _target_user_id and source = 'admin'
      order by created_at desc
      limit 1
    );
    if not found then
      raise exception 'This member has no admin-granted boosts to remove.';
    end if;
  end if;
end;
$$;

revoke all on function public.nexora_admin_manage_elevate_boost(uuid, boolean) from public, anon;
grant execute on function public.nexora_admin_manage_elevate_boost(uuid, boolean) to authenticated;

-- A boost stops counting if its owner leaves or is removed from the server.
create or replace function public.nexora_elevate_unassign_on_member_leave()
returns trigger
language plpgsql
security definer
set search_path = public
as $elevate$
begin
  update public.nexora_elevate_boosts
  set community_id = null, updated_at = now()
  where user_id = old.user_id and community_id = old.community_id;
  return old;
end;
$elevate$;

drop trigger if exists nexora_elevate_member_leave on public.community_members;
create trigger nexora_elevate_member_leave
after delete on public.community_members
for each row execute function public.nexora_elevate_unassign_on_member_leave();

-- Existing Plus Max members receive their two account boosts immediately.
do $$
declare r record;
begin
  for r in
    select user_id from public.nexora_memberships
    where plan = 'plus_max'
      and status = 'active'
      and (expires_at is null or expires_at > now())
  loop
    perform public.nexora_elevate_sync_plus_max_boosts(r.user_id);
  end loop;
end;
$$;
