create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  key_prefix text not null,
  key_hash text not null unique,
  created_by uuid,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz,
  upload_count integer not null default 0,
  bytes_uploaded bigint not null default 0
);
grant select, insert, update, delete on public.api_keys to authenticated;
grant all on public.api_keys to service_role;
alter table public.api_keys enable row level security;
create policy "Admins manage api keys" on public.api_keys for all to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

create table public.api_uploads (
  id uuid primary key default gen_random_uuid(),
  api_key_id uuid references public.api_keys(id) on delete set null,
  cid text not null,
  file_name text,
  size_bytes bigint,
  kind text not null default 'upload',
  created_at timestamptz not null default now()
);
grant select on public.api_uploads to authenticated;
grant all on public.api_uploads to service_role;
alter table public.api_uploads enable row level security;
create policy "Admins read uploads" on public.api_uploads for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));
create index api_uploads_created_idx on public.api_uploads (created_at desc);