-- Keep the profiles table constraint in sync with every profile theme offered by the app.
alter table public.profiles
  drop constraint if exists profiles_profile_theme_check;

alter table public.profiles
  add constraint profiles_profile_theme_check
  check (profile_theme in (
    'default',
    'violet',
    'ocean',
    'sunset',
    'aurora',
    'prism',
    'midnight',
    'crimson',
    'emerald'
  ));
