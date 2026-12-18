-- Preserve attempts for reconciliation. Only active or completed debits consume fees.
alter table public.sendoff_withdrawals drop constraint sendoff_withdrawals_status_check,
 add constraint sendoff_withdrawals_status_check check(status in ('Sending','Review','Pending','Paid','Declined','Cancelled')),
 add constraint released_without_receipt check(status not in ('Declined','Cancelled') or receipt is null);
create unique index sendoff_owner_active_hold on public.sendoff_withdrawals((true))
 where status in ('Sending','Pending','Review') and reward_id is null;
drop index public.sendoff_owner_hold;
alter table public.sendoff_activity add column review_reason text;
grant select(review_reason) on public.sendoff_activity to service_role;

CREATE OR REPLACE FUNCTION public.sendoff_claim_reward(rid uuid, wid uuid, proof text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.sendoff_rewards%rowtype; dest text; charge bigint; available bigint;
begin
 perform 1 from public.sendoff_wallet where singleton for update;
 if not found or proof is null or proof !~ '^[0-9a-f]{64}$' then return null; end if;
 select * into r from public.sendoff_rewards where id=rid and withdrawal is null for update;
 if not found or r.reward<10 then return null; end if;
 select msisdn into dest from public.sendoff_referrers where code=r.code;
 charge:=public.sendoff_b2c_cost(r.reward::bigint*100);
 select coalesce(sum(fee),0)-(select coalesce(sum(topup),0) from public.sendoff_activity)
 -(select coalesce(sum(amount_minor+cost),0) from public.sendoff_withdrawals where status not in ('Declined','Cancelled'))
 into available from public.sendoff_activity where kind='Collection' and state='Confirmed';
 if charge is null or available<r.reward*100+charge then return null; end if;
 insert into public.sendoff_withdrawals(id,amount_minor,msisdn,digest,cost,reward_id) values(wid,r.reward*100,dest,proof,charge,r.id);
 update public.sendoff_rewards set withdrawal=wid where id=rid;
 return jsonb_build_object('msisdn',dest,'amount_minor',r.reward*100);
end $function$;

CREATE OR REPLACE FUNCTION public.sendoff_control(expected integer, rates jsonb, phone text, evidence text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w public.sendoff_wallet; item jsonb; ceiling int:=0; charge int;
begin
 select * into strict w from public.sendoff_wallet where singleton for update;
 if expected is distinct from w.version or length(trim(coalesce(evidence,''))) not between 3 and 180 then return false; end if;
 if rates is not null and phone is null then
  if jsonb_array_length(rates) not between 1 and 20 then return false; end if;
  for item in select value from jsonb_array_elements(rates) loop
   if item::text !~ '^\[[0-9]+, [0-9]+\]$' or (item->>0)::int<=ceiling then return false; end if;
   charge:=(item->>1)::int;
   if charge>10000 then return false; end if;
   ceiling:=(item->>0)::int;
  end loop;
  if ceiling<>250000 then return false; end if;
  insert into public.sendoff_control_log(version,kind,before_value,after_value,evidence) values(w.version+1,'Rates',w.bands,rates,evidence);
  update public.sendoff_wallet set bands=rates,version=w.version+1 where singleton;
 elsif rates is null and phone ~ '^254[17][0-9]{8}$' and phone<>w.msisdn then
  if exists(select from public.sendoff_withdrawals where (status in ('Sending','Pending','Review') and reward_id is null)) then return false; end if;
  insert into public.sendoff_control_log(version,kind,before_value,after_value,evidence) values(w.version+1,'Number',to_jsonb(right(w.msisdn,4)),to_jsonb(right(phone,4)),evidence);
  update public.sendoff_wallet set msisdn=phone,version=w.version+1 where singleton;
 else return false; end if;
 return true;
end $function$;

CREATE OR REPLACE FUNCTION public.sendoff_dashboard(section text, idx integer, filter_by text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare summary jsonb; records jsonb; total bigint; dest text; kind_filter text; page_start int=greatest(0,least(idx,1000000))*20;
begin
 select jsonb_build_object('gross',coalesce(sum(minor) filter(where state='Confirmed'),0),'fees',coalesce(sum(fee),0),'rounding',coalesce(sum(topup),0),
 'collected',count(*) filter(where state='Confirmed'),'cost',coalesce(sum(cost) filter(where state='Paid'),0),'costHeld',coalesce(sum(cost) filter(where kind='Payout' and state not in ('Declined','Paid')),0),'sent',coalesce(sum(minor) filter(where state='Paid'),0),
 'payouts',count(*) filter(where state='Paid'),'pledged',coalesce(sum(minor) filter(where state='Pledged'),0),
 'held',count(*) filter(where kind='Payout' and state not in ('Declined','Paid')),
 'today',coalesce(sum(minor) filter(where state='Confirmed' and occurred>=date_trunc('day',now(),'Africa/Nairobi')),0),
 'todayCount',count(*) filter(where state='Confirmed' and occurred>=date_trunc('day',now(),'Africa/Nairobi'))) into summary from public.sendoff_activity;
 select summary||jsonb_build_object('memorials',count(*),'published',count(*) filter(where payload->>'published'='true'),'raising',count(*) filter(where payload->>'published'='true' and payload->>'open'='true')) into summary
 from public.memorials where payload->>'production'='true' and payload->>'testCompleted' is distinct from 'true';
 select summary||jsonb_build_object('reserved',(summary->>'rounding')::bigint+coalesce(sum(amount_minor+cost) filter(where status not in ('Declined','Cancelled')),0),'withdrawalCost',coalesce(sum(cost) filter(where status='Paid'),0),'withdrawn',coalesce(sum(amount_minor) filter(where status='Paid' and not exists(select from public.sendoff_rewards where withdrawal=sendoff_withdrawals.id)),0),'rewardPaid',coalesce(sum(amount_minor) filter(where status='Paid' and exists(select from public.sendoff_rewards where withdrawal=sendoff_withdrawals.id)),0),'blocked',count(*) filter(where status in ('Sending','Pending','Review') and reward_id is null)>0) into summary from public.sendoff_withdrawals;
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
 'balance',coalesce((select sum(case when state='Confirmed' then minor-fee when kind='Payout' and state<>'Declined' then -minor-cost+topup else 0 end) from public.sendoff_activity a where a.slug=m.slug),0),
 'transferCount',coalesce(jsonb_array_length(payload->'transfers'),0),
 'busy',exists(select from public.sendoff_activity a where a.slug=m.slug and kind='Payout' and state not in ('Declined','Paid'))) entry
 from public.memorials m where payload->>'production'='true' and payload->>'testCompleted' is distinct from 'true' order by slug limit 20 offset page_start) a;
 elsif section in ('Contributions','Payouts') then
 kind_filter=case when section='Contributions' then 'Collection' else 'Payout' end;
 select count(*) into total from public.sendoff_activity where kind=kind_filter and (filter_by='All' or state=filter_by);
 select jsonb_agg(to_jsonb(a)||jsonb_build_object('name',m.payload->>'name') order by occurred desc,id desc) into records from
 (select * from public.sendoff_activity where kind=kind_filter and (filter_by='All' or state=filter_by) order by occurred desc,id desc limit 20 offset page_start) a join public.memorials m on m.slug=a.slug;
 elsif section='Referrals' then
 select count(*) into total from public.sendoff_rewards;
 select jsonb_agg(x) into records from (
  select r.slug,r.code,r.target,r.reward,r.qualified,right(f.msisdn,4) as ending,
  coalesce(w.status,'Queued') as status,w.cost,w.receipt,w.completed,w.id,w.provider_code,w.review_reason,w.responded_at,w.conversation_id
  from public.sendoff_rewards r join public.sendoff_referrers f using(code)
  left join public.sendoff_withdrawals w on r.withdrawal=w.id order by r.qualified desc,r.id limit 20 offset page_start) x;
 elsif section='Withdrawals' then
 select count(*) into total from public.sendoff_withdrawals;
 select jsonb_agg(w) into records from (select id,amount_minor,cost,status,at,completed,receipt,conversation_id,review_reason,provider_code,responded_at,(select code from public.sendoff_rewards where withdrawal=w.id) as referral from public.sendoff_withdrawals w order by at desc,id desc limit 20 offset page_start) w;
 end if;
 return jsonb_build_object('metrics',summary,'destination',dest,'records',coalesce(records,'[]'::jsonb),'total',coalesce(total,0));
end $function$;

CREATE OR REPLACE FUNCTION public.sendoff_project_rows(s text, p jsonb, prior jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 if coalesce((p->'transfers'->-1->>'topUpMinor')::bigint,0)>0 then
 perform 1 from public.sendoff_wallet where singleton for update;
 end if;
 insert into public.sendoff_activity(id,slug,kind,state,occurred,minor,reference,recipient,automatic,cost,topup,review_reason)
 select (t->>'id')::uuid,s,'Payout',t->>'status',coalesce(t->>'completed',t->>'at')::timestamptz,
 (t->>'amount_minor')::bigint,coalesce(t->>'receipt',t->>'conversation_id'),split_part(t->>'recipient',' · ',1)||' · •••• '||right(t->>'msisdn',4),coalesce((t->>'automatic')::boolean,false),coalesce((t->>'costMinor')::bigint,0),case when t->>'status'='Declined' then 0 else coalesce((t->>'topUpMinor')::bigint,0) end,t->>'review_reason'
 from jsonb_array_elements(p->'transfers') with ordinality a(t,i)
 where t is distinct from ((prior->'transfers')->(i::int-1))
 on conflict(id) do update set state=excluded.state,occurred=excluded.occurred,reference=excluded.reference,topup=excluded.topup,review_reason=excluded.review_reason
 where sendoff_activity.slug=s and sendoff_activity.state<>'Paid';
 end if;
end $function$;

CREATE OR REPLACE FUNCTION public.sendoff_reserve_checked(wid uuid, kes integer, proof text, destination text, expected integer, charge integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare available bigint;
begin
 perform 1 from public.sendoff_wallet where singleton and msisdn=destination and version=expected for update;
 if not found or charge is null or kes is null or kes not between 10 and 250000 or proof !~ '^[0-9a-f]{64}$' then return false; end if;
 if public.sendoff_b2c_cost(kes*100) is distinct from charge*100 then return false; end if;
 if exists(select from public.sendoff_withdrawals where id=wid or (status in ('Sending','Pending','Review') and reward_id is null)) then return false;end if;
 select coalesce(sum(fee),0)-(select coalesce(sum(topup),0) from public.sendoff_activity)-(select coalesce(sum(amount_minor+cost),0) from public.sendoff_withdrawals where status not in ('Declined','Cancelled')) into available from public.sendoff_activity where kind='Collection' and state='Confirmed';
 if available<(kes+charge)*100 then return false;end if;
 insert into public.sendoff_withdrawals(id,amount_minor,digest,msisdn,cost) values(wid,kes*100,proof,destination,charge*100);
 return true;
end $function$;

CREATE OR REPLACE FUNCTION public.sendoff_retire()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET "TimeZone" TO 'UTC'
AS $function$
declare m record; p jsonb; k text; n integer:=0;
begin
 for m in select slug,payload from public.memorials
 where payload->>'production'='true' and payload ? 'firstPublished'
 and coalesce((payload->>'preserveUntil')::timestamptz,(payload->>'firstPublished')::timestamptz+interval '90 days')
 <=now()
 for update skip locked loop
 p:=m.payload;
 if exists(select from jsonb_array_elements(coalesce(p->'ledger','[]')||coalesce(p->'renewals','[]')) r
 where r->>'payment' in ('Sending','Review','Pending') or r->>'status'='Pending')
 or exists(select from jsonb_array_elements(p->'transfers') t where coalesce(t->>'status','') not in ('Paid','Declined'))
 or exists(select from jsonb_array_elements(p->'ledger') r where r->>'status'='Confirmed' and (r->>'netMinor' is null or r->>'event' is null))
 or exists(select from (
 select r->>'recipient' as recipient,(r->>'netMinor')::bigint net from jsonb_array_elements(p->'ledger') r where r->>'status'='Confirmed'
 union all select t->>'recipient',-(t->>'amount_minor')::bigint-coalesce((t->>'costMinor')::bigint,0)+coalesce((t->>'topUpMinor')::bigint,0) from jsonb_array_elements(p->'transfers') t where t->>'status' is distinct from 'Declined'
 ) funds group by recipient having sum(net)<>0) then continue; end if;
 k:='retired_'||gen_random_uuid();
 insert into public.sendoff_archived_finance(archive_id,records)
 values(k,jsonb_build_object('transfers',p->'transfers','audit',p->'audit','renewals',p->'renewals',
 'ledger',(select jsonb_agg(r-'note'-'secret'-'digest') from jsonb_array_elements(p->'ledger') r where r->>'status'='Confirmed')));
 update public.sendoff_activity set slug=k where slug=m.slug;
 delete from public.memorials where slug=m.slug;
 n:=n+1;
 end loop;
 return n;
end $function$;
