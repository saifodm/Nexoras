create table if not exists public.nexora_message_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  message_id uuid not null,
  conversation_type text not null check (conversation_type in ('dm','channel')),
  conversation_id uuid,
  message_content text not null default '',
  remind_at timestamptz not null,
  delivered_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.nexora_message_reminders enable row level security;
drop policy if exists "Users manage their own message reminders" on public.nexora_message_reminders;
create policy "Users manage their own message reminders" on public.nexora_message_reminders
for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create index if not exists nexora_message_reminders_due_idx
on public.nexora_message_reminders(user_id, remind_at) where delivered_at is null;
