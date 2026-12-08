-- Enrich profile server-tag lookups for the Discord-style tag preview card.
drop function if exists public.nexora_get_profile_server_tags(uuid[]);
create function public.nexora_get_profile_server_tags(_user_ids uuid[])
returns table (
  user_id uuid,
  community_id uuid,
  server_tag text,
  server_tag_icon_url text,
  community_name text,
  icon_url text,
  is_public boolean,
  community_description text,
  banner_url text,
  community_created_at timestamptz,
  member_count bigint,
  featured boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $profile_server_tags$
  select
    p.id,
    c.id,
    c.server_tag,
    c.server_tag_icon_url,
    case when coalesce(c.is_public, true) or exists (
      select 1 from public.community_members viewer_membership
      where viewer_membership.community_id = c.id and viewer_membership.user_id = auth.uid()
    ) then c.name else null end,
    case when coalesce(c.is_public, true) or exists (
      select 1 from public.community_members viewer_membership
      where viewer_membership.community_id = c.id and viewer_membership.user_id = auth.uid()
    ) then c.icon_url else null end,
    coalesce(c.is_public, true),
    case when coalesce(c.is_public, true) or exists (
      select 1 from public.community_members viewer_membership
      where viewer_membership.community_id = c.id and viewer_membership.user_id = auth.uid()
    ) then c.description else null end,
    case when coalesce(c.is_public, true) or exists (
      select 1 from public.community_members viewer_membership
      where viewer_membership.community_id = c.id and viewer_membership.user_id = auth.uid()
    ) then c.banner_url else null end,
    case when coalesce(c.is_public, true) or exists (
      select 1 from public.community_members viewer_membership
      where viewer_membership.community_id = c.id and viewer_membership.user_id = auth.uid()
    ) then c.created_at else null end,
    case when coalesce(c.is_public, true) or exists (
      select 1 from public.community_members viewer_membership
      where viewer_membership.community_id = c.id and viewer_membership.user_id = auth.uid()
    ) then (select count(*) from public.community_members cm where cm.community_id = c.id) else null end,
    case when coalesce(c.is_public, true) or exists (
      select 1 from public.community_members viewer_membership
      where viewer_membership.community_id = c.id and viewer_membership.user_id = auth.uid()
    ) then ((select count(*) from public.nexora_elevate_active_boosts eb where eb.community_id = c.id) >= 14) else false end
  from public.profiles p
  join public.communities c on c.id::text = p.profile_showcase ->> 'selected_server_tag_community_id'
  where auth.uid() is not null
    and coalesce(cardinality(_user_ids), 0) between 1 and 250
    and p.id = any(_user_ids)
    and c.server_tag is not null;
$profile_server_tags$;
revoke all on function public.nexora_get_profile_server_tags(uuid[]) from public;
grant execute on function public.nexora_get_profile_server_tags(uuid[]) to authenticated;
