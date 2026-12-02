-- Nexora profile themes
alter table public.profiles
  add column if not exists profile_theme text not null default 'default';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_profile_theme_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_profile_theme_check
      check (profile_theme in ('default', 'violet', 'ocean', 'sunset', 'aurora', 'prism'));
  end if;
end
$$;

create or replace function public.nexora_validate_profile_theme()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  membership_plan text;
  membership_active boolean := false;
begin
  if new.profile_theme is null then
    new.profile_theme := 'default';
  end if;

  if new.profile_theme <> 'default' then
    select m.plan,
           m.status = 'active' and (m.expires_at is null or m.expires_at > now())
      into membership_plan, membership_active
    from public.nexora_memberships m
    where m.user_id = new.id
    limit 1;

    if not coalesce(membership_active, false) then
      new.profile_theme := 'default';
    elsif new.profile_theme in ('aurora', 'prism') and membership_plan <> 'plus_max' then
      new.profile_theme := 'default';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists nexora_validate_profile_theme on public.profiles;
create trigger nexora_validate_profile_theme
before insert or update of profile_theme on public.profiles
for each row execute function public.nexora_validate_profile_theme();

create or replace function public.nexora_clear_invalid_profile_theme()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_user_id uuid;
  active_plan text;
  membership_active boolean := false;
begin
  target_user_id := case when tg_op = 'DELETE' then old.user_id else new.user_id end;
  if tg_op <> 'DELETE' then
    active_plan := new.plan;
    membership_active := new.status = 'active' and (new.expires_at is null or new.expires_at > now());
  end if;

  update public.profiles
  set profile_theme = 'default'
  where id = target_user_id
    and profile_theme <> 'default'
    and (
      not coalesce(membership_active, false)
      or (profile_theme in ('aurora', 'prism') and active_plan <> 'plus_max')
    );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists nexora_clear_invalid_profile_theme on public.nexora_memberships;
create trigger nexora_clear_invalid_profile_theme
after update of plan, status, expires_at or delete on public.nexora_memberships
for each row execute function public.nexora_clear_invalid_profile_theme();
