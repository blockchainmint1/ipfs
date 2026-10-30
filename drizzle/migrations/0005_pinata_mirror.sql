create table public.pinata_mirror (
  cid text primary key,
  name text not null default '',
  size bigint,
  mime text,
  pinata_created_at timestamptz,
  on_pinata boolean not null default true,
  last_seen_on_pinata timestamptz,
  on_node boolean not null default false,
  status text not null default 'pending',
  attempts integer not null default 0,
  last_error text,
  last_attempt_at timestamptz,
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.pinata_mirror to authenticated;
grant all on public.pinata_mirror to service_role;
alter table public.pinata_mirror enable row level security;
create policy "Admins manage pinata mirror" on public.pinata_mirror for all to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create index pinata_mirror_status_idx on public.pinata_mirror(status);

create table public.pinata_sync_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  trigger text not null default 'schedule',
  pinata_count integer,
  node_count integer,
  newly_copied integer not null default 0,
  failed integer not null default 0,
  flagged_removed integer not null default 0,
  error text
);
grant select, insert, update, delete on public.pinata_sync_runs to authenticated;
grant all on public.pinata_sync_runs to service_role;
alter table public.pinata_sync_runs enable row level security;
create policy "Admins manage pinata sync runs" on public.pinata_sync_runs for all to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));