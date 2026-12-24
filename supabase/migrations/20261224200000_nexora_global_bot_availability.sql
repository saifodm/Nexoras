-- Global availability controls for official Nexora bots.
alter table public.nexora_bot_catalog
  add column if not exists is_enabled boolean not null default true,
  add column if not exists disabled_at timestamptz,
  add column if not exists disabled_by uuid references auth.users(id) on delete set null;

create or replace function public.nexora_admin_set_bot_enabled(_bot_key text, _is_enabled boolean)
returns public.nexora_bot_catalog
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare v_bot public.nexora_bot_catalog;
begin
  if auth.uid() is null or not public.nexora_staff_can('bot') then
    raise exception 'You do not have permission to manage global bot availability.';
  end if;
  if _bot_key is null or _is_enabled is null then raise exception 'A bot and availability state are required.'; end if;
  update public.nexora_bot_catalog
    set is_enabled = _is_enabled,
        disabled_at = case when _is_enabled then null else now() end,
        disabled_by = case when _is_enabled then null else auth.uid() end
    where bot_key = _bot_key
    returning * into v_bot;
  if not found then raise exception 'Bot not found.'; end if;
  return v_bot;
end;
$$;
revoke all on function public.nexora_admin_set_bot_enabled(text,boolean) from public, anon;
grant execute on function public.nexora_admin_set_bot_enabled(text,boolean) to authenticated;

-- Server owners/managers cannot install an official bot while platform staff have disabled it.
create or replace function public.nexora_install_server_bot(_community_id uuid, _bot_key text)
returns public.community_bots
language plpgsql security definer set search_path=public as $$
declare v_install public.community_bots;
begin
  if auth.uid() is null or not public.nexora_can_manage_community(_community_id) then
    raise exception 'You do not have permission to add bots to this community';
  end if;
  if not exists(select 1 from public.nexora_bot_catalog where bot_key=_bot_key and is_enabled) then
    raise exception 'This bot is currently disabled by Nexora administrators.';
  end if;
  insert into public.community_bots(community_id,bot_key,added_by)
  values(_community_id,_bot_key,auth.uid())
  on conflict(community_id,bot_key) do update set bot_key=excluded.bot_key
  returning * into v_install;
  return v_install;
end;
$$;
revoke all on function public.nexora_install_server_bot(uuid,text) from public,anon;
grant execute on function public.nexora_install_server_bot(uuid,text) to authenticated;

-- The command runner refuses commands if Nexora Bot has been globally disabled.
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
 if not exists(select 1 from public.nexora_bot_catalog where bot_key='nexora-bot' and is_enabled) then raise exception 'Nexora Bot is currently disabled by Nexora administrators.'; end if;
 
 v_cmd:=lower(split_part(ltrim(_command_text), ' ',1)); v_args:=btrim(substr(ltrim(_command_text),length(split_part(ltrim(_command_text),' ',1))+1));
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