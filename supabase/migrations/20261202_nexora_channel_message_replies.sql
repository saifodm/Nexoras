-- Add Discord-style replies to channel messages.
alter table public.messages
  add column if not exists reply_to_id bigint
  references public.messages(id) on delete set null;

create index if not exists messages_reply_to_id_idx
  on public.messages(reply_to_id);

create or replace function public.nexora_validate_message_reply_target()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.reply_to_id is null then
    return new;
  end if;

  if not exists (
    select 1
    from public.messages target
    where target.id = new.reply_to_id
      and target.channel_id = new.channel_id
  ) then
    raise exception 'Reply target must belong to the same channel';
  end if;

  return new;
end;
$$;

drop trigger if exists nexora_validate_message_reply_target on public.messages;
create trigger nexora_validate_message_reply_target
before insert or update of reply_to_id, channel_id
on public.messages
for each row
execute function public.nexora_validate_message_reply_target();
