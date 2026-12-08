create or replace function public.nexora_set_community_discoverability_v2(_community_id uuid,_enabled boolean,_tags text[],_category text)
returns boolean language plpgsql security definer set search_path=public
as $discovery$
begin
 if auth.uid() is null then raise exception 'Sign in to manage community discovery.'; end if;
 if not exists(select 1 from public.communities c where c.id=_community_id and c.owner_id=auth.uid()) then raise exception 'Only this community owner can change discovery settings.'; end if;
 if coalesce(_category,'Other') not in ('Gaming','Art & Design','Music','Technology','Education','Community','Entertainment','Other') then raise exception 'Choose a valid discovery category.'; end if;
 update public.communities set is_discoverable=coalesce(_enabled,false),
   discovery_tags=coalesce(_tags,'{}'), discovery_category=coalesce(_category,'Other'), updated_at=now()
 where id=_community_id and owner_id=auth.uid();
 return found;
end;
$discovery$;
revoke all on function public.nexora_set_community_discoverability_v2(uuid,boolean,text[],text) from public;
grant execute on function public.nexora_set_community_discoverability_v2(uuid,boolean,text[],text) to authenticated;
