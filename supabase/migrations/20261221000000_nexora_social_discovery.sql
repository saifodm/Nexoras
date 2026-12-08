-- Opt-in social discovery for public communities and member profiles.
alter table public.communities
  add column if not exists is_discoverable boolean not null default false,
  add column if not exists discovery_tags text[] not null default '{}';

-- Expose only curated public community fields through a narrow RPC. Do not
-- broaden the communities table SELECT policy because the app's server rail
-- reads that table as the user's joined-community list.
create or replace function public.nexora_get_discoverable_communities()
returns table (
  id uuid,
  name text,
  description text,
  icon_url text,
  banner_url text,
  owner_id uuid,
  created_at timestamptz,
  discovery_tags text[]
)
language sql
security definer
set search_path = public
as $discovery$
  select c.id, c.name, c.description, c.icon_url, c.banner_url,
         c.owner_id, c.created_at, c.discovery_tags
  from public.communities c
  where c.is_discoverable = true
  order by c.created_at desc
  limit 100;
$discovery$;

revoke all on function public.nexora_get_discoverable_communities() from public;
grant execute on function public.nexora_get_discoverable_communities() to authenticated;

create table if not exists public.nexora_discovery_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  discoverable boolean not null default false,
  interests text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint nexora_discovery_interests_limit check (cardinality(interests) <= 10)
);

alter table public.nexora_discovery_profiles enable row level security;
drop policy if exists "Members can view opted-in discovery profiles" on public.nexora_discovery_profiles;
create policy "Members can view opted-in discovery profiles"
  on public.nexora_discovery_profiles for select to authenticated
  using (discoverable = true or user_id = auth.uid());

drop policy if exists "Members manage their own discovery profile" on public.nexora_discovery_profiles;
create policy "Members manage their own discovery profile"
  on public.nexora_discovery_profiles for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on public.nexora_discovery_profiles to authenticated;

create or replace function public.nexora_join_discoverable_community(_community_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to join a community.';
  end if;

  if not exists (
    select 1 from public.communities
    where id = _community_id and is_discoverable = true
  ) then
    raise exception 'This community is not publicly discoverable.';
  end if;

  if exists (
    select 1 from public.community_bans
    where community_id = _community_id and user_id = auth.uid()
  ) then
    raise exception 'You are banned from this community.';
  end if;

  insert into public.community_members (community_id, user_id)
  values (_community_id, auth.uid())
  on conflict do nothing;
end;
$$;

revoke all on function public.nexora_join_discoverable_community(uuid) from public;
grant execute on function public.nexora_join_discoverable_community(uuid) to authenticated;
