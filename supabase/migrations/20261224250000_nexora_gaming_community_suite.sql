create table if not exists public.nexora_gaming_hub_items (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in (
    'clans','tournaments','watch','collectibles','quests','lfg','spaces','reputation','music','map',
    'clans_activity','tournaments_activity','watch_activity','collectibles_activity','quests_activity',
    'lfg_activity','spaces_activity','reputation_activity','music_activity','map_activity'
  )),
  title text not null check (char_length(trim(title)) between 1 and 100),
  description text not null default '' check (char_length(description) <= 500),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists nexora_gaming_hub_items_community_kind_created_idx
  on public.nexora_gaming_hub_items (community_id, kind, created_at desc);

alter table public.nexora_gaming_hub_items enable row level security;

drop policy if exists "Community members can view gaming hub entries" on public.nexora_gaming_hub_items;
create policy "Community members can view gaming hub entries"
  on public.nexora_gaming_hub_items for select to authenticated
  using (public.nexora_is_community_member(community_id, auth.uid()));

drop policy if exists "Community members can create gaming hub entries" on public.nexora_gaming_hub_items;
create policy "Community members can create gaming hub entries"
  on public.nexora_gaming_hub_items for insert to authenticated
  with check (
    created_by = auth.uid()
    and public.nexora_is_community_member(community_id, auth.uid())
  );

drop policy if exists "Authors and community managers can delete gaming hub entries" on public.nexora_gaming_hub_items;
create policy "Authors and community managers can delete gaming hub entries"
  on public.nexora_gaming_hub_items for delete to authenticated
  using (
    created_by = auth.uid()
    or public.nexora_can_manage_community(community_id)
  );

grant select, insert, delete on public.nexora_gaming_hub_items to authenticated;
