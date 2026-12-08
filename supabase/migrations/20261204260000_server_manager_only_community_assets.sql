-- Restrict all community emoji and sticker uploads to server managers.
-- A server manager is the owner, a global Nexora admin, or a member assigned
-- a community role whose Manage Server permission is enabled.

drop policy if exists "Members can add assets; admins can add animated emojis" on public.community_assets;
drop policy if exists "Community members can add custom assets" on public.community_assets;
drop policy if exists "Server managers can add community assets" on public.community_assets;
create policy "Server managers can add community assets"
  on public.community_assets for insert to authenticated
  with check (
    created_by = auth.uid()
    and exists (
      select 1
      from public.community_members cm
      where cm.community_id = community_assets.community_id
        and cm.user_id = auth.uid()
    )
    and (
      exists (
        select 1
        from public.communities c
        where c.id = community_assets.community_id
          and c.owner_id = auth.uid()
      )
      or exists (
        select 1
        from public.nexora_user_roles nur
        where nur.user_id = auth.uid()
          and nur.role in ('owner', 'admin')
      )
      or exists (
        select 1
        from public.community_member_roles cmr
        join public.community_roles cr
          on cr.id = cmr.role_id
         and cr.community_id = cmr.community_id
        where cmr.community_id = community_assets.community_id
          and cmr.user_id = auth.uid()
          and coalesce((cr.permissions ->> 'manage_server')::boolean, false)
      )
    )
  );

drop policy if exists "Members upload assets; admins upload animated emojis" on storage.objects;
drop policy if exists "Community members can upload community assets" on storage.objects;
drop policy if exists "Server managers can upload community assets" on storage.objects;
create policy "Server managers can upload community assets"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'community-assets'
    and exists (
      select 1
      from public.community_members cm
      where cm.community_id::text = (storage.foldername(name))[1]
        and cm.user_id = auth.uid()
    )
    and (storage.foldername(name))[2] = auth.uid()::text
    and (
      exists (
        select 1
        from public.communities c
        where c.id::text = (storage.foldername(name))[1]
          and c.owner_id = auth.uid()
      )
      or exists (
        select 1
        from public.nexora_user_roles nur
        where nur.user_id = auth.uid()
          and nur.role in ('owner', 'admin')
      )
      or exists (
        select 1
        from public.community_member_roles cmr
        join public.community_roles cr
          on cr.id = cmr.role_id
         and cr.community_id = cmr.community_id
        where cmr.community_id::text = (storage.foldername(name))[1]
          and cmr.user_id = auth.uid()
          and coalesce((cr.permissions ->> 'manage_server')::boolean, false)
      )
    )
  );
