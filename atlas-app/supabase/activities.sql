-- Deprecated: use device_events.sql (your project uses public.device_events).
-- Camera AI activity events (YOLO + Nemotron). Run in Supabase SQL Editor.

create table if not exists public.camera_activities (
  id uuid primary key default gen_random_uuid(),
  bubble uuid not null references public.bubbles (id) on delete cascade,
  device uuid not null references public.devices (id) on delete cascade,
  title text not null default 'Suspicious activity',
  summary text not null default '',
  incident_type text not null default 'suspicious_behavior',
  risk_level text not null default 'medium',
  suspicion_score real not null default 0,
  clip_storage_path text,
  nemotron_report jsonb not null default '{}'::jsonb,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists camera_activities_bubble_idx on public.camera_activities (bubble, created_at desc);
create index if not exists camera_activities_device_idx on public.camera_activities (device, created_at desc);

alter table public.camera_activities enable row level security;

grant select on table public.camera_activities to authenticated;
grant select, insert, update on table public.camera_activities to service_role;

drop policy if exists "Members can view camera activities" on public.camera_activities;
create policy "Members can view camera activities"
  on public.camera_activities for select to authenticated
  using (
    exists (
      select 1 from public.bubbles b
      where b.id = bubble and auth.uid() = any (coalesce(b.members, '{}'::uuid[]))
    )
  );

-- Service role (live monitor worker) bypasses RLS for inserts.
