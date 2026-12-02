-- Nexora profile avatar decorations
alter table public.profiles
  add column if not exists avatar_decoration text not null default 'none';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_avatar_decoration_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_avatar_decoration_check
      check (avatar_decoration in ('none', 'classic', 'pulse', 'aurora', 'prism'));
  end if;
end
$$;

create or replace function public.nexora_validate_avatar_decoration()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  membership_plan text;
  membership_active boolean := false;
begin
  if new.avatar_decoration is null then
    new.avatar_decoration := 'none';
  end if;

  if new.avatar_decoration in ('pulse', 'aurora', 'prism') then
    select m.plan,
           m.status = 'active' and (m.expires_at is null or m.expires_at > now())
      into membership_plan, membership_active
    from public.nexora_memberships m
    where m.user_id = new.id
    limit 1;

    if not coalesce(membership_active, false) then
      new.avatar_decoration := 'none';
    elsif new.avatar_decoration = 'prism' and membership_plan <> 'plus_max' then
      new.avatar_decoration := 'none';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists nexora_validate_avatar_decoration on public.profiles;
create trigger nexora_validate_avatar_decoration
before insert or update of avatar_decoration on public.profiles
for each row execute function public.nexora_validate_avatar_decoration();

create or replace function public.nexora_clear_invalid_avatar_decoration()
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
  set avatar_decoration = 'none'
  where id = target_user_id
    and avatar_decoration in ('pulse', 'aurora', 'prism')
    and (
      not coalesce(membership_active, false)
      or (avatar_decoration = 'prism' and active_plan <> 'plus_max')
    );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists nexora_clear_invalid_avatar_decoration on public.nexora_memberships;
create trigger nexora_clear_invalid_avatar_decoration
after update of plan, status, expires_at or delete on public.nexora_memberships
for each row execute function public.nexora_clear_invalid_avatar_decoration();
