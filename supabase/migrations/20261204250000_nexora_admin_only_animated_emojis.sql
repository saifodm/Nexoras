-- Restrict animated community emoji uploads to the community owner or Nexora admins.
-- Static custom emojis and stickers retain the existing member-upload behavior.

drop policy if exists "Community members can add custom assets" on public.community_assets;
create policy "Members can add assets; admins can add animated emojis"
  on public.community_assets for insert to authenticated
  with check (
    created_by = auth.uid()
    and exists (
      select 1 from public.community_members cm
      where cm.community_id = community_assets.community_id
        and cm.user_id = auth.uid()
    )
    and (
      kind <> 'emoji'
      or image_url !~* '\\.gif($|[?#])'
      or exists (
        select 1 from public.communities c
        where c.id = community_assets.community_id
          and c.owner_id = auth.uid()
      )
      or exists (
        select 1 from public.nexora_user_roles nur
        where nur.user_id = auth.uid()
          and nur.role in ('owner', 'admin')
      )
    )
  );

drop policy if exists "Community members can upload community assets" on storage.objects;
create policy "Members upload assets; admins upload animated emojis"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'community-assets'
    and exists (
      select 1 from public.community_members cm
      where cm.community_id::text = (storage.foldername(name))[1]
        and cm.user_id = auth.uid()
    )
    and (storage.foldername(name))[2] = auth.uid()::text
    and (
      coalesce(metadata->>'mimetype', '') <> 'image/gif'
      or exists (
        select 1 from public.communities c
        where c.id::text = (storage.foldername(name))[1]
          and c.owner_id = auth.uid()
      )
      or exists (
        select 1 from public.nexora_user_roles nur
        where nur.user_id = auth.uid()
          and nur.role in ('owner', 'admin')
      )
    )
  );
