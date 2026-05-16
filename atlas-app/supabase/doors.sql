-- Run in Supabase SQL Editor (safe to re-run).
-- Matches the doors table: id, bubble, name, status, locked, battery, last_opened, created_at, location

create table if not exists public.doors (
  id uuid primary key default gen_random_uuid(),
  bubble uuid not null references public.bubbles (id) on delete cascade,
  name text not null,
  location text not null default '',
  status text not null default 'online',
  locked boolean not null default true,
  battery int not null default 100,
  last_opened timestamptz,
  created_at timestamptz not null default now()
);

alter table public.doors add column if not exists location text not null default '';
alter table public.doors add column if not exists status text not null default 'online';
alter table public.doors add column if not exists locked boolean not null default true;
alter table public.doors add column if not exists battery int not null default 100;
alter table public.doors add column if not exists last_opened timestamptz;
alter table public.doors add column if not exists created_at timestamptz not null default now();

alter table public.doors drop constraint if exists doors_status_check;
alter table public.doors add constraint doors_status_check
  check (status in ('online', 'offline'));

create index if not exists doors_bubble_idx on public.doors (bubble);

alter table public.doors enable row level security;

grant select, insert, update, delete on table public.doors to authenticated;

drop policy if exists "Members can view doors" on public.doors;
drop policy if exists "Members can insert doors" on public.doors;
drop policy if exists "Members can update doors" on public.doors;
drop policy if exists "Members can delete doors" on public.doors;

create policy "Members can view doors"
  on public.doors for select to authenticated
  using (
    exists (
      select 1 from public.bubbles b
      where b.id = bubble and auth.uid() = any (coalesce(b.members, '{}'::uuid[]))
    )
  );

create policy "Members can insert doors"
  on public.doors for insert to authenticated
  with check (
    exists (
      select 1 from public.bubbles b
      where b.id = bubble and auth.uid() = any (coalesce(b.members, '{}'::uuid[]))
    )
  );

create policy "Members can update doors"
  on public.doors for update to authenticated
  using (
    exists (
      select 1 from public.bubbles b
      where b.id = bubble and auth.uid() = any (coalesce(b.members, '{}'::uuid[]))
    )
  );

create policy "Members can delete doors"
  on public.doors for delete to authenticated
  using (
    exists (
      select 1 from public.bubbles b
      where b.id = bubble and auth.uid() = any (coalesce(b.members, '{}'::uuid[]))
    )
  );

notify pgrst, 'reload schema';
