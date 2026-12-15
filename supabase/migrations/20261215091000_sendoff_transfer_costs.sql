create function public.sendoff_b2c_cost(minor bigint) returns bigint language sql immutable strict set search_path='' as $$
 select case when minor between 100 and 10000 then 0 when minor between 10001 and 150000 then 500 when minor between 150001 and 500000 then 900 when minor between 500001 and 2000000 then 1100 when minor between 2000001 and 25000000 then 1300 end::bigint
$$;
revoke all on function public.sendoff_b2c_cost(bigint) from public,anon,authenticated;
grant execute on function public.sendoff_b2c_cost(bigint) to service_role;
alter table public.sendoff_activity add column cost bigint not null default 0;
alter table public.sendoff_withdrawals add column cost bigint generated always as (public.sendoff_b2c_cost(amount_minor)) stored;
create or replace function public.sendoff_project_rows(s text,p jsonb,prior jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 if not coalesce((p->>'production')::boolean,false) then return; end if;
 if p->'ledger' is distinct from prior->'ledger' then
 insert into public.sendoff_activity(id,slug,kind,state,occurred,minor,fee,bps,reference)
 select (r->>'id')::uuid,s,'Collection',r->>'status',coalesce(r->>'confirmed',r->>'at')::timestamptz,
 (r->>'amount')::bigint*100,case when r->>'status'='Confirmed' then (r->>'feeMinor')::bigint else 0 end,
 (r->>'bps')::int,r->>'checkout'
 from jsonb_array_elements(p->'ledger') with ordinality a(r,i)
 where r is distinct from ((prior->'ledger')->(i::int-1))
 and (r->>'status'<>'Confirmed' or (r->>'checkout' is not null and r->>'event'='stk-query:'||(r->>'checkout') and (r->>'feeMinor')::bigint+(r->>'netMinor')::bigint=(r->>'amount')::bigint*100))
 on conflict(id) do update set state=excluded.state,occurred=excluded.occurred,fee=excluded.fee,bps=excluded.bps,reference=excluded.reference
 where sendoff_activity.slug=s and sendoff_activity.state<>'Confirmed';
 end if;
 if p->'transfers' is distinct from prior->'transfers' then
 insert into public.sendoff_activity(id,slug,kind,state,occurred,minor,reference,recipient,automatic,cost)
 select (t->>'id')::uuid,s,'Payout',t->>'status',coalesce(t->>'completed',t->>'at')::timestamptz,
 (t->>'amount_minor')::bigint,coalesce(t->>'receipt',t->>'conversation_id'),split_part(t->>'recipient',' · ',1)||' · •••• '||right(t->>'msisdn',4),coalesce((t->>'automatic')::boolean,false),coalesce((t->>'costMinor')::bigint,0)
 from jsonb_array_elements(p->'transfers') with ordinality a(t,i)
 where t is distinct from ((prior->'transfers')->(i::int-1))
 on conflict(id) do update set state=excluded.state,occurred=excluded.occurred,reference=excluded.reference
 where sendoff_activity.slug=s and sendoff_activity.state<>'Paid';
 end if;
end $$;
create or replace function public.sendoff_reserve(wid uuid,kes integer,proof text,destination text) returns boolean language plpgsql security definer set search_path='' as $$
declare available bigint;
begin
 perform 1 from public.sendoff_wallet where singleton and msisdn=destination for update;
 if not found or kes is null or kes<1 or kes>250000 or proof !~ '^[0-9a-f]{64}$' then return false; end if;
 if exists(select from public.sendoff_withdrawals where id=wid or status<>'Paid') then return false;end if;
 select coalesce(sum(fee),0)-(select coalesce(sum(amount_minor+cost),0) from public.sendoff_withdrawals) into available from public.sendoff_activity where kind='Collection' and state='Confirmed';
 if available<kes*100+public.sendoff_b2c_cost(kes*100) then return false;end if;
 insert into public.sendoff_withdrawals(id,amount_minor,digest,msisdn) values(wid,kes*100,proof,destination);
 return true;
end $$;
revoke all on function public.sendoff_reserve(uuid,int,text,text) from public,anon,authenticated;
grant execute on function public.sendoff_reserve(uuid,int,text,text) to service_role;
create or replace function public.sendoff_dashboard(section text,idx int,filter_by text) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare summary jsonb; records jsonb; total bigint; dest text; kind_filter text; page_start int=greatest(0,least(idx,1000000))*20;
begin
 select jsonb_build_object('gross',coalesce(sum(minor) filter(where state='Confirmed'),0),'fees',coalesce(sum(fee),0),
 'collected',count(*) filter(where state='Confirmed'),'cost',coalesce(sum(cost) filter(where state='Paid'),0),'costHeld',coalesce(sum(cost) filter(where kind='Payout' and state<>'Paid'),0),'sent',coalesce(sum(minor) filter(where state='Paid'),0),
 'payouts',count(*) filter(where state='Paid'),'pledged',coalesce(sum(minor) filter(where state='Pledged'),0),
 'held',count(*) filter(where kind='Payout' and state<>'Paid'),
 'today',coalesce(sum(minor) filter(where state='Confirmed' and occurred>=date_trunc('day',now(),'Africa/Nairobi')),0),
 'todayCount',count(*) filter(where state='Confirmed' and occurred>=date_trunc('day',now(),'Africa/Nairobi'))) into summary from public.sendoff_activity;
 select summary||jsonb_build_object('memorials',count(*),'published',count(*) filter(where payload->>'published'='true'),'raising',count(*) filter(where payload->>'published'='true' and payload->>'open'='true')) into summary
 from public.memorials where payload->>'production'='true' and payload->>'testCompleted' is distinct from 'true';
 select summary||jsonb_build_object('reserved',coalesce(sum(amount_minor+cost),0),'withdrawalCost',coalesce(sum(cost) filter(where status='Paid'),0),'withdrawn',coalesce(sum(amount_minor) filter(where status='Paid'),0),'blocked',count(*) filter(where status<>'Paid')>0) into summary from public.sendoff_withdrawals;
 select '•••• '||right(msisdn,4) into dest from public.sendoff_wallet where singleton;
 if section='Overview' then
 select summary||jsonb_build_object('week',jsonb_agg(jsonb_build_object('day',d::date,'gross',coalesce(v,0)) order by d)) into summary
 from generate_series((now() at time zone 'Africa/Nairobi')::date-6,(now() at time zone 'Africa/Nairobi')::date,interval '1 day') d
 left join (select (occurred at time zone 'Africa/Nairobi')::date as day,sum(minor) v from public.sendoff_activity where state='Confirmed' and occurred>=now()-interval '7 days' group by 1) a on a.day=d::date;
 elsif section='Memorials' then
 total=(summary->>'memorials')::bigint;
 select jsonb_agg(entry) into records from (
 select jsonb_build_object('slug',slug,'name',payload->>'name','published',payload->'published','open',payload->'open',
 'recipient',payload->>'recipient','live',payload->>'approved'=payload->>'recipient','automatic',payload?'automatic',
 'balance',coalesce((select sum(case when state='Confirmed' then minor-fee when kind='Payout' then -minor-cost else 0 end) from public.sendoff_activity a where a.slug=m.slug),0),
 'transferCount',coalesce(jsonb_array_length(payload->'transfers'),0),
 'busy',exists(select from public.sendoff_activity a where a.slug=m.slug and kind='Payout' and state<>'Paid')) entry
 from public.memorials m where payload->>'production'='true' and payload->>'testCompleted' is distinct from 'true' order by slug limit 20 offset page_start) a;
 elsif section in ('Contributions','Payouts') then
 kind_filter=case when section='Contributions' then 'Collection' else 'Payout' end;
 select count(*) into total from public.sendoff_activity where kind=kind_filter and (filter_by='All' or state=filter_by);
 select jsonb_agg(to_jsonb(a)||jsonb_build_object('name',m.payload->>'name') order by occurred desc,id desc) into records from
 (select * from public.sendoff_activity where kind=kind_filter and (filter_by='All' or state=filter_by) order by occurred desc,id desc limit 20 offset page_start) a join public.memorials m on m.slug=a.slug;
 elsif section='Withdrawals' then
 select count(*) into total from public.sendoff_withdrawals;
 select jsonb_agg(w) into records from (select id,amount_minor,cost,status,at,completed,receipt,conversation_id from public.sendoff_withdrawals order by at desc,id desc limit 20 offset page_start) w;
 end if;
 return jsonb_build_object('metrics',summary,'destination',dest,'records',coalesce(records,'[]'::jsonb),'total',coalesce(total,0));
end $$;
revoke all on function public.sendoff_dashboard(text,int,text) from public,anon,authenticated;
grant execute on function public.sendoff_dashboard(text,int,text) to service_role;
