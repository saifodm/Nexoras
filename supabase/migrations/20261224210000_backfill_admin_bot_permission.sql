-- Backfill the bot-management permission for existing platform admins.
-- The original permission seed used ON CONFLICT DO NOTHING, which meant
-- admins created before the bot permission existed could never see the controls.
insert into public.nexora_staff_role_permissions (role, permissions)
values ('admin', jsonb_build_object('bot', true))
on conflict (role) do update
set permissions = case
  when not (public.nexora_staff_role_permissions.permissions ? 'bot')
    then public.nexora_staff_role_permissions.permissions || jsonb_build_object('bot', true)
  else public.nexora_staff_role_permissions.permissions
end,
updated_at = case
  when not (public.nexora_staff_role_permissions.permissions ? 'bot') then now()
  else public.nexora_staff_role_permissions.updated_at
end;
