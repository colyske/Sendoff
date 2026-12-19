-- No donor identity, free text, phone numbers or real payment references here.
create table public.sendoff_showcase_events (
 day date not null, request uuid not null, gift jsonb not null,
 created timestamptz not null default now(), primary key(day,request),
 check(jsonb_typeof(gift)='object' and octet_length(gift::text)<450)
);
alter table public.sendoff_showcase_events enable row level security;
revoke all on public.sendoff_showcase_events from public,anon,authenticated,service_role;
create function public.sendoff_showcase(today date, ticket uuid default null, item jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if today is distinct from (now() at time zone 'Africa/Nairobi')::date then raise exception 'Refresh demo'; end if;
 if ticket is not null and item is not null then
  perform pg_advisory_xact_lock(783507992);
  delete from public.sendoff_showcase_events where day<today;
  if (select count(*) from public.sendoff_showcase_events where day=today)>=5000 then raise exception 'Demo full'; end if;
  insert into public.sendoff_showcase_events(day,request,gift) values(today,ticket,item) on conflict do nothing;
  return 'true'::jsonb;
 end if;
 return coalesce((select jsonb_agg(gift||jsonb_build_object('id',request,'confirmed',created) order by created) from public.sendoff_showcase_events where day=today),'[]'::jsonb);
end $$;
revoke all on function public.sendoff_showcase(date,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.sendoff_showcase(date,uuid,jsonb) to service_role;
