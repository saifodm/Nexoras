create table if not exists public.nexora_dm_user_settings (
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.dm_conversations(id) on delete cascade,
  peer_user_id uuid not null references auth.users(id) on delete cascade,
  is_pinned boolean not null default false,
  is_muted boolean not null default false,
  is_ignored boolean not null default false,
  note text not null default '',
  nickname text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, conversation_id),
  constraint nexora_dm_user_settings_note_length check (char_length(note) <= 1000),
  constraint nexora_dm_user_settings_nickname_length check (char_length(nickname) <= 48),
  constraint nexora_dm_user_settings_not_self check (user_id <> peer_user_id)
);

alter table public.nexora_dm_user_settings enable row level security;

drop policy if exists "Users manage their own DM settings" on public.nexora_dm_user_settings;
create policy "Users manage their own DM settings"
  on public.nexora_dm_user_settings for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
