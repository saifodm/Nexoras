begin;

-- Friends-only Nexora Social posts are readable by accepted friends; reactions
-- must follow the same visibility rule or the feed appears interactive but writes fail.
drop policy if exists infinity_social_reactions_read on public.nexora_social_reactions;
create policy infinity_social_reactions_read on public.nexora_social_reactions
for select to authenticated
using (
  exists (
    select 1
    from public.nexora_social_posts p
    where p.id = post_id
      and (
        p.author_id = auth.uid()
        or (
          p.visibility = 'community'
          and p.community_id is not null
          and public.nexora_is_community_member(p.community_id, auth.uid())
        )
        or (
          p.visibility = 'friends'
          and exists (
            select 1 from public.friend_requests f
            where f.status = 'accepted'
              and (
                (f.user_id = auth.uid() and f.friend_id = p.author_id)
                or (f.friend_id = auth.uid() and f.user_id = p.author_id)
              )
          )
        )
      )
  )
);

drop policy if exists infinity_social_reactions_write on public.nexora_social_reactions;
create policy infinity_social_reactions_write on public.nexora_social_reactions
for all to authenticated
using (user_id = auth.uid())
with check (
  user_id = auth.uid()
  and exists (
    select 1
    from public.nexora_social_posts p
    where p.id = post_id
      and (
        p.author_id = auth.uid()
        or (
          p.visibility = 'community'
          and p.community_id is not null
          and public.nexora_is_community_member(p.community_id, auth.uid())
        )
        or (
          p.visibility = 'friends'
          and exists (
            select 1 from public.friend_requests f
            where f.status = 'accepted'
              and (
                (f.user_id = auth.uid() and f.friend_id = p.author_id)
                or (f.friend_id = auth.uid() and f.user_id = p.author_id)
              )
          )
        )
      )
  )
);

-- Remove duplicate legacy participation rows before adding one-participation-per-user enforcement.
with ranked as (
  select ctid,
         row_number() over (
           partition by community_id, kind, created_by, metadata->>'parent_id'
           order by created_at, id
         ) as row_num
  from public.nexora_gaming_hub_items
  where kind in (
    'clans_activity','tournaments_activity','watch_activity','collectibles_activity',
    'quests_activity','lfg_activity','spaces_activity','reputation_activity',
    'music_activity','map_activity'
  )
    and metadata ? 'parent_id'
)
delete from public.nexora_gaming_hub_items target
using ranked
where target.ctid = ranked.ctid and ranked.row_num > 1;

create unique index if not exists nexora_gaming_hub_one_participation_per_member_idx
on public.nexora_gaming_hub_items (
  community_id, kind, created_by, (metadata->>'parent_id')
)
where kind in (
  'clans_activity','tournaments_activity','watch_activity','collectibles_activity',
  'quests_activity','lfg_activity','spaces_activity','reputation_activity',
  'music_activity','map_activity'
) and metadata ? 'parent_id';

-- Activity rows must point to a real entry of the matching feature in the same community.
drop policy if exists "Community members can create gaming hub entries" on public.nexora_gaming_hub_items;
create policy "Community members can create gaming hub entries"
on public.nexora_gaming_hub_items for insert to authenticated
with check (
  created_by = auth.uid()
  and public.nexora_is_community_member(community_id, auth.uid())
  and (
    kind not in (
      'clans_activity','tournaments_activity','watch_activity','collectibles_activity',
      'quests_activity','lfg_activity','spaces_activity','reputation_activity',
      'music_activity','map_activity'
    )
    or exists (
      select 1
      from public.nexora_gaming_hub_items parent
      where parent.id::text = nexora_gaming_hub_items.metadata->>'parent_id'
        and parent.community_id = nexora_gaming_hub_items.community_id
        and parent.kind = left(nexora_gaming_hub_items.kind, length(nexora_gaming_hub_items.kind) - 9)
    )
  )
);

commit;
