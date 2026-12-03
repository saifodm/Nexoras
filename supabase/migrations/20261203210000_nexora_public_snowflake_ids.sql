-- Discord-style public IDs for Nexora users and every channel type.
-- Internal UUID primary keys remain unchanged so existing relations and realtime filters keep working.

create sequence if not exists public.nexora_public_id_sequence;

create or replace function public.nexora_generate_public_id()
returns text
language sql
volatile
security definer
set search_path = public, pg_temp
as $$
  select (
    ((floor(extract(epoch from clock_timestamp()) * 1000)::bigint - 1420070400000) * 4194304)
    + (nextval('public.nexora_public_id_sequence') % 4194304)
  )::text;
$$;

grant execute on function public.nexora_generate_public_id() to authenticated, service_role;

alter table public.profiles
  add column if not exists public_id text;

alter table public.channels
  add column if not exists public_id text;

alter table public.dm_conversations
  add column if not exists public_id text;

update public.profiles set public_id = public.nexora_generate_public_id() where public_id is null;
update public.channels set public_id = public.nexora_generate_public_id() where public_id is null;
update public.dm_conversations set public_id = public.nexora_generate_public_id() where public_id is null;

alter table public.profiles
  alter column public_id set default public.nexora_generate_public_id(),
  alter column public_id set not null;

alter table public.channels
  alter column public_id set default public.nexora_generate_public_id(),
  alter column public_id set not null;

alter table public.dm_conversations
  alter column public_id set default public.nexora_generate_public_id(),
  alter column public_id set not null;

create unique index if not exists profiles_public_id_key on public.profiles(public_id);
create unique index if not exists channels_public_id_key on public.channels(public_id);
create unique index if not exists dm_conversations_public_id_key on public.dm_conversations(public_id);

comment on column public.profiles.public_id is 'Discord-style public snowflake ID; internal UUID id remains the relational primary key.';
comment on column public.channels.public_id is 'Discord-style public snowflake ID shared by text, voice, and future channel types.';
comment on column public.dm_conversations.public_id is 'Discord-style public ID for a private DM channel.';
