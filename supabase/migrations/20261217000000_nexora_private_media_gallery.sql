-- Private cloud media gallery for Nexora Plus and Plus Max.
-- Files are stored under {auth.uid()}/{album_id}/{file_name}; no public URLs are exposed.

create table if not exists public.nexora_media_albums (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 32),
  created_at timestamptz not null default now()
);

create unique index if not exists nexora_media_albums_user_name_unique
  on public.nexora_media_albums (user_id, lower(name));

alter table public.nexora_media_albums enable row level security;

drop policy if exists "Users can view their own media albums" on public.nexora_media_albums;
create policy "Users can view their own media albums"
  on public.nexora_media_albums for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users can create their own media albums" on public.nexora_media_albums;
create policy "Users can create their own media albums"
  on public.nexora_media_albums for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.nexora_memberships membership
      where membership.user_id = auth.uid()
        and membership.status = 'active'
        and (membership.expires_at is null or membership.expires_at > now())
    )
  );

drop policy if exists "Users can rename their own media albums" on public.nexora_media_albums;
create policy "Users can rename their own media albums"
  on public.nexora_media_albums for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Users can delete their own media albums" on public.nexora_media_albums;
create policy "Users can delete their own media albums"
  on public.nexora_media_albums for delete to authenticated
  using (user_id = auth.uid());

grant select, insert, update, delete on public.nexora_media_albums to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'nexora-media-gallery',
  'nexora-media-gallery',
  false,
  52428800,
  array['image/jpeg','image/png','image/webp','image/gif','image/avif','video/mp4','video/webm']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users can view their own gallery media" on storage.objects;
create policy "Users can view their own gallery media"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'nexora-media-gallery'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.nexora_media_albums album
      where album.id::text = (storage.foldername(name))[2]
        and album.user_id = auth.uid()
    )
  );

drop policy if exists "Users can upload their own gallery media" on storage.objects;
create policy "Users can upload their own gallery media"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'nexora-media-gallery'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.nexora_media_albums album
      where album.id::text = (storage.foldername(name))[2]
        and album.user_id = auth.uid()
    )
    and exists (
      select 1 from public.nexora_memberships membership
      where membership.user_id = auth.uid()
        and membership.status = 'active'
        and (membership.expires_at is null or membership.expires_at > now())
        and (
          membership.plan = 'plus_max'
          or coalesce((metadata ->> 'size')::bigint, 0) <= 26214400
        )
    )
  );

drop policy if exists "Users can delete their own gallery media" on storage.objects;
create policy "Users can delete their own gallery media"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'nexora-media-gallery'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.nexora_media_albums album
      where album.id::text = (storage.foldername(name))[2]
        and album.user_id = auth.uid()
    )
  );
