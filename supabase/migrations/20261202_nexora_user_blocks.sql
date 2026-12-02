-- Nexora account blocking and safety enforcement
-- Run once in Supabase SQL Editor before using Privacy & Safety.

create table if not exists public.nexora_user_blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint nexora_user_blocks_not_self check (blocker_id <> blocked_user_id),
  constraint nexora_user_blocks_unique unique (blocker_id, blocked_user_id)
);

create index if not exists nexora_user_blocks_blocked_idx
  on public.nexora_user_blocks (blocked_user_id, blocker_id);

alter table public.nexora_user_blocks enable row level security;
drop policy if exists "Members can view their own blocks" on public.nexora_user_blocks;
create policy "Members can view their own blocks"
  on public.nexora_user_blocks for select to authenticated
  using (blocker_id = auth.uid());
drop policy if exists "Members can create their own blocks" on public.nexora_user_blocks;
create policy "Members can create their own blocks"
  on public.nexora_user_blocks for insert to authenticated
  with check (blocker_id = auth.uid() and blocker_id <> blocked_user_id);
drop policy if exists "Members can remove their own blocks" on public.nexora_user_blocks;
create policy "Members can remove their own blocks"
  on public.nexora_user_blocks for delete to authenticated
  using (blocker_id = auth.uid());
grant select, insert, delete on public.nexora_user_blocks to authenticated;

create or replace function public.nexora_reject_blocked_friend_request()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (
    select 1 from public.nexora_user_blocks b
    where (b.blocker_id = new.user_id and b.blocked_user_id = new.friend_id)
       or (b.blocker_id = new.friend_id and b.blocked_user_id = new.user_id)
  ) then
    raise exception 'This action is unavailable because one member has blocked the other.';
  end if;
  return new;
end;
$$;
drop trigger if exists nexora_guard_friend_requests on public.friend_requests;
create trigger nexora_guard_friend_requests before insert or update on public.friend_requests
for each row execute function public.nexora_reject_blocked_friend_request();

create or replace function public.nexora_reject_blocked_dm_conversation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (
    select 1 from public.nexora_user_blocks b
    where (b.blocker_id = new.user_one and b.blocked_user_id = new.user_two)
       or (b.blocker_id = new.user_two and b.blocked_user_id = new.user_one)
  ) then
    raise exception 'This action is unavailable because one member has blocked the other.';
  end if;
  return new;
end;
$$;
drop trigger if exists nexora_guard_dm_conversations on public.dm_conversations;
create trigger nexora_guard_dm_conversations before insert or update on public.dm_conversations
for each row execute function public.nexora_reject_blocked_dm_conversation();

create or replace function public.nexora_reject_blocked_dm_message()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (
    select 1
    from public.dm_conversations c
    join public.nexora_user_blocks b
      on (b.blocker_id = c.user_one and b.blocked_user_id = c.user_two)
      or (b.blocker_id = c.user_two and b.blocked_user_id = c.user_one)
    where c.id = new.conversation_id
  ) then
    raise exception 'This message cannot be sent because one member has blocked the other.';
  end if;
  return new;
end;
$$;
drop trigger if exists nexora_guard_dm_messages on public.dm_messages;
create trigger nexora_guard_dm_messages before insert on public.dm_messages
for each row execute function public.nexora_reject_blocked_dm_message();
