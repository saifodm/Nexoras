create table if not exists public.nexora_friend_pins (
  user_id uuid not null references auth.users(id) on delete cascade,
  friend_id uuid not null references auth.users(id) on delete cascade,
  pinned_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  constraint nexora_friend_pins_not_self check (user_id <> friend_id)
);

alter table public.nexora_friend_pins enable row level security;

drop policy if exists "Users can view their own friend pins" on public.nexora_friend_pins;
create policy "Users can view their own friend pins"
  on public.nexora_friend_pins for select
  using (auth.uid() = user_id);

drop policy if exists "Users can add their own friend pins" on public.nexora_friend_pins;
create policy "Users can add their own friend pins"
  on public.nexora_friend_pins for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own friend pins" on public.nexora_friend_pins;
create policy "Users can update their own friend pins"
  on public.nexora_friend_pins for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can remove their own friend pins" on public.nexora_friend_pins;
create policy "Users can remove their own friend pins"
  on public.nexora_friend_pins for delete
  using (auth.uid() = user_id);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'nexora_friend_pins'
     ) then
    alter publication supabase_realtime add table public.nexora_friend_pins;
  end if;
end
$$;
