create table if not exists public.nexora_friend_nicknames (
  user_id uuid not null references auth.users(id) on delete cascade,
  friend_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  constraint nexora_friend_nicknames_length check (char_length(nickname) between 1 and 32),
  constraint nexora_friend_nicknames_not_self check (user_id <> friend_id)
);

alter table public.nexora_friend_nicknames enable row level security;

drop policy if exists "Users manage their own friend nicknames" on public.nexora_friend_nicknames;
create policy "Users manage their own friend nicknames"
  on public.nexora_friend_nicknames for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
