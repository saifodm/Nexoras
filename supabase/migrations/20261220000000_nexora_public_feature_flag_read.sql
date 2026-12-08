-- Allow signed-in members to read rollout flags so client apps can enforce them.
-- Writes remain restricted by the existing Owner/Admin policy.
drop policy if exists "Authenticated users can read platform feature flags" on public.nexora_platform_feature_flags;
create policy "Authenticated users can read platform feature flags"
  on public.nexora_platform_feature_flags
  for select to authenticated
  using (true);
