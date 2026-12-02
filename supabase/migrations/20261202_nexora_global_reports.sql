-- Nexora global member reports
-- Run this migration once in Supabase SQL Editor.

create table if not exists public.nexora_global_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reported_user_id uuid not null references auth.users(id) on delete cascade,
  context_type text not null default 'direct_message',
  message_id text,
  content_snapshot text,
  reason text not null check (char_length(trim(reason)) between 1 and 1000),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolution_note text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint nexora_global_reports_not_self check (reporter_id <> reported_user_id)
);

create index if not exists nexora_global_reports_status_created_idx
  on public.nexora_global_reports (status, created_at desc);
create index if not exists nexora_global_reports_reported_user_idx
  on public.nexora_global_reports (reported_user_id, created_at desc);

alter table public.nexora_global_reports enable row level security;

drop policy if exists "Members can submit reports" on public.nexora_global_reports;
create policy "Members can submit reports"
  on public.nexora_global_reports for insert to authenticated
  with check (reporter_id = auth.uid() and reporter_id <> reported_user_id);

drop policy if exists "Platform staff can read reports" on public.nexora_global_reports;
create policy "Platform staff can read reports"
  on public.nexora_global_reports for select to authenticated
  using (
    exists (
      select 1 from public.nexora_user_roles r
      where r.user_id = auth.uid()
        and r.role in ('owner', 'admin', 'moderator')
    )
  );

drop policy if exists "Platform staff can update reports" on public.nexora_global_reports;
create policy "Platform staff can update reports"
  on public.nexora_global_reports for update to authenticated
  using (
    exists (
      select 1 from public.nexora_user_roles r
      where r.user_id = auth.uid()
        and r.role in ('owner', 'admin', 'moderator')
    )
  )
  with check (
    exists (
      select 1 from public.nexora_user_roles r
      where r.user_id = auth.uid()
        and r.role in ('owner', 'admin', 'moderator')
    )
  );

grant select, insert, update on public.nexora_global_reports to authenticated;
