-- Nexora community suite: onboarding, events, backups, and lightweight analytics.
-- All management RPCs enforce community management on the server.

create table if not exists public.nexora_community_onboarding (
  community_id uuid primary key references public.communities(id) on delete cascade,
  welcome_title text not null default 'Welcome to our community' check (char_length(welcome_title) <= 100),
  welcome_message text not null default '' check (char_length(welcome_message) <= 1500),
  rules jsonb not null default '[]'::jsonb check (jsonb_typeof(rules) = 'array'),
  require_rules_acceptance boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.nexora_community_onboarding_completions (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  accepted_rules_at timestamptz not null default now(),
  primary key (community_id, user_id)
);

create table if not exists public.nexora_community_events (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 3000),
  starts_at timestamptz not null,
  ends_at timestamptz,
  location text not null default '' check (char_length(location) <= 160),
  channel_id uuid references public.channels(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create index if not exists nexora_community_events_upcoming_idx
  on public.nexora_community_events(community_id, starts_at);

create table if not exists public.nexora_community_event_rsvps (
  event_id uuid not null references public.nexora_community_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  response text not null check (response in ('going','interested')),
  updated_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create table if not exists public.nexora_community_backups (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete restrict,
  label text not null default 'Manual backup' check (char_length(label) between 1 and 100),
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists nexora_community_backups_recent_idx
  on public.nexora_community_backups(community_id, created_at desc);

alter table public.nexora_community_onboarding enable row level security;
alter table public.nexora_community_onboarding_completions enable row level security;
alter table public.nexora_community_events enable row level security;
alter table public.nexora_community_event_rsvps enable row level security;
alter table public.nexora_community_backups enable row level security;

drop policy if exists "Members can view onboarding settings" on public.nexora_community_onboarding;
create policy "Members can view onboarding settings" on public.nexora_community_onboarding
for select to authenticated using (public.nexora_is_community_member(community_id, auth.uid()));
drop policy if exists "Members can view own onboarding completion" on public.nexora_community_onboarding_completions;
create policy "Members can view own onboarding completion" on public.nexora_community_onboarding_completions
for select to authenticated using (user_id = auth.uid());
drop policy if exists "Members can view community events" on public.nexora_community_events;
create policy "Members can view community events" on public.nexora_community_events
for select to authenticated using (public.nexora_is_community_member(community_id, auth.uid()));
drop policy if exists "Members can view event RSVPs" on public.nexora_community_event_rsvps;
create policy "Members can view event RSVPs" on public.nexora_community_event_rsvps
for select to authenticated using (
  user_id = auth.uid() or exists (
    select 1 from public.nexora_community_events e
    where e.id = event_id and public.nexora_is_community_member(e.community_id, auth.uid())
  )
);
drop policy if exists "Managers can view community backups" on public.nexora_community_backups;
create policy "Managers can view community backups" on public.nexora_community_backups
for select to authenticated using (public.nexora_can_manage_community(community_id));

revoke insert, update, delete on public.nexora_community_onboarding from anon, authenticated;
revoke insert, update, delete on public.nexora_community_onboarding_completions from anon, authenticated;
revoke insert, update, delete on public.nexora_community_events from anon, authenticated;
revoke insert, update, delete on public.nexora_community_event_rsvps from anon, authenticated;
revoke insert, update, delete on public.nexora_community_backups from anon, authenticated;
grant select on public.nexora_community_onboarding, public.nexora_community_onboarding_completions,
  public.nexora_community_events, public.nexora_community_event_rsvps,
  public.nexora_community_backups to authenticated;

create or replace function public.nexora_community_save_onboarding(
  _community_id uuid, _welcome_title text, _welcome_message text,
  _rules jsonb, _require_rules_acceptance boolean
) returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.nexora_can_manage_community(_community_id) then
    raise exception 'You do not have permission to manage this community.';
  end if;
  if char_length(btrim(coalesce(_welcome_title,''))) not between 1 and 100
    or char_length(coalesce(_welcome_message,'')) > 1500
    or jsonb_typeof(coalesce(_rules,'[]'::jsonb)) <> 'array'
    or jsonb_array_length(coalesce(_rules,'[]'::jsonb)) > 20 then
    raise exception 'Invalid onboarding configuration.';
  end if;
  insert into public.nexora_community_onboarding(
    community_id,welcome_title,welcome_message,rules,require_rules_acceptance,updated_at
  ) values (
    _community_id,btrim(_welcome_title),coalesce(_welcome_message,''),
    coalesce(_rules,'[]'::jsonb),coalesce(_require_rules_acceptance,true),now()
  )
  on conflict (community_id) do update set
    welcome_title=excluded.welcome_title,welcome_message=excluded.welcome_message,
    rules=excluded.rules,require_rules_acceptance=excluded.require_rules_acceptance,
    updated_at=now();
end;
$$;
revoke all on function public.nexora_community_save_onboarding(uuid,text,text,jsonb,boolean) from public, anon;
grant execute on function public.nexora_community_save_onboarding(uuid,text,text,jsonb,boolean) to authenticated;

create or replace function public.nexora_community_complete_onboarding(_community_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.nexora_is_community_member(_community_id,auth.uid()) then
    raise exception 'Join this community before completing onboarding.';
  end if;
  insert into public.nexora_community_onboarding_completions(community_id,user_id,accepted_rules_at)
  values (_community_id,auth.uid(),now())
  on conflict (community_id,user_id) do update set accepted_rules_at=now();
end;
$$;
revoke all on function public.nexora_community_complete_onboarding(uuid) from public, anon;
grant execute on function public.nexora_community_complete_onboarding(uuid) to authenticated;

create or replace function public.nexora_community_create_event(
  _community_id uuid,_title text,_description text,_starts_at timestamptz,
  _ends_at timestamptz,_location text,_channel_id uuid
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  if not public.nexora_can_manage_community(_community_id) then
    raise exception 'You do not have permission to create community events.';
  end if;
  if char_length(btrim(coalesce(_title,''))) not between 1 and 120 or _starts_at is null
    or (_ends_at is not null and _ends_at <= _starts_at) then
    raise exception 'Enter a valid event title and schedule.';
  end if;
  if _channel_id is not null and not exists (
    select 1 from public.channels c where c.id=_channel_id and c.community_id=_community_id
  ) then raise exception 'The selected channel does not belong to this community.'; end if;
  insert into public.nexora_community_events(
    community_id,created_by,title,description,starts_at,ends_at,location,channel_id
  ) values (
    _community_id,auth.uid(),btrim(_title),coalesce(_description,''),_starts_at,
    _ends_at,nullif(btrim(coalesce(_location,'')),''),_channel_id
  ) returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.nexora_community_create_event(uuid,text,text,timestamptz,timestamptz,text,uuid) from public, anon;
grant execute on function public.nexora_community_create_event(uuid,text,text,timestamptz,timestamptz,text,uuid) to authenticated;

create or replace function public.nexora_community_rsvp_event(_event_id uuid,_response text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_community_id uuid;
begin
  if auth.uid() is null or _response not in ('going','interested') then raise exception 'Invalid RSVP.'; end if;
  select community_id into v_community_id from public.nexora_community_events where id=_event_id;
  if v_community_id is null or not public.nexora_is_community_member(v_community_id,auth.uid()) then
    raise exception 'Join this community to RSVP.';
  end if;
  insert into public.nexora_community_event_rsvps(event_id,user_id,response,updated_at)
  values (_event_id,auth.uid(),_response,now())
  on conflict (event_id,user_id) do update set response=excluded.response,updated_at=now();
end;
$$;
revoke all on function public.nexora_community_rsvp_event(uuid,text) from public, anon;
grant execute on function public.nexora_community_rsvp_event(uuid,text) to authenticated;

create or replace function public.nexora_community_create_backup(_community_id uuid,_label text default 'Manual backup')
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_snapshot jsonb;
begin
  if not public.nexora_can_manage_community(_community_id) then raise exception 'You cannot back up this community.'; end if;
  select jsonb_build_object(
    'format','nexora-community-backup-v1',
    'community_id',_community_id,
    'created_at',now(),
    'categories',coalesce((select jsonb_agg(to_jsonb(c) order by c.position) from public.community_channel_categories c where c.community_id=_community_id),'[]'::jsonb),
    'channels',coalesce((select jsonb_agg(jsonb_build_object('name',c.name,'type',c.type,'category_id',c.category_id,'position',c.position,'description',c.description,'user_limit',c.user_limit,'bitrate',c.bitrate) order by c.created_at) from public.channels c where c.community_id=_community_id),'[]'::jsonb)
  ) into v_snapshot;
  insert into public.nexora_community_backups(community_id,created_by,label,snapshot)
  values (_community_id,auth.uid(),left(coalesce(nullif(btrim(_label),''),'Manual backup'),100),v_snapshot)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.nexora_community_create_backup(uuid,text) from public, anon;
grant execute on function public.nexora_community_create_backup(uuid,text) to authenticated;

create or replace function public.nexora_community_restore_backup(_backup_id uuid)
returns integer language plpgsql security definer set search_path = ''
as $$
declare v_backup public.nexora_community_backups%rowtype; v_category jsonb; v_channel jsonb;
  v_map jsonb := '{}'::jsonb; v_new_category uuid; v_added integer := 0; v_old_id text;
begin
  select * into v_backup from public.nexora_community_backups where id=_backup_id;
  if not found or not public.nexora_can_manage_community(v_backup.community_id) then
    raise exception 'Backup not found or permission denied.';
  end if;
  if v_backup.snapshot->>'format' <> 'nexora-community-backup-v1' then raise exception 'Unsupported backup format.'; end if;
  for v_category in select value from jsonb_array_elements(coalesce(v_backup.snapshot->'categories','[]'::jsonb))
  loop
    v_old_id := v_category->>'id';
    select id into v_new_category from public.community_channel_categories
      where community_id=v_backup.community_id and lower(name)=lower(v_category->>'name') limit 1;
    if v_new_category is null then
      insert into public.community_channel_categories(community_id,name,position,created_by)
      values (v_backup.community_id,left(coalesce(v_category->>'name','Restored category'),80),
        greatest(coalesce((v_category->>'position')::integer,0),0),auth.uid())
      returning id into v_new_category;
      v_added := v_added + 1;
    end if;
    v_map := v_map || jsonb_build_object(v_old_id,v_new_category);
    v_new_category := null;
  end loop;
  for v_channel in select value from jsonb_array_elements(coalesce(v_backup.snapshot->'channels','[]'::jsonb))
  loop
    if not exists (select 1 from public.channels where community_id=v_backup.community_id and lower(name)=lower(v_channel->>'name')) then
      insert into public.channels(name,type,created_by,community_id,category_id,position,description,user_limit,bitrate)
      values (
        left(coalesce(v_channel->>'name','restored-channel'),80),
        case when v_channel->>'type' in ('text','voice','stage') then v_channel->>'type' else 'text' end,
        auth.uid(),v_backup.community_id,
        case when v_channel->>'category_id' is null then null else (v_map->>(v_channel->>'category_id'))::uuid end,
        greatest(coalesce((v_channel->>'position')::integer,0),0),
        coalesce(v_channel->>'description',''),
        greatest(coalesce((v_channel->>'user_limit')::integer,0),0),
        greatest(coalesce((v_channel->>'bitrate')::integer,64000),8000)
      );
      v_added := v_added + 1;
    end if;
  end loop;
  return v_added;
end;
$$;
revoke all on function public.nexora_community_restore_backup(uuid) from public, anon;
grant execute on function public.nexora_community_restore_backup(uuid) to authenticated;

create or replace function public.nexora_community_get_suite_analytics(_community_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_result jsonb;
begin
  if not public.nexora_can_manage_community(_community_id) then raise exception 'You cannot view community analytics.'; end if;
  select jsonb_build_object(
    'members',(select count(*) from public.community_members where community_id=_community_id),
    'channels',(select count(*) from public.channels where community_id=_community_id),
    'upcoming_events',(select count(*) from public.nexora_community_events where community_id=_community_id and starts_at >= now()),
    'event_rsvps',(select count(*) from public.nexora_community_event_rsvps r join public.nexora_community_events e on e.id=r.event_id where e.community_id=_community_id),
    'onboarding_completions',(select count(*) from public.nexora_community_onboarding_completions where community_id=_community_id)
  ) into v_result;
  return v_result;
end;
$$;
revoke all on function public.nexora_community_get_suite_analytics(uuid) from public, anon;
grant execute on function public.nexora_community_get_suite_analytics(uuid) to authenticated;


-- Advanced AutoMod: block mass-mention floods without changing the existing rules API.
alter table public.nexora_automod_settings
  add column if not exists block_mass_mentions boolean not null default false,
  add column if not exists max_mentions_per_message integer not null default 5
    check (max_mentions_per_message between 2 and 20);

alter table public.nexora_automod_events
  drop constraint if exists nexora_automod_events_rule_key_check;
alter table public.nexora_automod_events
  add constraint nexora_automod_events_rule_key_check
  check (rule_key in ('invite_link','external_link','banned_word','spam','mass_mentions'));

create or replace function public.nexora_automod_save_advanced_settings(
  _community_id uuid,_block_mass_mentions boolean,_max_mentions_per_message integer
) returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.nexora_automod_can_manage(_community_id) then
    raise exception 'Only the server owner or Nexora staff can manage AutoMod.';
  end if;
  if _max_mentions_per_message is null or _max_mentions_per_message < 2 or _max_mentions_per_message > 20 then
    raise exception 'Mention limit must be between 2 and 20.';
  end if;
  insert into public.nexora_automod_settings(community_id,block_mass_mentions,max_mentions_per_message,updated_by,updated_at)
  values (_community_id,coalesce(_block_mass_mentions,false),_max_mentions_per_message,auth.uid(),now())
  on conflict (community_id) do update set
    block_mass_mentions=excluded.block_mass_mentions,
    max_mentions_per_message=excluded.max_mentions_per_message,
    updated_by=excluded.updated_by,updated_at=now();
end;
$$;
revoke all on function public.nexora_automod_save_advanced_settings(uuid,boolean,integer) from public, anon;
grant execute on function public.nexora_automod_save_advanced_settings(uuid,boolean,integer) to authenticated;

create or replace function public.nexora_automod_filter_mass_mentions()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_community_id uuid;
  v_settings public.nexora_automod_settings%rowtype;
  v_mention_count integer;
begin
  select community_id into v_community_id from public.channels where id=new.channel_id;
  if v_community_id is null then return new; end if;
  if exists (select 1 from public.nexora_user_roles where user_id=new.user_id and role in ('owner','admin'))
    or exists (select 1 from public.communities where id=v_community_id and owner_id=new.user_id) then
    return new;
  end if;
  select * into v_settings from public.nexora_automod_settings where community_id=v_community_id;
  if not found or not v_settings.block_mass_mentions then return new; end if;
  select count(*) into v_mention_count
  from regexp_matches(coalesce(new.content,''),'(@everyone|@here|<@!?[0-9]{5,})','gi');
  if v_mention_count >= v_settings.max_mentions_per_message then
    insert into public.nexora_automod_events(community_id,channel_id,user_id,rule_key,reason,content_excerpt)
    values (v_community_id,new.channel_id,new.user_id,'mass_mentions',
      'A message exceeded the server mass-mention limit.',left(coalesce(new.content,''),500));
    return null;
  end if;
  return new;
end;
$$;
drop trigger if exists nexora_automod_filter_mass_mentions_before_insert on public.messages;
create trigger nexora_automod_filter_mass_mentions_before_insert
before insert on public.messages
for each row execute function public.nexora_automod_filter_mass_mentions();
revoke all on function public.nexora_automod_filter_mass_mentions() from public, anon, authenticated;
