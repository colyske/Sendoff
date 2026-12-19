create table public.sendoff_owner_security(
 id integer primary key check(id=1),
 revision bigint not null default 0,
 sealed text not null default ''
);
alter table public.sendoff_owner_security enable row level security;
revoke all on public.sendoff_owner_security from public,anon,authenticated,service_role;
grant select,update on public.sendoff_owner_security to service_role;
insert into public.sendoff_owner_security(id) values(1);
