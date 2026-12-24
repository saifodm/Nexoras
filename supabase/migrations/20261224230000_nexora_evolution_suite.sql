-- Nexora Evolution: secure creator profiles, notification preferences and forum interactions.
create table if not exists public.nexora_forum_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.nexora_forum_posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists nexora_forum_replies_post_idx on public.nexora_forum_replies(post_id,created_at);
create table if not exists public.nexora_forum_reactions (
  post_id uuid not null references public.nexora_forum_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reaction text not null check (reaction in ('like','helpful','celebrate')),
  created_at timestamptz not null default now(),
  primary key(post_id,user_id,reaction)
);
create table if not exists public.nexora_forum_bookmarks (
  post_id uuid not null references public.nexora_forum_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(post_id,user_id)
);
create table if not exists public.nexora_creator_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check(char_length(handle) between 3 and 24 and handle ~ '^[a-zA-Z0-9_]+$'),
  bio text not null default '' check(char_length(bio)<=500),
  website_url text not null default '' check(char_length(website_url)<=300),
  links jsonb not null default '[]'::jsonb check(jsonb_typeof(links)='array'),
  is_public boolean not null default true,
  updated_at timestamptz not null default now()
);
create table if not exists public.nexora_notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferences jsonb not null default '{"community_events":true,"forum_replies":true,"friend_activity":true,"creator_updates":false,"weekly_digest":false}'::jsonb,
  updated_at timestamptz not null default now(),
  check(jsonb_typeof(preferences)='object')
);
alter table public.nexora_forum_replies enable row level security;
alter table public.nexora_forum_reactions enable row level security;
alter table public.nexora_forum_bookmarks enable row level security;
alter table public.nexora_creator_profiles enable row level security;
alter table public.nexora_notification_preferences enable row level security;

drop policy if exists evolution_forum_replies_read on public.nexora_forum_replies;
create policy evolution_forum_replies_read on public.nexora_forum_replies for select to authenticated using (
  exists(select 1 from public.nexora_forum_posts p where p.id=post_id and public.nexora_is_community_member(p.community_id,auth.uid()))
);
drop policy if exists evolution_forum_replies_insert on public.nexora_forum_replies;
create policy evolution_forum_replies_insert on public.nexora_forum_replies for insert to authenticated with check (
  author_id=auth.uid() and exists(select 1 from public.nexora_forum_posts p where p.id=post_id and p.status='open' and public.nexora_is_community_member(p.community_id,auth.uid()))
);
drop policy if exists evolution_forum_reactions_all on public.nexora_forum_reactions;
create policy evolution_forum_reactions_all on public.nexora_forum_reactions for all to authenticated using (
  user_id=auth.uid() and exists(select 1 from public.nexora_forum_posts p where p.id=post_id and public.nexora_is_community_member(p.community_id,auth.uid()))
) with check (
  user_id=auth.uid() and exists(select 1 from public.nexora_forum_posts p where p.id=post_id and public.nexora_is_community_member(p.community_id,auth.uid()))
);
drop policy if exists evolution_forum_bookmarks_all on public.nexora_forum_bookmarks;
create policy evolution_forum_bookmarks_all on public.nexora_forum_bookmarks for all to authenticated using(user_id=auth.uid()) with check (
  user_id=auth.uid() and exists(select 1 from public.nexora_forum_posts p where p.id=post_id and public.nexora_is_community_member(p.community_id,auth.uid()))
);
drop policy if exists evolution_creator_profiles_read on public.nexora_creator_profiles;
create policy evolution_creator_profiles_read on public.nexora_creator_profiles for select to authenticated using(is_public or user_id=auth.uid());
drop policy if exists evolution_creator_profiles_write on public.nexora_creator_profiles;
create policy evolution_creator_profiles_write on public.nexora_creator_profiles for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
drop policy if exists evolution_notification_preferences_all on public.nexora_notification_preferences;
create policy evolution_notification_preferences_all on public.nexora_notification_preferences for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());

grant select,insert on public.nexora_forum_replies to authenticated;
grant select,insert,delete on public.nexora_forum_reactions,public.nexora_forum_bookmarks to authenticated;
grant select,insert,update,delete on public.nexora_creator_profiles,public.nexora_notification_preferences to authenticated;
revoke all on public.nexora_forum_replies,public.nexora_forum_reactions,public.nexora_forum_bookmarks,public.nexora_creator_profiles,public.nexora_notification_preferences from anon;
