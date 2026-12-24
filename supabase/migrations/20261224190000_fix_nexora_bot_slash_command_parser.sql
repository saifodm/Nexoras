-- Nexora Bot complete community suite
create table if not exists public.nexora_bot_settings (
 community_id uuid primary key references public.communities(id) on delete cascade,
 welcome_enabled boolean not null default false, welcome_message text not null default 'Welcome {user} to {server}!',
 goodbye_enabled boolean not null default false, goodbye_message text not null default '{user} has left {server}.',
 updated_by uuid references auth.users(id) on delete set null, updated_at timestamptz not null default now(),
 check(char_length(welcome_message)<=1000), check(char_length(goodbye_message)<=1000)
);
create table if not exists public.nexora_bot_warnings (
 id uuid primary key default gen_random_uuid(), community_id uuid not null references public.communities(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade, moderator_id uuid not null references auth.users(id) on delete cascade,
 reason text not null default 'No reason provided', created_at timestamptz not null default now()
);
create index if not exists nexora_bot_warnings_lookup_idx on public.nexora_bot_warnings(community_id,user_id,created_at desc);
create table if not exists public.nexora_bot_timeouts (
 community_id uuid not null references public.communities(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade,
 expires_at timestamptz not null, moderator_id uuid not null references auth.users(id) on delete cascade, reason text not null default '',
 primary key(community_id,user_id)
);
create table if not exists public.nexora_bot_channel_controls (
 channel_id uuid primary key references public.channels(id) on delete cascade,
 slowmode_seconds integer not null default 0 check(slowmode_seconds between 0 and 21600), locked boolean not null default false,
 updated_by uuid references auth.users(id) on delete set null, updated_at timestamptz not null default now()
);
create table if not exists public.nexora_bot_polls (
 id uuid primary key default gen_random_uuid(), community_id uuid not null references public.communities(id) on delete cascade,
 channel_id uuid not null references public.channels(id) on delete cascade, created_by uuid not null references auth.users(id) on delete cascade,
 question text not null check(char_length(question) between 1 and 240),
 options jsonb not null check(jsonb_typeof(options)='array' and jsonb_array_length(options) between 2 and 6), created_at timestamptz not null default now()
);
create table if not exists public.nexora_bot_poll_votes (
 poll_id uuid not null references public.nexora_bot_polls(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade,
 option_index integer not null check(option_index between 0 and 5), created_at timestamptz not null default now(), primary key(poll_id,user_id)
);
create table if not exists public.nexora_bot_suggestions (
 id uuid primary key default gen_random_uuid(), community_id uuid not null references public.communities(id) on delete cascade,
 channel_id uuid not null references public.channels(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade,
 suggestion text not null check(char_length(suggestion) between 1 and 2000), status text not null default 'open' check(status in ('open','accepted','declined')),
 created_at timestamptz not null default now()
);
alter table public.nexora_bot_settings enable row level security;
alter table public.nexora_bot_warnings enable row level security;
alter table public.nexora_bot_timeouts enable row level security;
alter table public.nexora_bot_channel_controls enable row level security;
alter table public.nexora_bot_polls enable row level security;
alter table public.nexora_bot_poll_votes enable row level security;
alter table public.nexora_bot_suggestions enable row level security;
drop policy if exists "Members read bot settings" on public.nexora_bot_settings;
create policy "Members read bot settings" on public.nexora_bot_settings for select to authenticated using(public.nexora_is_community_member(community_id,auth.uid()));
drop policy if exists "Members read bot polls" on public.nexora_bot_polls;
create policy "Members read bot polls" on public.nexora_bot_polls for select to authenticated using(public.nexora_is_community_member(community_id,auth.uid()));
drop policy if exists "Members read poll votes" on public.nexora_bot_poll_votes;
create policy "Members read poll votes" on public.nexora_bot_poll_votes for select to authenticated using(user_id=auth.uid() or exists(select 1 from public.nexora_bot_polls p where p.id=poll_id and public.nexora_is_community_member(p.community_id,auth.uid())));
drop policy if exists "Members read suggestions" on public.nexora_bot_suggestions;
create policy "Members read suggestions" on public.nexora_bot_suggestions for select to authenticated using(public.nexora_is_community_member(community_id,auth.uid()));
drop policy if exists "Members read warnings" on public.nexora_bot_warnings;
create policy "Members read warnings" on public.nexora_bot_warnings for select to authenticated using(public.nexora_can_manage_community(community_id) or user_id=auth.uid());
drop policy if exists "Members read channel controls" on public.nexora_bot_channel_controls;
create policy "Members read channel controls" on public.nexora_bot_channel_controls for select to authenticated using(exists(select 1 from public.channels c where c.id=channel_id and public.nexora_is_community_member(c.community_id,auth.uid())));
grant select on public.nexora_bot_settings,public.nexora_bot_warnings,public.nexora_bot_timeouts,public.nexora_bot_channel_controls,public.nexora_bot_polls,public.nexora_bot_poll_votes,public.nexora_bot_suggestions to authenticated;
revoke insert,update,delete on public.nexora_bot_settings,public.nexora_bot_warnings,public.nexora_bot_timeouts,public.nexora_bot_channel_controls,public.nexora_bot_polls,public.nexora_bot_poll_votes,public.nexora_bot_suggestions from anon,authenticated;

create or replace function public.nexora_bot_enforce_controls()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_community uuid; v_control public.nexora_bot_channel_controls%rowtype; v_until timestamptz; v_last timestamptz;
begin
 select community_id into v_community from public.channels where id=new.channel_id;
 if v_community is null then return new; end if;
 if exists(select 1 from public.communities where id=v_community and owner_id=new.user_id)
  or exists(select 1 from public.nexora_user_roles where user_id=new.user_id and role in ('owner','admin')) then return new; end if;
 select expires_at into v_until from public.nexora_bot_timeouts where community_id=v_community and user_id=new.user_id;
 if v_until>now() then raise exception 'You are timed out until %',v_until; end if;
 delete from public.nexora_bot_timeouts where community_id=v_community and user_id=new.user_id and expires_at<=now();
 select * into v_control from public.nexora_bot_channel_controls where channel_id=new.channel_id;
 if found then
  if v_control.locked and not public.nexora_can_manage_community(v_community) then raise exception 'This channel is locked by a moderator.'; end if;
  if v_control.slowmode_seconds>0 then
   select max(created_at) into v_last from public.messages where channel_id=new.channel_id and user_id=new.user_id;
   if v_last>now()-make_interval(secs=>v_control.slowmode_seconds) then raise exception 'Slowmode is enabled. Please wait before sending another message.'; end if;
  end if;
 end if;
 return new;
end $$;
drop trigger if exists nexora_bot_enforce_controls_before_message on public.messages;
create trigger nexora_bot_enforce_controls_before_message before insert on public.messages for each row execute function public.nexora_bot_enforce_controls();
revoke all on function public.nexora_bot_enforce_controls() from public,anon,authenticated;

create or replace function public.nexora_bot_run_command(_channel_id uuid,_command_text text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare
 v_user uuid:=auth.uid(); v_community uuid; v_server text; v_cmd text; v_args text; v_parts text[];
 v_target uuid; v_minutes integer; v_count integer; v_poll uuid; v_options jsonb; v_reason text; v_setting public.nexora_bot_settings%rowtype;
begin
 if v_user is null or char_length(coalesce(_command_text,''))>2000 then raise exception 'Invalid command.'; end if;
 select c.community_id,cm.name into v_community,v_server from public.channels c join public.communities cm on cm.id=c.community_id where c.id=_channel_id;
 if v_community is null or not public.nexora_is_community_member(v_community,v_user) then raise exception 'You must be a server member to use Nexora Bot.'; end if;
 if not exists(select 1 from public.community_bots where community_id=v_community and bot_key='nexora-bot') then raise exception 'Nexora Bot is not installed.'; end if;
 v_cmd:=lower(regexp_replace(split_part(ltrim(_command_text), ' ',1), '^/', '')); v_args:=btrim(substr(ltrim(_command_text),length(split_part(ltrim(_command_text),' ',1))+1));
 if v_cmd='help' then return jsonb_build_object('content','**Nexora Bot commands**'||E'\n\\n'||'Community: /serverinfo, /membercount, /userinfo user-id'||E'\n'||'Tools: /poll question | option 1 | option 2, /vote poll-id option-number, /suggest idea, /announce message, /ping'||E'\n'||'Moderation: /warn user-id reason, /warnings user-id, /timeout user-id minutes, /slowmode seconds, /lock, /unlock'||E'\n'||'Automation: /setwelcome message, /setgoodbye message, /botconfig'||E'\n'||'Use /help to see this list.'); end if;
 if v_cmd='about' then return jsonb_build_object('content','**About Nexora**'||E'\n'||'I’m Nexora Bot, your community assistant for server information, polls, suggestions, moderation and welcome automation.'); end if;
 if v_cmd='ping' then return jsonb_build_object('content','Pong! Nexora Bot is online.'); end if;
 if v_cmd in ('serverinfo','membercount') then
  select count(*) into v_count from public.community_members where community_id=v_community;
  if v_cmd='membercount' then return jsonb_build_object('content',format('This server has **%s members**.',v_count)); end if;
  return jsonb_build_object('content',format('**%s**'||E'\n'||'Members: %s'||E'\n'||'Channels: %s',v_server,v_count,(select count(*) from public.channels where community_id=v_community)));
 end if;
 if v_cmd='userinfo' then
  v_target:=nullif(regexp_replace(split_part(v_args,' ',1),'[^0-9a-fA-F-]','','g'),'')::uuid;
  if v_target is null or not exists(select 1 from public.community_members where community_id=v_community and user_id=v_target) then return jsonb_build_object('content','Usage: /userinfo user-id (the user must be in this server).'); end if;
  return jsonb_build_object('content',format('**%s**'||E'\n'||'User ID: %s',coalesce((select display_name from public.profiles where id=v_target),'Nexora member'),v_target));
 end if;
 if v_cmd='poll' then
  v_parts:=string_to_array(v_args,'|');
  if array_length(v_parts,1)<3 or array_length(v_parts,1)>7 then return jsonb_build_object('content','Usage: /poll Question | Option 1 | Option 2 (up to 6 options).'); end if;
  select jsonb_agg(to_jsonb(btrim(x))) into v_options from unnest(v_parts[2:array_length(v_parts,1)]) x where btrim(x)<>'';
  if jsonb_array_length(coalesce(v_options,'[]'::jsonb))<2 then return jsonb_build_object('content','A poll needs at least two options.'); end if;
  insert into public.nexora_bot_polls(community_id,channel_id,created_by,question,options) values(v_community,_channel_id,v_user,left(btrim(v_parts[1]),240),v_options) returning id into v_poll;
  return jsonb_build_object('content',format('**Poll: %s**'||E'\n'||'%s'||E'\n'||'Vote with /vote %s option-number.',btrim(v_parts[1]),(select string_agg((ord-1)::text||'. '||value#>>'{}',E'\n') from jsonb_array_elements(v_options) with ordinality a(value,ord)),v_poll));
 end if;
 if v_cmd='vote' then
  v_parts:=regexp_split_to_array(v_args,E'\\s+'); if array_length(v_parts,1)<2 then return jsonb_build_object('content','Usage: /vote poll-id option-number.'); end if;
  v_poll:=v_parts[1]::uuid; v_minutes:=v_parts[2]::integer;
  if not exists(select 1 from public.nexora_bot_polls where id=v_poll and community_id=v_community and channel_id=_channel_id) then return jsonb_build_object('content','Poll not found in this channel.'); end if;
  if v_minutes<1 or v_minutes>(select jsonb_array_length(options) from public.nexora_bot_polls where id=v_poll) then return jsonb_build_object('content','Choose a valid option number.'); end if;
  insert into public.nexora_bot_poll_votes(poll_id,user_id,option_index) values(v_poll,v_user,v_minutes-1) on conflict(poll_id,user_id) do update set option_index=excluded.option_index,created_at=now();
  return jsonb_build_object('content','Your vote has been recorded.');
 end if;
 if v_cmd='suggest' then
  if v_args='' then return jsonb_build_object('content','Usage: /suggest your idea.'); end if;
  insert into public.nexora_bot_suggestions(community_id,channel_id,user_id,suggestion) values(v_community,_channel_id,v_user,left(v_args,2000));
  return jsonb_build_object('content','Thanks! Your suggestion has been sent to the server team.');
 end if;
 if v_cmd in ('warn','warnings','timeout','slowmode','lock','unlock','announce','setwelcome','setgoodbye','botconfig') then
  if not public.nexora_can_manage_community(v_community) then raise exception 'You need server management permissions to use this command.'; end if;
  if v_cmd='warn' then
   v_target:=nullif(regexp_replace(split_part(v_args,' ',1),'[^0-9a-fA-F-]','','g'),'')::uuid; v_reason:=nullif(btrim(substr(v_args,length(split_part(v_args,' ',1))+1)),'');
   if v_target is null or not exists(select 1 from public.community_members where community_id=v_community and user_id=v_target) then return jsonb_build_object('content','Usage: /warn user-id reason.'); end if;
   insert into public.nexora_bot_warnings(community_id,user_id,moderator_id,reason) values(v_community,v_target,v_user,coalesce(v_reason,'No reason provided'));
   return jsonb_build_object('content','Warning recorded for user '||v_target||'.');
  elsif v_cmd='warnings' then
   v_target:=nullif(regexp_replace(v_args,'[^0-9a-fA-F-]','','g'),'')::uuid;
   if v_target is null then return jsonb_build_object('content','Usage: /warnings user-id.'); end if;
   select count(*) into v_count from public.nexora_bot_warnings where community_id=v_community and user_id=v_target;
   return jsonb_build_object('content',format('User %s has **%s warnings**.',v_target,v_count));
  elsif v_cmd='timeout' then
   v_parts:=regexp_split_to_array(v_args,E'\\s+'); if array_length(v_parts,1)<2 then return jsonb_build_object('content','Usage: /timeout user-id minutes.'); end if;
   v_target:=nullif(regexp_replace(v_parts[1],'[^0-9a-fA-F-]','','g'),'')::uuid; v_minutes:=least(greatest(v_parts[2]::integer,1),10080);
   if v_target is null or v_target=v_user or not exists(select 1 from public.community_members where community_id=v_community and user_id=v_target) then return jsonb_build_object('content','Choose a valid server member.'); end if;
   insert into public.nexora_bot_timeouts(community_id,user_id,expires_at,moderator_id,reason) values(v_community,v_target,now()+make_interval(mins=>v_minutes),v_user,'') on conflict(community_id,user_id) do update set expires_at=excluded.expires_at,moderator_id=excluded.moderator_id;
   return jsonb_build_object('content',format('User %s timed out for %s minutes.',v_target,v_minutes));
  elsif v_cmd='slowmode' then
   v_minutes:=greatest(0,least(coalesce(nullif(v_args,'')::integer,0),21600));
   insert into public.nexora_bot_channel_controls(channel_id,slowmode_seconds,updated_by,updated_at) values(_channel_id,v_minutes,v_user,now()) on conflict(channel_id) do update set slowmode_seconds=excluded.slowmode_seconds,updated_by=v_user,updated_at=now();
   return jsonb_build_object('content',case when v_minutes=0 then 'Slowmode disabled.' else format('Slowmode set to %s seconds.',v_minutes) end);
  elsif v_cmd in ('lock','unlock') then
   insert into public.nexora_bot_channel_controls(channel_id,locked,updated_by,updated_at) values(_channel_id,v_cmd='lock',v_user,now()) on conflict(channel_id) do update set locked=excluded.locked,updated_by=v_user,updated_at=now();
   return jsonb_build_object('content',case when v_cmd='lock' then 'This channel is now locked.' else 'This channel is unlocked.' end);
  elsif v_cmd='announce' then
   if v_args='' then return jsonb_build_object('content','Usage: /announce your announcement.'); end if;
   return jsonb_build_object('content','📢 **Announcement**'||E'\n'||v_args);
  elsif v_cmd in ('setwelcome','setgoodbye') then
   insert into public.nexora_bot_settings(community_id,updated_by) values(v_community,v_user) on conflict(community_id) do nothing;
   if v_cmd='setwelcome' then update public.nexora_bot_settings set welcome_enabled=true,welcome_message=left(v_args,1000),updated_by=v_user,updated_at=now() where community_id=v_community;
   else update public.nexora_bot_settings set goodbye_enabled=true,goodbye_message=left(v_args,1000),updated_by=v_user,updated_at=now() where community_id=v_community; end if;
   return jsonb_build_object('content','Automation message enabled. Use {user} and {server} placeholders.');
  elsif v_cmd='botconfig' then
   select * into v_setting from public.nexora_bot_settings where community_id=v_community;
   return jsonb_build_object('content',format('**Nexora Bot settings**'||E'\n'||'Welcome: %s'||E'\n'||'Goodbye: %s',case when coalesce(v_setting.welcome_enabled,false) then 'on' else 'off' end,case when coalesce(v_setting.goodbye_enabled,false) then 'on' else 'off' end));
  end if;
 end if;
 if v_cmd='remind' then return jsonb_build_object('content','Use the message menu → Create Reminder to schedule a reminder.'); end if;
 return jsonb_build_object('content','Unknown command. Type /help to see available commands.');
end $$;
revoke all on function public.nexora_bot_run_command(uuid,text) from public,anon;
grant execute on function public.nexora_bot_run_command(uuid,text) to authenticated;


-- Publish configured welcome/goodbye messages automatically when members join or leave.
create or replace function public.nexora_bot_member_lifecycle_message()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_community uuid; v_user uuid; v_server text; v_name text; v_enabled boolean; v_template text; v_channel uuid; v_actor uuid;
begin
 if tg_op='INSERT' then v_community:=new.community_id; v_user:=new.user_id; else v_community:=old.community_id; v_user:=old.user_id; end if;
 if not exists(select 1 from public.community_bots where community_id=v_community and bot_key='nexora-bot') then
   if tg_op='INSERT' then return new; else return old; end if;
 end if;
 select name into v_server from public.communities where id=v_community;
 select display_name into v_name from public.profiles where id=v_user;
 select case when tg_op='INSERT' then welcome_enabled else goodbye_enabled end,
        case when tg_op='INSERT' then welcome_message else goodbye_message end
 into v_enabled,v_template from public.nexora_bot_settings where community_id=v_community;
 if coalesce(v_enabled,false) then
   select id into v_channel from public.channels where community_id=v_community and type='text' order by created_at asc limit 1;
   if v_channel is not null then
     v_actor:=v_user;
     insert into public.messages(channel_id,user_id,content,bot_key)
     values(v_channel,v_actor,replace(replace(coalesce(v_template,''),'{user}',coalesce(v_name,'A member')),'{server}',coalesce(v_server,'the server')),'nexora-bot');
   end if;
 end if;
 if tg_op='INSERT' then return new; else return old; end if;
end $$;
drop trigger if exists nexora_bot_welcome_after_member_insert on public.community_members;
create trigger nexora_bot_welcome_after_member_insert after insert on public.community_members for each row execute function public.nexora_bot_member_lifecycle_message();
drop trigger if exists nexora_bot_goodbye_before_member_delete on public.community_members;
create trigger nexora_bot_goodbye_before_member_delete before delete on public.community_members for each row execute function public.nexora_bot_member_lifecycle_message();
revoke all on function public.nexora_bot_member_lifecycle_message() from public,anon,authenticated;

update public.nexora_bot_catalog
set commands = '[
 {"name":"help","description":"Show all Nexora Bot commands","usage":"/help"},
 {"name":"about","description":"Learn about Nexora Bot","usage":"/about"},
 {"name":"ping","description":"Check bot availability","usage":"/ping"},
 {"name":"serverinfo","description":"Show server statistics","usage":"/serverinfo"},
 {"name":"membercount","description":"Show member count","usage":"/membercount"},
 {"name":"userinfo","description":"Show member information","usage":"/userinfo user-id"},
 {"name":"poll","description":"Create a community poll","usage":"/poll Question | Option 1 | Option 2"},
 {"name":"vote","description":"Vote in a poll","usage":"/vote poll-id option-number"},
 {"name":"suggest","description":"Submit a suggestion","usage":"/suggest your idea"},
 {"name":"warn","description":"Warn a member (moderators)","usage":"/warn user-id reason"},
 {"name":"warnings","description":"View warnings (moderators)","usage":"/warnings user-id"},
 {"name":"timeout","description":"Timeout a member (moderators)","usage":"/timeout user-id minutes"},
 {"name":"slowmode","description":"Set channel slowmode (moderators)","usage":"/slowmode seconds"},
 {"name":"lock","description":"Lock this channel (moderators)","usage":"/lock"},
 {"name":"unlock","description":"Unlock this channel (moderators)","usage":"/unlock"},
 {"name":"announce","description":"Post an announcement (moderators)","usage":"/announce message"},
 {"name":"setwelcome","description":"Configure welcome message (moderators)","usage":"/setwelcome message"},
 {"name":"setgoodbye","description":"Configure goodbye message (moderators)","usage":"/setgoodbye message"},
 {"name":"botconfig","description":"View bot automation settings (moderators)","usage":"/botconfig"}
]'::jsonb
where bot_key='nexora-bot';
