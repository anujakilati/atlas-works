-- AI / live-monitor events (matches Supabase device_events API).
-- Safe to re-run if the table already exists.

create table if not exists public.device_events (
  id uuid primary key default gen_random_uuid(),
  bubble uuid not null references public.bubbles (id) on delete cascade,
  device uuid not null references public.devices (id) on delete cascade,
  recording_id uuid references public.device_recordings (id) on delete set null,
  event_type text not null default 'suspicious_behavior',
  event_subtype text not null default 'live_monitor',
  risk_level text not null default 'medium',
  confidence double precision not null default 0,
  incident_confirmed boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists device_events_bubble_idx on public.device_events (bubble, created_at desc);
create index if not exists device_events_device_idx on public.device_events (device, created_at desc);

alter table public.device_events enable row level security;

grant select on table public.device_events to authenticated;
grant select, insert, update on table public.device_events to service_role;

drop policy if exists "Members can view device events" on public.device_events;
create policy "Members can view device events"
  on public.device_events for select to authenticated
  using (
    exists (
      select 1 from public.bubbles b
      where b.id = bubble and auth.uid() = any (coalesce(b.members, '{}'::uuid[]))
    )
  );
