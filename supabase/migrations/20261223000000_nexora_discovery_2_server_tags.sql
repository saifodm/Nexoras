-- Community Discovery 2.0 and Level 3 Elevate server tags.
alter table public.communities
  add column if not exists discovery_category text not null default 'Other',
  add column if not exists is_public boolean not null default true,
  add column if not exists server_tag text,
  add column if not exists server_tag_icon_url text;

alter table public.communities drop constraint if exists communities_discovery_category_check;
alter table public.communities add constraint communities_discovery_category_check
  check (discovery_category in ('Gaming','Art & Design','Music','Technology','Education','Community','Entertainment','Other'));
create unique index if not exists communities_server_tag_unique
  on public.communities (upper(server_tag)) where server_tag is not null;

drop function if exists public.nexora_get_discoverable_communities();
create function public.nexora_get_discoverable_communities()
returns table (id uuid,name text,description text,icon_url text,banner_url text,owner_id uuid,created_at timestamptz,discovery_tags text[],discovery_category text,member_count bigint,featured boolean)
language sql security definer set search_path=public
as $discovery$
 select c.id,c.name,c.description,c.icon_url,c.banner_url,c.owner_id,c.created_at,c.discovery_tags,c.discovery_category,
   (select count(*) from public.community_members cm where cm.community_id=c.id),
   ((select count(*) from public.nexora_elevate_active_boosts eb where eb.community_id=c.id)>=14)
 from public.communities c where c.is_discoverable=true and c.is_public=true
 order by ((select count(*) from public.nexora_elevate_active_boosts eb where eb.community_id=c.id)>=14) desc,
   (select count(*) from public.community_members cm where cm.community_id=c.id) desc,c.created_at desc limit 200;
$discovery$;
revoke all on function public.nexora_get_discoverable_communities() from public;
grant execute on function public.nexora_get_discoverable_communities() to authenticated;

create or replace function public.nexora_set_community_server_tag(_community_id uuid,_tag text,_icon_url text)
returns void language plpgsql security definer set search_path=public
as $tag$
declare v_tag text:=upper(trim(coalesce(_tag,'')));
begin
 if auth.uid() is null then raise exception 'Sign in to manage your server tag.'; end if;
 if not exists(select 1 from public.communities c where c.id=_community_id and c.owner_id=auth.uid()) and not exists(select 1 from public.nexora_user_roles r where r.user_id=auth.uid() and r.role='owner') then raise exception 'Only this server owner or Nexora Owner can manage its server tag.'; end if;
 if (select count(*) from public.nexora_elevate_active_boosts b where b.community_id=_community_id)<14 then raise exception 'Server Tags require Elevate Level 3 (14 active boosts).'; end if;
 if v_tag !~ '^[A-Z0-9]{4}$' then raise exception 'Server tags must contain exactly four letters or numbers.'; end if;
 if exists(select 1 from public.communities c where upper(c.server_tag)=v_tag and c.id<>_community_id) then raise exception 'That server tag is already in use.'; end if;
 update public.communities set server_tag=v_tag,server_tag_icon_url=nullif(trim(coalesce(_icon_url,'')),''),updated_at=now() where id=_community_id;
end;
$tag$;
revoke all on function public.nexora_set_community_server_tag(uuid,text,text) from public;
grant execute on function public.nexora_set_community_server_tag(uuid,text,text) to authenticated;

create or replace function public.nexora_clear_community_server_tag(_community_id uuid)
returns void language plpgsql security definer set search_path=public
as $tag$
begin
 if not exists(select 1 from public.communities c where c.id=_community_id and c.owner_id=auth.uid()) and not exists(select 1 from public.nexora_user_roles r where r.user_id=auth.uid() and r.role='owner') then raise exception 'Only this server owner or Nexora Owner can manage its server tag.'; end if;
 update public.communities set server_tag=null,server_tag_icon_url=null,updated_at=now() where id=_community_id;
end;
$tag$;
revoke all on function public.nexora_clear_community_server_tag(uuid) from public;
grant execute on function public.nexora_clear_community_server_tag(uuid) to authenticated;

create or replace function public.nexora_join_community_by_server_tag(_tag text)
returns uuid language plpgsql security definer set search_path=public
as $join$
declare v_community public.communities%rowtype;
begin
 if auth.uid() is null then raise exception 'Sign in to join a server.'; end if;
 select * into v_community from public.communities where upper(server_tag)=upper(trim(_tag)) and server_tag is not null;
 if not found then raise exception 'This server tag could not be found.'; end if;
 if not v_community.is_public then raise exception 'Private Server'; end if;
 if exists(select 1 from public.community_bans b where b.community_id=v_community.id and b.user_id=auth.uid()) then raise exception 'You are banned from this server.'; end if;
 insert into public.community_members(community_id,user_id) values(v_community.id,auth.uid()) on conflict do nothing;
 return v_community.id;
end;
$join$;
revoke all on function public.nexora_join_community_by_server_tag(text) from public;
grant execute on function public.nexora_join_community_by_server_tag(text) to authenticated;
