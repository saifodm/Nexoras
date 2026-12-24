alter table public.messages add column if not exists bot_key text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'messages_bot_key_catalog_fk' and conrelid = 'public.messages'::regclass) then
    alter table public.messages add constraint messages_bot_key_catalog_fk foreign key (bot_key) references public.nexora_bot_catalog(bot_key) on delete set null;
  end if;
end $$;
create index if not exists messages_bot_key_idx on public.messages(bot_key) where bot_key is not null;
