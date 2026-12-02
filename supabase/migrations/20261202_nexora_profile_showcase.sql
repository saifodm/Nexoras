-- Nexora profile showcase fields
alter table public.profiles
  add column if not exists profile_showcase jsonb not null
  default '{"games":[],"activities":[],"featured_badge":"none"}'::jsonb;

update public.profiles
set profile_showcase = '{"games":[],"activities":[],"featured_badge":"none"}'::jsonb
where profile_showcase is null;
