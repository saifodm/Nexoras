-- Make membership DELETE events available to connected clients and reset onboarding on leave/kick.
-- Remove acknowledgements belonging to users who are already outside the community.
-- This also repairs stale completion rows left by kicks that happened before this migration.
delete from public.nexora_community_onboarding_completions c
where not exists (
  select 1 from public.community_members m
  where m.community_id = c.community_id and m.user_id = c.user_id
);

alter table public.community_members replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.community_members;
exception
  when duplicate_object then null;
  when undefined_object then null;
end;
$$;

create or replace function public.nexora_reset_onboarding_after_membership_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.nexora_community_onboarding_completions
  where community_id = old.community_id and user_id = old.user_id;
  return old;
end;
$$;

drop trigger if exists nexora_reset_onboarding_after_membership_delete on public.community_members;
create trigger nexora_reset_onboarding_after_membership_delete
after delete on public.community_members
for each row execute function public.nexora_reset_onboarding_after_membership_delete();

revoke all on function public.nexora_reset_onboarding_after_membership_delete() from public, anon, authenticated;
