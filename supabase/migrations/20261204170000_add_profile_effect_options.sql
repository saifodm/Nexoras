-- Keep the profiles table constraint in sync with the profile effects offered by the app.
alter table public.profiles
  drop constraint if exists profiles_profile_effect_check;

alter table public.profiles
  add constraint profiles_profile_effect_check
  check (profile_effect in (
    'none',
    'shimmer',
    'orbit',
    'nova',
    'galaxy',
    'pulse',
    'frost',
    'ember'
  ));
