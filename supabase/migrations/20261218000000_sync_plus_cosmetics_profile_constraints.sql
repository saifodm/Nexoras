-- Keep profile cosmetic constraints and server-side membership validation in sync
-- with the Plus Cosmetics collection. Existing selections remain valid.

alter table public.profiles
  drop constraint if exists profiles_profile_effect_check,
  drop constraint if exists profiles_profile_theme_check,
  drop constraint if exists profiles_avatar_decoration_check;

alter table public.profiles
  add constraint profiles_profile_effect_check
    check (profile_effect in (
      'none', 'shimmer', 'orbit', 'nova', 'galaxy', 'pulse', 'frost', 'ember',
      'starlight', 'aurora', 'glitch'
    )),
  add constraint profiles_profile_theme_check
    check (profile_theme in (
      'default', 'violet', 'ocean', 'sunset', 'aurora', 'prism',
      'midnight', 'crimson', 'emerald', 'rose', 'cyber', 'obsidian'
    )),
  add constraint profiles_avatar_decoration_check
    check (avatar_decoration in (
      'none', 'classic', 'pulse', 'aurora', 'prism', 'comet', 'gilded', 'spectral'
    ));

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

  if new.profile_effect in (
    'shimmer', 'orbit', 'pulse', 'frost', 'starlight',
    'nova', 'galaxy', 'ember', 'aurora', 'glitch'
  ) then
    select m.plan,
           m.status = 'active' and (m.expires_at is null or m.expires_at > now())
      into membership_plan, membership_active
    from public.nexora_memberships m
    where m.user_id = new.id
    limit 1;

    if not coalesce(membership_active, false) then
      new.profile_effect := 'none';
    elsif new.profile_effect in ('nova', 'galaxy', 'ember', 'aurora', 'glitch')
      and membership_plan <> 'plus_max' then
      new.profile_effect := 'none';
    end if;
  end if;

  return new;
end;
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
    elsif new.profile_theme in ('aurora', 'prism', 'emerald', 'cyber', 'obsidian')
      and membership_plan <> 'plus_max' then
      new.profile_theme := 'default';
    end if;
  end if;

  return new;
end;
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

  if new.avatar_decoration in ('pulse', 'aurora', 'prism', 'comet', 'gilded', 'spectral') then
    select m.plan,
           m.status = 'active' and (m.expires_at is null or m.expires_at > now())
      into membership_plan, membership_active
    from public.nexora_memberships m
    where m.user_id = new.id
    limit 1;

    if not coalesce(membership_active, false) then
      new.avatar_decoration := 'none';
    elsif new.avatar_decoration in ('prism', 'gilded', 'spectral')
      and membership_plan <> 'plus_max' then
      new.avatar_decoration := 'none';
    end if;
  end if;

  return new;
end;
$$;
