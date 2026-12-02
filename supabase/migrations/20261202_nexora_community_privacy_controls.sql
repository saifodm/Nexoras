-- Nexora community join protection and member contact preferences.
-- Run once in the Supabase SQL Editor after the user-block migration.

create table if not exists public.nexora_privacy_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  friend_request_policy text not null default 'everyone'
    check (friend_request_policy in ('everyone', 'nobody')),
  dm_policy text not null default 'everyone'
    check (dm_policy in ('everyone', 'friends', 'nobody')),
  updated_at timestamptz not null default now()
);

alter table public.nexora_privacy_settings enable row level security;
drop policy if exists "Members can read their own privacy settings" on public.nexora_privacy_settings;
create policy "Members can read their own privacy settings"
  on public.nexora_privacy_settings for select to authenticated
  using (user_id = auth.uid());
drop policy if exists "Members can create their own privacy settings" on public.nexora_privacy_settings;
create policy "Members can create their own privacy settings"
  on public.nexora_privacy_settings for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists "Members can update their own privacy settings" on public.nexora_privacy_settings;
create policy "Members can update their own privacy settings"
  on public.nexora_privacy_settings for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
grant select, insert, update on public.nexora_privacy_settings to authenticated;

create or replace function public.nexora_guard_community_member_join()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from public.community_bans b
    where b.community_id = new.community_id
      and b.user_id = new.sender_id
  ) then
    raise exception 'You are banned from this community.';
  end if;

  if exists (
    select 1
    from public.communities c
    join public.nexora_user_blocks block_record
      on (
        block_record.blocker_id = c.owner_id
        and block_record.blocked_user_id = new.sender_id
      ) or (
        block_record.blocker_id = new.sender_id
        and block_record.blocked_user_id = c.owner_id
      )
    where c.id = new.community_id
  ) or exists (
    select 1
    from public.community_members existing_member
    join public.nexora_user_blocks block_record
      on (
        block_record.blocker_id = existing_member.user_id
        and block_record.blocked_user_id = new.sender_id
      ) or (
        block_record.blocker_id = new.sender_id
        and block_record.blocked_user_id = existing_member.user_id
      )
    where existing_member.community_id = new.community_id
      and existing_member.user_id <> new.sender_id
  ) then
    raise exception 'You cannot join this community because a member has blocked you or you have blocked a member.';
  end if;

  return new;
end;
$$;

drop trigger if exists nexora_guard_community_member_join on public.community_members;
create trigger nexora_guard_community_member_join
before insert on public.community_members
for each row execute function public.nexora_guard_community_member_join();

create or replace function public.nexora_guard_friend_request_privacy()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recipient_policy text;
begin
  select friend_request_policy into recipient_policy
  from public.nexora_privacy_settings
  where user_id = new.friend_id;

  if coalesce(recipient_policy, 'everyone') = 'nobody' then
    raise exception 'This member is not accepting friend requests.';
  end if;
  return new;
end;
$$;

drop trigger if exists nexora_guard_friend_request_privacy on public.friend_requests;
create trigger nexora_guard_friend_request_privacy
before insert on public.friend_requests
for each row execute function public.nexora_guard_friend_request_privacy();

create or replace function public.nexora_guard_dm_privacy()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recipient_id uuid;
  recipient_policy text;
begin
  if new.requested_by is null then
    return new;
  end if;

  recipient_id := case
    when new.user_one = new.requested_by then new.user_two
    else new.user_one
  end;

  select dm_policy into recipient_policy
  from public.nexora_privacy_settings
  where user_id = recipient_id;

  recipient_policy := coalesce(recipient_policy, 'everyone');

  if recipient_policy = 'nobody' then
    raise exception 'This member is not accepting new direct messages.';
  end if;

  if recipient_policy = 'friends' and not exists (
    select 1 from public.friend_requests f
    where f.status = 'accepted'
      and (
        (f.user_id = new.requested_by and f.friend_id = recipient_id)
        or (f.user_id = recipient_id and f.friend_id = new.requested_by)
      )
  ) then
    raise exception 'This member only accepts new direct messages from friends.';
  end if;

  return new;
end;
$$;

drop trigger if exists nexora_guard_dm_privacy on public.dm_conversations;
create trigger nexora_guard_dm_privacy
before insert on public.dm_conversations
for each row execute function public.nexora_guard_dm_privacy();

-- Re-check the recipient's preference for every incoming message, including
-- conversations that existed before the preference was changed.
create or replace function public.nexora_guard_dm_message_privacy()
returns trigger
language plpgsql
security definer
set search_path = public
as $
declare
  recipient_id uuid;
  recipient_policy text;
begin
  select case
    when c.user_one = new.sender_id then c.user_two
    else c.user_one
  end into recipient_id
  from public.dm_conversations c
  where c.id = new.conversation_id;

  if recipient_id is null then
    return new;
  end if;

  select dm_policy into recipient_policy
  from public.nexora_privacy_settings
  where user_id = recipient_id;

  recipient_policy := coalesce(recipient_policy, 'everyone');

  if recipient_policy = 'nobody' then
    raise exception 'This member is not accepting direct messages.';
  end if;

  if recipient_policy = 'friends' and not exists (
    select 1 from public.friend_requests f
    where f.status = 'accepted'
      and (
        (f.user_id = new.sender_id and f.friend_id = recipient_id)
        or (f.user_id = recipient_id and f.friend_id = new.sender_id)
      )
  ) then
    raise exception 'This member only accepts direct messages from friends.';
  end if;

  return new;
end;
$;

drop trigger if exists nexora_guard_dm_message_privacy on public.dm_messages;
create trigger nexora_guard_dm_message_privacy
before insert on public.dm_messages
for each row execute function public.nexora_guard_dm_message_privacy();

-- Owner-only unban action, exposed through a narrow RPC instead of direct table writes.
create or replace function public.nexora_unban_community_member(
  _community_id uuid,
  _target_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.communities c
    where c.id = _community_id and c.owner_id = auth.uid()
  ) and not exists (
    select 1 from public.nexora_user_roles r
    where r.user_id = auth.uid() and r.role = 'owner'
  ) then
    raise exception 'Only the community owner or Nexora owner can remove community bans.';
  end if;

  delete from public.community_bans
  where community_id = _community_id and user_id = _target_user_id;
end;
$$;

grant execute on function public.nexora_unban_community_member(uuid, uuid) to authenticated;
