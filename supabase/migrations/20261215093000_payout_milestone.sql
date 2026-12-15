-- Only wake existing automatic authorizations with unreserved, transferable funds.
create or replace function public.sendoff_ready_payouts() returns table(slug text)
language sql stable security invoker set search_path='' as $$
 with net as (
 select a.slug, sum(case when a.state='Confirmed' then a.minor-a.fee when a.kind='Payout' then -a.minor-a.cost else 0 end) as available,
 bool_or(a.kind='Payout' and a.state<>'Paid') as held
 from public.sendoff_activity a group by a.slug)
 select m.slug from public.memorials m join net n on n.slug=m.slug
 where n.available>=100*coalesce((m.payload->>'milestone')::int,10) and not n.held and m.payload->>'production'='true'
 and m.payload->>'testCompleted' is distinct from 'true'
 and m.payload#>>'{automatic,recipient}'=m.payload->>'recipient'
 and m.payload->>'approved'=m.payload->>'recipient'
 order by m.slug limit 5
$$;
revoke all on function public.sendoff_ready_payouts() from public,anon,authenticated;
grant execute on function public.sendoff_ready_payouts() to service_role;
