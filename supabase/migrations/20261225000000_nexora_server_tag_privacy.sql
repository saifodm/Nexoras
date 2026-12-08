create or replace function public.nexora_set_community_publicity(_community_id uuid,_is_public boolean)
returns void language plpgsql security definer set search_path=public
as $privacy$
begin
 if auth.uid() is null or (not exists(select 1 from public.communities c where c.id=_community_id and c.owner_id=auth.uid()) and not exists(select 1 from public.nexora_user_roles r where r.user_id=auth.uid() and r.role='owner')) then
  raise exception 'Only this community owner can change server privacy.';
 end if;
 update public.communities set is_public=coalesce(_is_public,false), updated_at=now() where id=_community_id;
end;
$privacy$;
revoke all on function public.nexora_set_community_publicity(uuid,boolean) from public;
grant execute on function public.nexora_set_community_publicity(uuid,boolean) to authenticated;
