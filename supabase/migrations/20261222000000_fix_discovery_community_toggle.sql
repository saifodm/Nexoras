-- Update community discovery through a narrow owner-checked RPC.
-- Supabase UPDATE can return no error when RLS filters out every row, which
-- made the client show a success notice even though the setting was unchanged.
create or replace function public.nexora_set_community_discoverability(
  _community_id uuid,
  _enabled boolean,
  _tags text[] default '{}'
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to update community discovery.';
  end if;

  update public.communities
  set is_discoverable = coalesce(_enabled, false),
      discovery_tags = coalesce(_tags, '{}'::text[])
  where id = _community_id
    and owner_id = auth.uid();

  if not found then
    raise exception 'Only the community owner can change discovery settings.';
  end if;

  return true;
end;
$$;

revoke all on function public.nexora_set_community_discoverability(uuid, boolean, text[]) from public;
grant execute on function public.nexora_set_community_discoverability(uuid, boolean, text[]) to authenticated;
