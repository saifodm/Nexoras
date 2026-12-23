-- Platform-wide permissions for Nexora Admins and Moderators.
-- The Owner always bypasses this matrix. Permissions are checked in PostgreSQL
-- for sensitive staff data, not only in the dashboard UI.

create table if not exists public.nexora_staff_role_permissions (
  role text primary key check (role in ('admin', 'moderator')),
  permissions jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.nexora_staff_role_permissions enable row level security;
revoke all on public.nexora_staff_role_permissions from anon, authenticated;

insert into public.nexora_staff_role_permissions (role, permissions)
values
  ('admin', jsonb_build_object(
    'control', true, 'operations', true, 'support', true, 'features', true,
    'overview', true, 'communities', true, 'members', true, 'badges', true,
    'moderation', true, 'manage_moderation', true, 'audit', true, 'bot', true
  )),
  ('moderator', jsonb_build_object(
    'control', true, 'operations', true, 'support', true, 'features', false,
    'overview', true, 'communities', true, 'members', true, 'badges', false,
    'moderation', true, 'manage_moderation', false, 'audit', true, 'bot', false
  ))
on conflict (role) do nothing;

create or replace function public.nexora_staff_can(_permission text)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select auth.uid() is not null and (
    exists (
      select 1 from public.nexora_user_roles r
      where r.user_id = auth.uid() and r.role = 'owner'
    )
    or exists (
      select 1
      from public.nexora_user_roles r
      join public.nexora_staff_role_permissions p on p.role = r.role
      where r.user_id = auth.uid()
        and r.role in ('admin', 'moderator')
        and coalesce((p.permissions ->> _permission)::boolean, false)
    )
  );
$$;

revoke all on function public.nexora_staff_can(text) from public, anon;
grant execute on function public.nexora_staff_can(text) to authenticated;

create or replace function public.nexora_get_my_staff_permissions()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_role text;
  v_permissions jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select role into v_role from public.nexora_user_roles where user_id = auth.uid();
  if v_role = 'owner' then
    return jsonb_build_object(
      'control', true, 'operations', true, 'support', true, 'features', true,
      'overview', true, 'communities', true, 'members', true, 'badges', true,
      'moderation', true, 'manage_moderation', true, 'audit', true, 'bot', true
    );
  end if;
  select permissions into v_permissions
  from public.nexora_staff_role_permissions
  where role = v_role and v_role in ('admin', 'moderator');
  return coalesce(v_permissions, '{}'::jsonb);
end;
$$;

revoke all on function public.nexora_get_my_staff_permissions() from public, anon;
grant execute on function public.nexora_get_my_staff_permissions() to authenticated;

create or replace function public.nexora_admin_get_staff_permission_matrix()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_role text;
  v_matrix jsonb;
begin
  select role into v_role from public.nexora_user_roles where user_id = auth.uid();
  if auth.uid() is null or coalesce(v_role, '') <> 'owner' then
    raise exception 'Only the Nexora Owner can manage platform staff permissions.';
  end if;
  select coalesce(jsonb_object_agg(role, permissions), '{}'::jsonb)
  into v_matrix
  from public.nexora_staff_role_permissions
  where role in ('admin', 'moderator');
  return v_matrix;
end;
$$;

revoke all on function public.nexora_admin_get_staff_permission_matrix() from public, anon;
grant execute on function public.nexora_admin_get_staff_permission_matrix() to authenticated;

create or replace function public.nexora_admin_update_staff_permissions(_role text, _permissions jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_actor_role text;
  v_clean jsonb;
begin
  select role into v_actor_role from public.nexora_user_roles where user_id = auth.uid();
  if auth.uid() is null or coalesce(v_actor_role, '') <> 'owner' then
    raise exception 'Only the Nexora Owner can change platform staff permissions.';
  end if;
  if _role is null or _role not in ('admin', 'moderator') then
    raise exception 'Only Admin and Moderator permissions can be configured.';
  end if;
  if _permissions is null or jsonb_typeof(_permissions) <> 'object' then
    raise exception 'Permissions must be supplied as an object.';
  end if;

  select jsonb_object_agg(permission_key, coalesce((_permissions ->> permission_key)::boolean, false))
  into v_clean
  from unnest(array[
    'control','operations','support','features','overview','communities',
    'members','badges','moderation','manage_moderation','audit','bot'
  ]) as permission_key;

  insert into public.nexora_staff_role_permissions (role, permissions, updated_by, updated_at)
  values (_role, coalesce(v_clean, '{}'::jsonb), auth.uid(), now())
  on conflict (role) do update
    set permissions = excluded.permissions,
        updated_by = excluded.updated_by,
        updated_at = now();

  return v_clean;
end;
$$;

revoke all on function public.nexora_admin_update_staff_permissions(text, jsonb) from public, anon;
grant execute on function public.nexora_admin_update_staff_permissions(text, jsonb) to authenticated;

-- Restrictive policies are combined with existing policies using AND, so these
-- checks narrow staff access without replacing member-owned ticket/report access.
drop policy if exists "Nexora staff permission gate reports read" on public.nexora_global_reports;
create policy "Nexora staff permission gate reports read"
  on public.nexora_global_reports as restrictive for select to authenticated
  using (public.nexora_staff_can('moderation'));

drop policy if exists "Nexora staff permission gate reports update" on public.nexora_global_reports;
create policy "Nexora staff permission gate reports update"
  on public.nexora_global_reports as restrictive for update to authenticated
  using (public.nexora_staff_can('moderation'))
  with check (public.nexora_staff_can('moderation'));

drop policy if exists "Nexora staff permission gate support read" on public.nexora_support_tickets;
create policy "Nexora staff permission gate support read"
  on public.nexora_support_tickets as restrictive for select to authenticated
  using (user_id = auth.uid() or public.nexora_staff_can('support'));

drop policy if exists "Nexora staff permission gate support update" on public.nexora_support_tickets;
create policy "Nexora staff permission gate support update"
  on public.nexora_support_tickets as restrictive for update to authenticated
  using (public.nexora_staff_can('support'))
  with check (public.nexora_staff_can('support'));

drop policy if exists "Platform admins can manage feature flags" on public.nexora_platform_feature_flags;
create policy "Platform staff with feature permission can manage flags"
  on public.nexora_platform_feature_flags for all to authenticated
  using (public.nexora_staff_can('features'))
  with check (public.nexora_staff_can('features'));

drop policy if exists "Nexora staff permission gate feature insert" on public.nexora_platform_feature_flags;
create policy "Nexora staff permission gate feature insert"
  on public.nexora_platform_feature_flags as restrictive for insert to authenticated
  with check (public.nexora_staff_can('features'));

drop policy if exists "Nexora staff permission gate feature update" on public.nexora_platform_feature_flags;
create policy "Nexora staff permission gate feature update"
  on public.nexora_platform_feature_flags as restrictive for update to authenticated
  using (public.nexora_staff_can('features'))
  with check (public.nexora_staff_can('features'));

drop policy if exists "Nexora staff permission gate feature delete" on public.nexora_platform_feature_flags;
create policy "Nexora staff permission gate feature delete"
  on public.nexora_platform_feature_flags as restrictive for delete to authenticated
  using (public.nexora_staff_can('features'));

drop policy if exists "Nexora staff permission gate bot history" on public.nexora_bot_campaigns;
create policy "Nexora staff permission gate bot history"
  on public.nexora_bot_campaigns as restrictive for select to authenticated
  using (public.nexora_staff_can('bot'));

-- Keep the existing Bot UI and campaign policy in sync with the permission matrix.
create or replace function public.nexora_bot_is_staff()
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select public.nexora_staff_can('bot');
$$;

revoke all on function public.nexora_bot_is_staff() from public, anon;
grant execute on function public.nexora_bot_is_staff() to authenticated;

-- Gate global audit and moderation tables when they are present in this deployment.
do $$
begin
  if to_regclass('public.nexora_global_audit_logs') is not null then
    execute 'alter table public.nexora_global_audit_logs enable row level security';
    execute 'drop policy if exists "Nexora staff permission access audit read" on public.nexora_global_audit_logs';
    execute 'create policy "Nexora staff permission access audit read" on public.nexora_global_audit_logs for select to authenticated using (public.nexora_staff_can(''audit''))';
    execute 'drop policy if exists "Nexora staff permission gate audit read" on public.nexora_global_audit_logs';
    execute 'create policy "Nexora staff permission gate audit read" on public.nexora_global_audit_logs as restrictive for select to authenticated using (public.nexora_staff_can(''audit''))';
  end if;
  if to_regclass('public.nexora_global_warnings') is not null then
    execute 'alter table public.nexora_global_warnings enable row level security';
    execute 'drop policy if exists "Nexora staff permission access warnings read" on public.nexora_global_warnings';
    execute 'create policy "Nexora staff permission access warnings read" on public.nexora_global_warnings for select to authenticated using (public.nexora_staff_can(''moderation''))';
    execute 'drop policy if exists "Nexora staff permission gate warnings read" on public.nexora_global_warnings';
    execute 'create policy "Nexora staff permission gate warnings read" on public.nexora_global_warnings as restrictive for select to authenticated using (public.nexora_staff_can(''moderation''))';
    execute 'drop policy if exists "Nexora staff permission gate warnings update" on public.nexora_global_warnings';
    execute 'create policy "Nexora staff permission gate warnings update" on public.nexora_global_warnings as restrictive for update to authenticated using (public.nexora_staff_can(''manage_moderation'')) with check (public.nexora_staff_can(''manage_moderation''))';
    execute 'drop policy if exists "Nexora staff permission gate warnings insert" on public.nexora_global_warnings';
    execute 'create policy "Nexora staff permission gate warnings insert" on public.nexora_global_warnings as restrictive for insert to authenticated with check (public.nexora_staff_can(''manage_moderation''))';
    execute 'drop policy if exists "Nexora staff permission gate warnings delete" on public.nexora_global_warnings';
    execute 'create policy "Nexora staff permission gate warnings delete" on public.nexora_global_warnings as restrictive for delete to authenticated using (public.nexora_staff_can(''manage_moderation''))';
  end if;
  if to_regclass('public.nexora_global_bans') is not null then
    execute 'alter table public.nexora_global_bans enable row level security';
    execute 'drop policy if exists "Nexora staff permission access bans read" on public.nexora_global_bans';
    execute 'create policy "Nexora staff permission access bans read" on public.nexora_global_bans for select to authenticated using (public.nexora_staff_can(''moderation''))';
    execute 'drop policy if exists "Nexora staff permission gate bans read" on public.nexora_global_bans';
    execute 'create policy "Nexora staff permission gate bans read" on public.nexora_global_bans as restrictive for select to authenticated using (public.nexora_staff_can(''moderation''))';
    execute 'drop policy if exists "Nexora staff permission gate bans update" on public.nexora_global_bans';
    execute 'create policy "Nexora staff permission gate bans update" on public.nexora_global_bans as restrictive for update to authenticated using (public.nexora_staff_can(''manage_moderation'')) with check (public.nexora_staff_can(''manage_moderation''))';
    execute 'drop policy if exists "Nexora staff permission gate bans insert" on public.nexora_global_bans';
    execute 'create policy "Nexora staff permission gate bans insert" on public.nexora_global_bans as restrictive for insert to authenticated with check (public.nexora_staff_can(''manage_moderation''))';
    execute 'drop policy if exists "Nexora staff permission gate bans delete" on public.nexora_global_bans';
    execute 'create policy "Nexora staff permission gate bans delete" on public.nexora_global_bans as restrictive for delete to authenticated using (public.nexora_staff_can(''manage_moderation''))';
  end if;
end;
$$;

-- Staff badge changes are security-definer actions, so enforce the same permission here.
create or replace function public.nexora_admin_manage_badge(_target_user_id uuid, _badge_key text, _grant boolean)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if auth.uid() is null or not public.nexora_staff_can('badges') then
    raise exception 'You do not have permission to manage official Nexora badges.';
  end if;
  if _target_user_id is null or _target_user_id = auth.uid() then
    raise exception 'Choose another Nexora member.';
  end if;
  if _badge_key not in ('gamer','creator','artist','developer','community-builder','active-member','veteran','legend') then
    raise exception 'Unknown badge.';
  end if;
  if _grant then
    insert into public.nexora_user_badges(user_id,badge_key,source,granted_by)
    values(_target_user_id,_badge_key,'admin',auth.uid())
    on conflict(user_id,badge_key) do update
      set source='admin',granted_by=auth.uid(),granted_at=now();
  else
    delete from public.nexora_user_badges
    where user_id=_target_user_id and badge_key=_badge_key and source='admin';
  end if;
end;
$$;

revoke all on function public.nexora_admin_manage_badge(uuid,text,boolean) from public, anon;
grant execute on function public.nexora_admin_manage_badge(uuid,text,boolean) to authenticated;
