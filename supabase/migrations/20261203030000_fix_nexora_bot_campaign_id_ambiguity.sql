-- Fix PL/pgSQL output-parameter ambiguity in Nexora Bot sends.
-- The function returns a column named campaign_id, so ON CONFLICT column
-- inference using (campaign_id, conversation_id) can be ambiguous in PL/pgSQL.
-- Naming the unique constraint avoids resolving those names as variables.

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
  v_conversation_id uuid;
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
      on conflict on constraint nexora_bot_message_once_per_campaign do nothing
      returning id
    )
    select count(*)::integer into v_recipient_count from inserted_messages;
  else
    insert into public.nexora_bot_conversations (user_id)
    values (_target_user_id)
    on conflict (user_id) do update set updated_at = now()
    returning id into v_conversation_id;

    insert into public.nexora_bot_messages (
      conversation_id, campaign_id, title, content, sent_by
    ) values (
      v_conversation_id, v_campaign_id, v_title, v_content, auth.uid()
    )
    on conflict on constraint nexora_bot_message_once_per_campaign do nothing;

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
