create table public.sendoff_journal (
 slug text primary key check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 position integer unique not null check(position>=0),
 article jsonb not null check(jsonb_typeof(article)='object' and slug=article->>'slug'),
 due timestamptz not null,
 published timestamptz
);
create unique index sendoff_journal_titles on public.sendoff_journal(lower(trim(article->>'title')));
create unique index sendoff_journal_copy on public.sendoff_journal(md5((article->'sections')::text));
create unique index sendoff_journal_daily on public.sendoff_journal(due) where position>=4;
alter table public.sendoff_journal enable row level security;
revoke all on public.sendoff_journal from public,anon,authenticated,service_role;
grant select on public.sendoff_journal to service_role;

-- Release all due editions, including any missed during an outage. Concurrent calls
-- cannot change the original publication timestamp or repeat a release.
create function public.sendoff_publish() returns int language plpgsql security definer set search_path='' as $$
declare released integer;
begin
 update public.sendoff_journal set published=due where published is null and due<=now();
 get diagnostics released=row_count;
 return released;
end $$;
revoke all on function public.sendoff_publish() from public,anon,authenticated;
grant execute on function public.sendoff_publish() to service_role;
