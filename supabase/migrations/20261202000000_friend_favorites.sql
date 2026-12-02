create table if not exists public.nexora_friend_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  friend_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  constraint nexora_friend_favorites_not_self check (user_id <> friend_id)
);

alter table public.nexora_friend_favorites enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'nexora_friend_favorites'
      and policyname = 'Users can view their own friend favorites'
  ) then
    create policy "Users can view their own friend favorites"
      on public.nexora_friend_favorites for select
      using (auth.uid() = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'nexora_friend_favorites'
      and policyname = 'Users can add their own friend favorites'
  ) then
    create policy "Users can add their own friend favorites"
      on public.nexora_friend_favorites for insert
      with check (auth.uid() = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'nexora_friend_favorites'
      and policyname = 'Users can remove their own friend favorites'
  ) then
    create policy "Users can remove their own friend favorites"
      on public.nexora_friend_favorites for delete
      using (auth.uid() = user_id);
  end if;
end
$$;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'nexora_friend_favorites'
     ) then
    alter publication supabase_realtime add table public.nexora_friend_favorites;
  end if;
end
$$;
