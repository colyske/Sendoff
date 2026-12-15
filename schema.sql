create table public.memorials (slug text primary key, revision integer not null default 1, payload jsonb not null);
alter table public.memorials enable row level security;
revoke all on public.memorials from public,anon,authenticated;
grant select,insert,update on public.memorials to service_role;
