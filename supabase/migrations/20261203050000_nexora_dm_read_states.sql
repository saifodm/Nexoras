-- Persist per-user DM read positions so unread counts sync across devices.
create table if not exists public.nexora_dm_read_states (
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.dm_conversations(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, conversation_id)
);

alter table public.nexora_dm_read_states enable row level security;

drop policy if exists "Users can read their own DM read states" on public.nexora_dm_read_states;
create policy "Users can read their own DM read states"
  on public.nexora_dm_read_states for select
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own DM read states" on public.nexora_dm_read_states;
create policy "Users can create their own DM read states"
  on public.nexora_dm_read_states for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own DM read states" on public.nexora_dm_read_states;
create policy "Users can update their own DM read states"
  on public.nexora_dm_read_states for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Treat messages that existed before this feature as already read.
insert into public.nexora_dm_read_states (user_id, conversation_id, last_read_at)
select participants.user_id, conversations.id, now()
from public.dm_conversations as conversations
cross join lateral (values (conversations.user_one), (conversations.user_two)) as participants(user_id)
on conflict (user_id, conversation_id) do nothing;

grant select, insert, update on public.nexora_dm_read_states to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'nexora_dm_read_states'
  ) then
    alter publication supabase_realtime add table public.nexora_dm_read_states;
  end if;
end;
$$;
