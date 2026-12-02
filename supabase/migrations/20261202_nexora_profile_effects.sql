-- Nexora custom profile effects
alter table public.profiles
  add column if not exists profile_effect text not null default 'none';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_profile_effect_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_profile_effect_check
      check (profile_effect in ('none', 'shimmer', 'orbit', 'nova', 'galaxy'));
  end if;
end
$$;

create or replace function public.nexora_validate_profile_effect()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  membership_plan text;
  membership_active boolean := false;
begin
  if new.profile_effect is null then
    new.profile_effect := 'none';
  end if;

  if new.profile_effect in ('shimmer', 'orbit', 'nova', 'galaxy') then
    select m.plan,
           m.status = 'active' and (m.expires_at is null or m.expires_at > now())
      into membership_plan, membership_active
    from public.nexora_memberships m
    where m.user_id = new.id
    limit 1;

    if not coalesce(membership_active, false) then
      new.profile_effect := 'none';
    elsif new.profile_effect in ('nova', 'galaxy') and membership_plan <> 'plus_max' then
      new.profile_effect := 'none';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists nexora_validate_profile_effect on public.profiles;
create trigger nexora_validate_profile_effect
before insert or update of profile_effect on public.profiles
for each row execute function public.nexora_validate_profile_effect();

create or replace function public.nexora_clear_invalid_profile_effect()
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
  set profile_effect = 'none'
  where id = target_user_id
    and profile_effect in ('shimmer', 'orbit', 'nova', 'galaxy')
    and (
      not coalesce(membership_active, false)
      or (profile_effect in ('nova', 'galaxy') and active_plan <> 'plus_max')
    );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists nexora_clear_invalid_profile_effect on public.nexora_memberships;
create trigger nexora_clear_invalid_profile_effect
after update of plan, status, expires_at or delete on public.nexora_memberships
for each row execute function public.nexora_clear_invalid_profile_effect();
