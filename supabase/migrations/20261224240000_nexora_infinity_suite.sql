-- Nexora Infinity foundations: group DMs, community knowledge, workflows,
-- integrations registry, social feed, overlays and creator offers.

create table if not exists public.nexora_group_conversations (
  id uuid primary key default gen_random_uuid(),
  name text not null default '' check (char_length(name) <= 80),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.nexora_group_members (
  group_id uuid not null references public.nexora_group_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  added_by uuid references auth.users(id) on delete set null,
  joined_at timestamptz not null default now(),
  primary key(group_id,user_id)
);
create table if not exists public.nexora_group_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.nexora_group_conversations(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check(char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists nexora_group_messages_group_created_idx on public.nexora_group_messages(group_id,created_at desc);

create or replace function public.nexora_group_touch_updated_at()
returns trigger language plpgsql security definer set search_path=public as $infinity$
begin
  update public.nexora_group_conversations set updated_at=now() where id=new.group_id;
  return new;
end $infinity$;
drop trigger if exists nexora_group_message_touch on public.nexora_group_messages;
create trigger nexora_group_message_touch after insert on public.nexora_group_messages
for each row execute function public.nexora_group_touch_updated_at();

do $infinity$
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime')
    and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='nexora_group_messages') then
    execute 'alter publication supabase_realtime add table public.nexora_group_messages';
  end if;
end $infinity$;

create table if not exists public.nexora_ai_knowledge_entries (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check(char_length(btrim(title)) between 2 and 120),
  content text not null check(char_length(btrim(content)) between 5 and 12000),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists nexora_ai_knowledge_community_idx on public.nexora_ai_knowledge_entries(community_id,is_published);

create table if not exists public.nexora_automation_drafts (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  name text not null check(char_length(btrim(name)) between 2 and 100),
  trigger_key text not null check(trigger_key in ('member_joins','message_contains','event_starts','scheduled')),
  action_key text not null check(action_key in ('post_message','assign_role','notify_staff','create_reminder')),
  config jsonb not null default '{}'::jsonb check(jsonb_typeof(config)='object'),
  status text not null default 'draft' check(status in ('draft','paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.nexora_integration_connections (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  provider text not null check(provider in ('github','twitch','youtube','reddit','webhook')),
  label text not null default '',
  status text not null default 'not_connected' check(status in ('not_connected','connected','paused')),
  public_config jsonb not null default '{}'::jsonb check(jsonb_typeof(public_config)='object'),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(community_id,provider,label)
);

create table if not exists public.nexora_social_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  community_id uuid references public.communities(id) on delete cascade,
  body text not null check(char_length(btrim(body)) between 1 and 3000),
  visibility text not null default 'friends' check(visibility in ('friends','community')),
  created_at timestamptz not null default now()
);
create index if not exists nexora_social_posts_created_idx on public.nexora_social_posts(created_at desc);
create table if not exists public.nexora_social_reactions (
  post_id uuid not null references public.nexora_social_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reaction text not null default 'like' check(reaction in ('like','celebrate','support')),
  created_at timestamptz not null default now(),
  primary key(post_id,user_id)
);

create table if not exists public.nexora_stream_overlays (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'My Nexora Overlay' check(char_length(title) between 2 and 80),
  public_token text not null unique,
  show_display_name boolean not null default true,
  show_game_activity boolean not null default true,
  show_community_name boolean not null default true,
  enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.nexora_creator_offers (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete cascade,
  title text not null check(char_length(btrim(title)) between 2 and 80),
  description text not null default '' check(char_length(description)<=1000),
  price_minor integer not null default 0 check(price_minor between 0 and 1000000),
  currency text not null default 'eur' check(currency in ('eur','usd','gbp')),
  status text not null default 'draft' check(status in ('draft','review')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.nexora_group_is_member(_group_id uuid,_user_id uuid)
returns boolean language sql stable security definer set search_path=public as $infinity$
  select exists(select 1 from public.nexora_group_members m where m.group_id=_group_id and m.user_id=_user_id)
$infinity$;
revoke all on function public.nexora_group_is_member(uuid,uuid) from public,anon;
grant execute on function public.nexora_group_is_member(uuid,uuid) to authenticated;

alter table public.nexora_group_conversations enable row level security;
alter table public.nexora_group_members enable row level security;
alter table public.nexora_group_messages enable row level security;
alter table public.nexora_ai_knowledge_entries enable row level security;
alter table public.nexora_automation_drafts enable row level security;
alter table public.nexora_integration_connections enable row level security;
alter table public.nexora_social_posts enable row level security;
alter table public.nexora_social_reactions enable row level security;
alter table public.nexora_stream_overlays enable row level security;
alter table public.nexora_creator_offers enable row level security;

drop policy if exists infinity_group_conversation_read on public.nexora_group_conversations;
create policy infinity_group_conversation_read on public.nexora_group_conversations for select to authenticated
using(exists(select 1 from public.nexora_group_members m where m.group_id=id and m.user_id=auth.uid()));
drop policy if exists infinity_group_member_read on public.nexora_group_members;
create policy infinity_group_member_read on public.nexora_group_members for select to authenticated
using(public.nexora_group_is_member(group_id,auth.uid()));
drop policy if exists infinity_group_message_read on public.nexora_group_messages;
create policy infinity_group_message_read on public.nexora_group_messages for select to authenticated
using(exists(select 1 from public.nexora_group_members m where m.group_id=nexora_group_messages.group_id and m.user_id=auth.uid()));
drop policy if exists infinity_group_message_insert on public.nexora_group_messages;
create policy infinity_group_message_insert on public.nexora_group_messages for insert to authenticated
with check(author_id=auth.uid() and exists(select 1 from public.nexora_group_members m where m.group_id=nexora_group_messages.group_id and m.user_id=auth.uid()));

drop policy if exists infinity_knowledge_read on public.nexora_ai_knowledge_entries;
create policy infinity_knowledge_read on public.nexora_ai_knowledge_entries for select to authenticated
using(is_published and public.nexora_is_community_member(community_id,auth.uid()) or public.nexora_automod_can_manage(community_id));
drop policy if exists infinity_knowledge_manage on public.nexora_ai_knowledge_entries;
create policy infinity_knowledge_manage on public.nexora_ai_knowledge_entries for all to authenticated
using(public.nexora_automod_can_manage(community_id)) with check(created_by=auth.uid() and public.nexora_automod_can_manage(community_id));

drop policy if exists infinity_automation_manage on public.nexora_automation_drafts;
create policy infinity_automation_manage on public.nexora_automation_drafts for all to authenticated
using(public.nexora_automod_can_manage(community_id)) with check(created_by=auth.uid() and public.nexora_automod_can_manage(community_id));
drop policy if exists infinity_integrations_manage on public.nexora_integration_connections;
create policy infinity_integrations_manage on public.nexora_integration_connections for all to authenticated
using(public.nexora_automod_can_manage(community_id)) with check(created_by=auth.uid() and public.nexora_automod_can_manage(community_id));

drop policy if exists infinity_social_read on public.nexora_social_posts;
create policy infinity_social_read on public.nexora_social_posts for select to authenticated
using(author_id=auth.uid() or (visibility='community' and community_id is not null and public.nexora_is_community_member(community_id,auth.uid())) or (visibility='friends' and exists(select 1 from public.friend_requests f where f.status='accepted' and ((f.user_id=auth.uid() and f.friend_id=author_id) or (f.friend_id=auth.uid() and f.user_id=author_id)))));
drop policy if exists infinity_social_insert on public.nexora_social_posts;
create policy infinity_social_insert on public.nexora_social_posts for insert to authenticated
with check(author_id=auth.uid() and (community_id is null or public.nexora_is_community_member(community_id,auth.uid())));
drop policy if exists infinity_social_delete on public.nexora_social_posts;
create policy infinity_social_delete on public.nexora_social_posts for delete to authenticated using(author_id=auth.uid());
drop policy if exists infinity_social_reactions_read on public.nexora_social_reactions;
create policy infinity_social_reactions_read on public.nexora_social_reactions for select to authenticated
using(exists(select 1 from public.nexora_social_posts p where p.id=post_id and (p.author_id=auth.uid() or (p.visibility='community' and p.community_id is not null and public.nexora_is_community_member(p.community_id,auth.uid())))));
drop policy if exists infinity_social_reactions_write on public.nexora_social_reactions;
create policy infinity_social_reactions_write on public.nexora_social_reactions for all to authenticated
using(user_id=auth.uid()) with check(user_id=auth.uid() and exists(select 1 from public.nexora_social_posts p where p.id=post_id and (p.author_id=auth.uid() or (p.visibility='community' and p.community_id is not null and public.nexora_is_community_member(p.community_id,auth.uid())))));

drop policy if exists infinity_overlay_owner on public.nexora_stream_overlays;
create policy infinity_overlay_owner on public.nexora_stream_overlays for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
drop policy if exists infinity_creator_offer_owner on public.nexora_creator_offers;
create policy infinity_creator_offer_owner on public.nexora_creator_offers for all to authenticated using(creator_id=auth.uid()) with check(creator_id=auth.uid());

create or replace function public.nexora_group_create(_name text, _member_ids uuid[])
returns uuid language plpgsql security definer set search_path=public as $$
declare v_group_id uuid; v_member uuid;
begin
  if auth.uid() is null then raise exception 'Sign in required.'; end if;
  if coalesce(array_length(_member_ids,1),0)<1 or array_length(_member_ids,1)>9 then
    raise exception 'Choose between 1 and 9 friends for a group conversation.';
  end if;
  if exists(
    select 1 from unnest(_member_ids) requested(user_id)
    where requested.user_id<>auth.uid()
      and not exists(select 1 from public.friend_requests f
        where f.status='accepted'
          and ((f.user_id=auth.uid() and f.friend_id=requested.user_id)
            or (f.friend_id=auth.uid() and f.user_id=requested.user_id)))
  ) then raise exception 'Group conversations can only include accepted friends.'; end if;
  insert into public.nexora_group_conversations(name,created_by)
  values(left(coalesce(nullif(trim(_name),''),'Group conversation'),80),auth.uid())
  returning id into v_group_id;
  insert into public.nexora_group_members(group_id,user_id,added_by)
  values(v_group_id,auth.uid(),auth.uid());
  foreach v_member in array _member_ids loop
    if v_member<>auth.uid() then
      insert into public.nexora_group_members(group_id,user_id,added_by)
      values(v_group_id,v_member,auth.uid()) on conflict do nothing;
    end if;
  end loop;
  return v_group_id;
end $$;
revoke all on function public.nexora_group_create(text,uuid[]) from public,anon;
grant execute on function public.nexora_group_create(text,uuid[]) to authenticated;

create or replace function public.nexora_overlay_public_config(_token text)
returns table(title text,show_display_name boolean,show_game_activity boolean,show_community_name boolean)
language sql stable security definer set search_path=public as $$
  select o.title,o.show_display_name,o.show_game_activity,o.show_community_name
  from public.nexora_stream_overlays o where o.public_token=_token and o.enabled=true limit 1
$$;
revoke all on function public.nexora_overlay_public_config(text) from public,anon;
grant execute on function public.nexora_overlay_public_config(text) to anon,authenticated;

grant select,insert on public.nexora_group_conversations,public.nexora_group_members,public.nexora_group_messages to authenticated;
grant select,insert,update,delete on public.nexora_ai_knowledge_entries,public.nexora_automation_drafts,public.nexora_integration_connections,public.nexora_social_posts,public.nexora_social_reactions,public.nexora_stream_overlays,public.nexora_creator_offers to authenticated;
revoke all on public.nexora_group_conversations,public.nexora_group_members,public.nexora_group_messages,public.nexora_ai_knowledge_entries,public.nexora_automation_drafts,public.nexora_integration_connections,public.nexora_social_posts,public.nexora_social_reactions,public.nexora_stream_overlays,public.nexora_creator_offers from anon;
