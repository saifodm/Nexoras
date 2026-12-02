-- Nexora XP progression and staff-awarded profile badges.
create table if not exists public.nexora_xp_profiles (user_id uuid primary key references auth.users(id) on delete cascade, xp bigint not null default 0 check (xp >= 0), level integer not null default 1 check (level >= 1), updated_at timestamptz not null default now());
create table if not exists public.nexora_xp_events (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, reason text not null, source_id text not null, xp_awarded integer not null check (xp_awarded > 0), earned_at timestamptz not null default now(), unique(user_id,reason,source_id));
create index if not exists nexora_xp_events_user_earned_idx on public.nexora_xp_events(user_id,earned_at desc);
create table if not exists public.nexora_user_badges (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, badge_key text not null check (badge_key in ('gamer','creator','artist','developer','community-builder','active-member','veteran','legend')), source text not null check (source in ('xp','admin')), granted_by uuid references auth.users(id) on delete set null, granted_at timestamptz not null default now(), unique(user_id,badge_key));
alter table public.nexora_xp_profiles enable row level security;
alter table public.nexora_xp_events enable row level security;
alter table public.nexora_user_badges enable row level security;
drop policy if exists "Authenticated users can view Nexora XP" on public.nexora_xp_profiles;
create policy "Authenticated users can view Nexora XP" on public.nexora_xp_profiles for select to authenticated using (true);
drop policy if exists "Users can view Nexora badge awards" on public.nexora_user_badges;
create policy "Users can view Nexora badge awards" on public.nexora_user_badges for select to authenticated using (true);
drop policy if exists "Users can view their own XP events" on public.nexora_xp_events;
create policy "Users can view their own XP events" on public.nexora_xp_events for select to authenticated using (user_id=auth.uid());
revoke insert,update,delete on public.nexora_xp_profiles from anon,authenticated;
revoke insert,update,delete on public.nexora_xp_events from anon,authenticated;
revoke insert,update,delete on public.nexora_user_badges from anon,authenticated;
grant select on public.nexora_xp_profiles,public.nexora_user_badges,public.nexora_xp_events to authenticated;

create or replace function public.nexora_apply_xp(_user_id uuid,_amount integer,_reason text,_source_id text)
returns integer language plpgsql security definer set search_path=public,auth as $$
declare current_xp bigint; next_xp bigint;
begin
 if _user_id is null or _amount is null or _amount<=0 or _source_id is null then return 0; end if;
 insert into public.nexora_xp_profiles(user_id) values(_user_id) on conflict(user_id) do nothing;
 select xp into current_xp from public.nexora_xp_profiles where user_id=_user_id for update;
 if _reason in ('channel_message','direct_message') and exists(select 1 from public.nexora_xp_events where user_id=_user_id and reason in ('channel_message','direct_message') and earned_at>now()-interval '60 seconds') then return 0; end if;
 insert into public.nexora_xp_events(user_id,reason,source_id,xp_awarded) values(_user_id,_reason,_source_id,_amount) on conflict(user_id,reason,source_id) do nothing;
 if not found then return 0; end if;
 next_xp:=current_xp+_amount;
 update public.nexora_xp_profiles set xp=next_xp,level=floor(sqrt(next_xp::numeric/100))::integer+1,updated_at=now() where user_id=_user_id;
 if next_xp>=500 then insert into public.nexora_user_badges(user_id,badge_key,source) values(_user_id,'gamer','xp') on conflict(user_id,badge_key) do nothing; end if;
 if next_xp>=1000 then insert into public.nexora_user_badges(user_id,badge_key,source) values(_user_id,'active-member','xp') on conflict(user_id,badge_key) do nothing; end if;
 if next_xp>=5000 then insert into public.nexora_user_badges(user_id,badge_key,source) values(_user_id,'veteran','xp') on conflict(user_id,badge_key) do nothing; end if;
 if next_xp>=10000 then insert into public.nexora_user_badges(user_id,badge_key,source) values(_user_id,'legend','xp') on conflict(user_id,badge_key) do nothing; end if;
 return _amount;
end;
$$;
revoke all on function public.nexora_apply_xp(uuid,integer,text,text) from public,anon,authenticated;

create or replace function public.nexora_award_message_xp() returns trigger language plpgsql security definer set search_path=public,auth as $$
begin
 if coalesce(length(trim(new.content)),0)>=2 then perform public.nexora_apply_xp(new.user_id,15,'channel_message',new.id::text); end if;
 return new;
end;
$$;
create or replace function public.nexora_award_dm_xp() returns trigger language plpgsql security definer set search_path=public,auth as $$
declare conversation_status text;
begin
 select status into conversation_status from public.dm_conversations where id=new.conversation_id;
 if conversation_status='accepted' and coalesce(length(trim(new.content)),0)>=2 then perform public.nexora_apply_xp(new.sender_id,15,'direct_message',new.id::text); end if;
 return new;
end;
$$;
drop trigger if exists nexora_messages_award_xp on public.messages;
create trigger nexora_messages_award_xp after insert on public.messages for each row execute function public.nexora_award_message_xp();
drop trigger if exists nexora_dm_messages_award_xp on public.dm_messages;
create trigger nexora_dm_messages_award_xp after insert on public.dm_messages for each row execute function public.nexora_award_dm_xp();

create or replace function public.nexora_claim_daily_xp() returns integer language plpgsql security definer set search_path=public,auth as $$
declare current_user_id uuid:=auth.uid(); today_key text:=to_char(timezone('utc',now())::date,'YYYY-MM-DD');
begin
 if current_user_id is null then raise exception 'Authentication required'; end if;
 return public.nexora_apply_xp(current_user_id,20,'daily_login',today_key);
end;
$$;
grant execute on function public.nexora_claim_daily_xp() to authenticated;

create or replace function public.nexora_admin_manage_badge(_target_user_id uuid,_badge_key text,_grant boolean)
returns void language plpgsql security definer set search_path=public,auth as $$
declare caller_role text;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select role into caller_role from public.nexora_user_roles where user_id=auth.uid();
 if caller_role not in ('owner','admin') then raise exception 'Only Nexora Owner and Admin can manage official badges'; end if;
 if _badge_key not in ('gamer','creator','artist','developer','community-builder','active-member','veteran','legend') then raise exception 'Unknown badge'; end if;
 if _grant then
  insert into public.nexora_user_badges(user_id,badge_key,source,granted_by) values(_target_user_id,_badge_key,'admin',auth.uid()) on conflict(user_id,badge_key) do update set source='admin',granted_by=auth.uid(),granted_at=now();
 else
  delete from public.nexora_user_badges where user_id=_target_user_id and badge_key=_badge_key and source='admin';
 end if;
end;
$$;
grant execute on function public.nexora_admin_manage_badge(uuid,text,boolean) to authenticated;
