-- Nexora Bot: official one-way DM inbox, staff campaigns, and app-wide delivery.

create table if not exists public.nexora_bot_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.nexora_bot_campaigns (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete restrict,
  audience_type text not null check (audience_type in ('all', 'individual')),
  target_user_id uuid references auth.users(id) on delete set null,
  title text check (title is null or char_length(title) <= 120),
  content text not null check (char_length(content) between 1 and 4000),
  recipient_count integer not null default 0 check (recipient_count >= 0),
  created_at timestamptz not null default now(),
  constraint nexora_bot_campaign_target_check check (
    (audience_type = 'all' and target_user_id is null)
    or (audience_type = 'individual' and target_user_id is not null)
  )
);

create table if not exists public.nexora_bot_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.nexora_bot_conversations(id) on delete cascade,
  campaign_id uuid not null references public.nexora_bot_campaigns(id) on delete cascade,
  title text,
  content text not null,
  sent_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint nexora_bot_message_once_per_campaign unique (campaign_id, conversation_id)
);

create index if not exists nexora_bot_messages_conversation_created_idx
  on public.nexora_bot_messages (conversation_id, created_at asc);
create index if not exists nexora_bot_campaigns_created_idx
  on public.nexora_bot_campaigns (created_at desc);

create or replace function public.nexora_bot_is_staff()
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1
    from public.nexora_user_roles r
    where r.user_id = auth.uid()
      and r.role in ('owner', 'admin')
  );
$$;

revoke all on function public.nexora_bot_is_staff() from public, anon;
grant execute on function public.nexora_bot_is_staff() to authenticated;

alter table public.nexora_bot_conversations enable row level security;
alter table public.nexora_bot_campaigns enable row level security;
alter table public.nexora_bot_messages enable row level security;

drop policy if exists "Members can read their Nexora Bot conversation" on public.nexora_bot_conversations;
create policy "Members can read their Nexora Bot conversation"
  on public.nexora_bot_conversations for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Members can read their Nexora Bot messages" on public.nexora_bot_messages;
create policy "Members can read their Nexora Bot messages"
  on public.nexora_bot_messages for select to authenticated
  using (
    exists (
      select 1 from public.nexora_bot_conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "Nexora staff can read Bot campaign history" on public.nexora_bot_campaigns;
create policy "Nexora staff can read Bot campaign history"
  on public.nexora_bot_campaigns for select to authenticated
  using (public.nexora_bot_is_staff());

revoke all on public.nexora_bot_conversations from anon, authenticated;
revoke all on public.nexora_bot_campaigns from anon, authenticated;
revoke all on public.nexora_bot_messages from anon, authenticated;
grant select on public.nexora_bot_conversations, public.nexora_bot_campaigns, public.nexora_bot_messages to authenticated;

create or replace function public.nexora_bot_send_message(
  _target_user_id uuid,
  _title text,
  _content text
)
returns table (campaign_id uuid, recipient_count integer)
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_campaign_id uuid;
  v_content text := trim(coalesce(_content, ''));
  v_title text := nullif(trim(coalesce(_title, '')), '');
  v_audience_type text := case when _target_user_id is null then 'all' else 'individual' end;
  v_recipient_count integer := 0;
begin
  if auth.uid() is null or not public.nexora_bot_is_staff() then
    raise exception 'Only Nexora Owner and Admin accounts can send Nexora Bot messages.';
  end if;

  if char_length(v_content) < 1 or char_length(v_content) > 4000 then
    raise exception 'Messages must contain between 1 and 4000 characters.';
  end if;

  if v_title is not null and char_length(v_title) > 120 then
    raise exception 'Message titles cannot exceed 120 characters.';
  end if;

  if _target_user_id is not null then
    if _target_user_id = auth.uid() then
      raise exception 'Choose another member. Nexora Bot messages are not sent back to the sender.';
    end if;
    if not exists (select 1 from auth.users u where u.id = _target_user_id) then
      raise exception 'The selected Nexora member could not be found.';
    end if;

    if (
      select count(*) from public.nexora_bot_campaigns c
      where c.created_by = auth.uid()
        and c.audience_type = 'individual'
        and c.created_at > now() - interval '1 hour'
    ) >= 30 then
      raise exception 'You have reached the limit of 30 individual Bot messages per hour.';
    end if;
  else
    if exists (
      select 1 from public.nexora_bot_campaigns c
      where c.created_by = auth.uid()
        and c.audience_type = 'all'
        and c.created_at > now() - interval '10 minutes'
    ) then
      raise exception 'Please wait 10 minutes before sending another app-wide Bot broadcast.';
    end if;
  end if;

  insert into public.nexora_bot_campaigns (
    created_by, audience_type, target_user_id, title, content
  ) values (
    auth.uid(), v_audience_type, _target_user_id, v_title, v_content
  ) returning id into v_campaign_id;

  if _target_user_id is null then
    with eligible_users as (
      select u.id as user_id
      from auth.users u
      where u.id <> auth.uid()
        and u.email_confirmed_at is not null
    ),
    upserted_conversations as (
      insert into public.nexora_bot_conversations (user_id)
      select e.user_id from eligible_users e
      on conflict (user_id) do update set updated_at = now()
      returning id, user_id
    ),
    inserted_messages as (
      insert into public.nexora_bot_messages (
        conversation_id, campaign_id, title, content, sent_by
      )
      select c.id, v_campaign_id, v_title, v_content, auth.uid()
      from upserted_conversations c
      on conflict (campaign_id, conversation_id) do nothing
      returning id
    )
    select count(*)::integer into v_recipient_count from inserted_messages;
  else
    insert into public.nexora_bot_conversations (user_id)
    values (_target_user_id)
    on conflict (user_id) do update set updated_at = now()
    returning id into v_campaign_id;

    -- Restore the campaign identifier after the conversation upsert.
    select c.id into v_campaign_id
    from public.nexora_bot_campaigns c
    where c.created_by = auth.uid()
      and c.created_at = (select max(c2.created_at) from public.nexora_bot_campaigns c2 where c2.created_by = auth.uid());

    insert into public.nexora_bot_messages (
      conversation_id, campaign_id, title, content, sent_by
    )
    select conv.id, v_campaign_id, v_title, v_content, auth.uid()
    from public.nexora_bot_conversations conv
    where conv.user_id = _target_user_id
    on conflict (campaign_id, conversation_id) do nothing;

    get diagnostics v_recipient_count = row_count;
  end if;

  update public.nexora_bot_campaigns
  set recipient_count = v_recipient_count
  where id = v_campaign_id;

  return query select v_campaign_id, v_recipient_count;
end;
$$;

revoke all on function public.nexora_bot_send_message(uuid, text, text) from public, anon;
grant execute on function public.nexora_bot_send_message(uuid, text, text) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'nexora_bot_messages'
     ) then
    alter publication supabase_realtime add table public.nexora_bot_messages;
  end if;
end;
$$;
