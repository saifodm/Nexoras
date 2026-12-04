create table if not exists public.community_assets (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 32),
  kind text not null check (kind in ('emoji', 'sticker')),
  image_url text not null,
  created_at timestamptz not null default now(),
  unique (community_id, name, kind)
);

create index if not exists community_assets_community_kind_idx
  on public.community_assets (community_id, kind, created_at);

alter table public.community_assets enable row level security;

drop policy if exists "Community members can view custom assets" on public.community_assets;
create policy "Community members can view custom assets"
  on public.community_assets for select to authenticated
  using (exists (
    select 1 from public.community_members cm
    where cm.community_id = community_assets.community_id
      and cm.user_id = auth.uid()
  ));

drop policy if exists "Community members can add custom assets" on public.community_assets;
create policy "Community members can add custom assets"
  on public.community_assets for insert to authenticated
  with check (
    created_by = auth.uid()
    and exists (
      select 1 from public.community_members cm
      where cm.community_id = community_assets.community_id
        and cm.user_id = auth.uid()
    )
  );

drop policy if exists "Asset creators or community owners can delete assets" on public.community_assets;
create policy "Asset creators or community owners can delete assets"
  on public.community_assets for delete to authenticated
  using (
    created_by = auth.uid()
    or exists (
      select 1 from public.communities c
      where c.id = community_assets.community_id and c.owner_id = auth.uid()
    )
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-assets', 'community-assets', true, 2097152, array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Community members can upload community assets" on storage.objects;
create policy "Community members can upload community assets"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'community-assets'
    and exists (
      select 1 from public.community_members cm
      where cm.community_id::text = (storage.foldername(name))[1]
        and cm.user_id = auth.uid()
    )
    and (storage.foldername(name))[2] = auth.uid()::text
  );

drop policy if exists "Asset owners can delete community asset files" on storage.objects;
create policy "Asset owners can delete community asset files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'community-assets'
    and (
      (storage.foldername(name))[2] = auth.uid()::text
      or exists (
        select 1 from public.communities c
        where c.id::text = (storage.foldername(name))[1] and c.owner_id = auth.uid()
      )
    )
  );

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'community_assets'
  ) then
    alter publication supabase_realtime add table public.community_assets;
  end if;
end
$$;
