create table if not exists public.nexora_profile_notes (
  user_id uuid not null references auth.users(id) on delete cascade,
  peer_user_id uuid not null references auth.users(id) on delete cascade,
  note text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, peer_user_id),
  constraint nexora_profile_notes_note_length check (char_length(note) <= 1000),
  constraint nexora_profile_notes_not_self check (user_id <> peer_user_id)
);

alter table public.nexora_profile_notes enable row level security;

drop policy if exists "Users manage their own profile notes" on public.nexora_profile_notes;
create policy "Users manage their own profile notes"
  on public.nexora_profile_notes for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
