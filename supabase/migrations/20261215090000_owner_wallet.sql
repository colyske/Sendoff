-- Private reporting rows contain no payer phone, note, callback token or password.
create table public.sendoff_activity(
 id uuid primary key, slug text not null, kind text not null, state text not null,
 occurred timestamptz not null, minor bigint not null check(minor>0),
 fee bigint not null default 0 check(fee>=0 and fee<=minor), bps int, reference text, recipient text, automatic boolean
);
create index activity_page on public.sendoff_activity(kind,occurred desc,id desc);
create index activity_status on public.sendoff_activity(kind,state,occurred desc,id desc);
create index activity_memorial on public.sendoff_activity(slug,kind,state);
create unique index verified_checkout on public.sendoff_activity(reference) where kind='Collection' and state='Confirmed';
create unique index paid_receipt on public.sendoff_activity(reference) where kind='Payout' and state='Paid';

create table public.sendoff_wallet(singleton boolean primary key check(singleton), msisdn text not null check(msisdn ~ '^254[17][0-9]{8}$'),account_name text not null);
create table public.sendoff_withdrawals(
 id uuid primary key,amount_minor bigint not null check(amount_minor between 100 and 25000000 and amount_minor%100=0),
 msisdn text not null, digest text not null, status text not null default 'Sending' check(status in ('Sending','Pending','Review','Paid')),
 at timestamptz not null default now(), conversation_id text unique, originator_id text unique, receipt text unique, completed timestamptz
);
create unique index withdrawal_hold on public.sendoff_withdrawals((true)) where status<>'Paid';
create index withdrawal_page on public.sendoff_withdrawals(at desc,id desc);
alter table public.sendoff_activity enable row level security;
alter table public.sendoff_wallet enable row level security;
alter table public.sendoff_withdrawals enable row level security;
revoke all on public.sendoff_activity,public.sendoff_wallet,public.sendoff_withdrawals from public,anon,authenticated,service_role;
grant select on public.sendoff_activity,public.sendoff_wallet,public.sendoff_withdrawals to service_role;
grant update(status,conversation_id,originator_id,receipt,completed) on public.sendoff_withdrawals to service_role;

create function public.sendoff_project_rows(s text,p jsonb,prior jsonb) returns void language plpgsql security definer set search_path='' as $$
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
 insert into public.sendoff_activity(id,slug,kind,state,occurred,minor,reference,recipient,automatic)
 select (t->>'id')::uuid,s,'Payout',t->>'status',coalesce(t->>'completed',t->>'at')::timestamptz,
 (t->>'amount_minor')::bigint,coalesce(t->>'receipt',t->>'conversation_id'),split_part(t->>'recipient',' · ',1)||' · •••• '||right(t->>'msisdn',4),coalesce((t->>'automatic')::boolean,false)
 from jsonb_array_elements(p->'transfers') with ordinality a(t,i)
 where t is distinct from ((prior->'transfers')->(i::int-1))
 on conflict(id) do update set state=excluded.state,occurred=excluded.occurred,reference=excluded.reference
 where sendoff_activity.slug=s and sendoff_activity.state<>'Paid';
 end if;
end $$;
create function public.sendoff_activity_trigger() returns trigger language plpgsql security definer set search_path='' as $$
begin perform public.sendoff_project_rows(new.slug,new.payload,old.payload);return new;end $$;
create trigger sendoff_reporting after insert or update of payload on public.memorials for each row execute function public.sendoff_activity_trigger();
select public.sendoff_project_rows(slug,payload,null) from public.memorials where payload->>'production'='true';
revoke all on function public.sendoff_project_rows(text,jsonb,jsonb),public.sendoff_activity_trigger() from public,anon,authenticated,service_role;

create function public.sendoff_reserve(wid uuid,kes integer,proof text,destination text) returns boolean language plpgsql security definer set search_path='' as $$
declare available bigint;
begin
 perform 1 from public.sendoff_wallet where singleton and msisdn=destination for update;
 if not found or kes is null or kes<1 or kes>250000 or proof !~ '^[0-9a-f]{64}$' then return false; end if;
 if exists(select from public.sendoff_withdrawals where id=wid or status<>'Paid') then return false;end if;
 select coalesce(sum(fee),0)-(select coalesce(sum(amount_minor),0) from public.sendoff_withdrawals) into available from public.sendoff_activity where kind='Collection' and state='Confirmed';
 if available<kes*100 then return false;end if;
 insert into public.sendoff_withdrawals(id,amount_minor,digest,msisdn) values(wid,kes*100,proof,destination);
 return true;
end $$;
revoke all on function public.sendoff_reserve(uuid,int,text,text) from public,anon,authenticated;
grant execute on function public.sendoff_reserve(uuid,int,text,text) to service_role;
create function public.sendoff_dashboard(section text,idx int,filter_by text) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare summary jsonb; records jsonb; total bigint; dest text; kind_filter text; page_start int=greatest(0,least(idx,1000000))*20;
begin
 select jsonb_build_object('gross',coalesce(sum(minor) filter(where state='Confirmed'),0),'fees',coalesce(sum(fee),0),
 'collected',count(*) filter(where state='Confirmed'),'sent',coalesce(sum(minor) filter(where state='Paid'),0),
 'payouts',count(*) filter(where state='Paid'),'pledged',coalesce(sum(minor) filter(where state='Pledged'),0),
 'held',count(*) filter(where kind='Payout' and state<>'Paid'),
 'today',coalesce(sum(minor) filter(where state='Confirmed' and occurred>=date_trunc('day',now(),'Africa/Nairobi')),0),
 'todayCount',count(*) filter(where state='Confirmed' and occurred>=date_trunc('day',now(),'Africa/Nairobi'))) into summary from public.sendoff_activity;
 select summary||jsonb_build_object('memorials',count(*),'published',count(*) filter(where payload->>'published'='true'),'raising',count(*) filter(where payload->>'published'='true' and payload->>'open'='true')) into summary
 from public.memorials where payload->>'production'='true' and payload->>'testCompleted' is distinct from 'true';
 select summary||jsonb_build_object('reserved',coalesce(sum(amount_minor),0),'withdrawn',coalesce(sum(amount_minor) filter(where status='Paid'),0),'blocked',count(*) filter(where status<>'Paid')>0) into summary from public.sendoff_withdrawals;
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
 'balance',coalesce((select sum(case when state='Confirmed' then minor-fee when kind='Payout' then -minor else 0 end) from public.sendoff_activity a where a.slug=m.slug),0),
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
 select jsonb_agg(w) into records from (select id,amount_minor,status,at,completed,receipt,conversation_id from public.sendoff_withdrawals order by at desc,id desc limit 20 offset page_start) w;
 end if;
 return jsonb_build_object('metrics',summary,'destination',dest,'records',coalesce(records,'[]'::jsonb),'total',coalesce(total,0));
end $$;
revoke all on function public.sendoff_dashboard(text,int,text) from public,anon,authenticated;
grant execute on function public.sendoff_dashboard(text,int,text) to service_role;
