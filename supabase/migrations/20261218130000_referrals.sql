-- Referrers have no login. A code cannot change its destination.
create table public.sendoff_referrers(
 code text primary key check(code ~ '^[A-Z0-9]{4}$'),
 msisdn text unique not null check(msisdn ~ '^254[17][0-9]{8}$'),
 registered timestamptz not null default now(), bucket text not null
);
create index sendoff_registrations on public.sendoff_referrers(bucket,registered);
create table public.sendoff_rewards(
 id uuid primary key, code text not null references public.sendoff_referrers,
 slug text not null, target integer not null check(target between 1 and 100000000),
 reward integer not null check(reward between 1 and 250000 and reward<target),
 qualified timestamptz not null default now(),
 withdrawal uuid unique references public.sendoff_withdrawals
);
create index sendoff_waiting on public.sendoff_rewards(qualified) where withdrawal is null;
alter table public.sendoff_referrers enable row level security;
alter table public.sendoff_rewards enable row level security;
revoke all on public.sendoff_referrers, public.sendoff_rewards from public,anon,authenticated,service_role;
grant select on public.sendoff_referrers,public.sendoff_rewards to service_role;

create function public.sendoff_register_referrer(phone text,source_hash text) returns text
language plpgsql security definer set search_path='' as $$
declare link text; alphabet text:='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'; bytes bytea;
begin
 perform pg_advisory_xact_lock(hashtextextended(source_hash,17));
 select code into link from public.sendoff_referrers where msisdn=phone;
 if found then return link; end if;
 if (select count(*) from public.sendoff_referrers where bucket=source_hash and registered>now()-interval '1 hour')>=20 then return null; end if;
 for i in 1..32 loop
  bytes:=uuid_send(gen_random_uuid());
  select string_agg(substr(alphabet,1+get_byte(bytes,j)%36,1),'' order by j) into link from generate_series(0,3) j;
  insert into public.sendoff_referrers(code,msisdn,bucket) values(link,phone,source_hash) on conflict do nothing;
  if found then return link; end if;
  select code into link from public.sendoff_referrers where msisdn=phone;
  if found then return link; end if;
 end loop;
 return null;
end $$;

-- Runs after sendoff_reporting. Only provider-confirmed rows in this memorial's ledger count.
create function public.sendoff_qualify() returns trigger language plpgsql security definer set search_path='' as $$
declare p jsonb:=new.payload; r jsonb:=p->'referral'; dest text;
begin
 if r is null or p->>'production' is distinct from 'true' or not (p ? 'firstPublished')
 or p->'ledger' is not distinct from old.payload->'ledger'
 or exists(select from public.sendoff_rewards where id=(r->>'id')::uuid) then return new; end if;
 select msisdn into dest from public.sendoff_referrers where code=r->>'code';
 if dest is null or '+'||dest=p#>>'{contact,number}' then return new; end if;
 if (select coalesce(sum(a.minor),0) from public.sendoff_activity a
  where a.slug=new.slug and a.kind='Collection' and a.state='Confirmed' and a.reference is not null
  and a.id in (select (x->>'id')::uuid from jsonb_array_elements(p->'ledger') x where x->>'event'='stk-query:'||(x->>'checkout')))
  >= (r->>'target')::bigint*100 then
  insert into public.sendoff_rewards(id,slug,code,target,reward)
  values((r->>'id')::uuid,new.slug,r->>'code',(r->>'target')::int,(r->>'reward')::int) on conflict do nothing;
 end if;
 return new;
end $$;
create trigger zz_sendoff_qualify after update of payload on public.memorials for each row
 when (new.payload ? 'referral') execute function public.sendoff_qualify();

-- Share the Owner wallet lock and accounting. Never draw on a family's balance.
create function public.sendoff_claim_reward(rid uuid,wid uuid,proof text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.sendoff_rewards%rowtype; dest text; charge bigint; available bigint;
begin
 perform 1 from public.sendoff_wallet where singleton for update;
 if not found or proof is null or proof !~ '^[0-9a-f]{64}$' then return null; end if;
 select * into r from public.sendoff_rewards where id=rid and withdrawal is null for update;
 if not found then return null; end if;
 select msisdn into dest from public.sendoff_referrers where code=r.code;
 charge:=public.sendoff_b2c_cost(r.reward::bigint*100);
 select coalesce(sum(fee),0)-(select coalesce(sum(topup),0) from public.sendoff_activity)
 -(select coalesce(sum(amount_minor+cost),0) from public.sendoff_withdrawals)
 into available from public.sendoff_activity where kind='Collection' and state='Confirmed';
 if charge is null or available<r.reward*100+charge then return null; end if;
 insert into public.sendoff_withdrawals(id,amount_minor,msisdn,digest,cost) values(wid,r.reward*100,dest,proof,charge);
 update public.sendoff_rewards set withdrawal=wid where id=rid;
 return jsonb_build_object('msisdn',dest,'amount_minor',r.reward*100);
end $$;
revoke all on function public.sendoff_qualify(),public.sendoff_register_referrer(text,text),public.sendoff_claim_reward(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.sendoff_register_referrer(text,text),public.sendoff_claim_reward(uuid,uuid,text) to service_role;
create or replace function public.sendoff_dashboard(section text,idx int,filter_by text) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare summary jsonb; records jsonb; total bigint; dest text; kind_filter text; page_start int=greatest(0,least(idx,1000000))*20;
begin
 select jsonb_build_object('gross',coalesce(sum(minor) filter(where state='Confirmed'),0),'fees',coalesce(sum(fee),0),'rounding',coalesce(sum(topup),0),
 'collected',count(*) filter(where state='Confirmed'),'cost',coalesce(sum(cost) filter(where state='Paid'),0),'costHeld',coalesce(sum(cost) filter(where kind='Payout' and state<>'Paid'),0),'sent',coalesce(sum(minor) filter(where state='Paid'),0),
 'payouts',count(*) filter(where state='Paid'),'pledged',coalesce(sum(minor) filter(where state='Pledged'),0),
 'held',count(*) filter(where kind='Payout' and state<>'Paid'),
 'today',coalesce(sum(minor) filter(where state='Confirmed' and occurred>=date_trunc('day',now(),'Africa/Nairobi')),0),
 'todayCount',count(*) filter(where state='Confirmed' and occurred>=date_trunc('day',now(),'Africa/Nairobi'))) into summary from public.sendoff_activity;
 select summary||jsonb_build_object('memorials',count(*),'published',count(*) filter(where payload->>'published'='true'),'raising',count(*) filter(where payload->>'published'='true' and payload->>'open'='true')) into summary
 from public.memorials where payload->>'production'='true' and payload->>'testCompleted' is distinct from 'true';
 select summary||jsonb_build_object('reserved',(summary->>'rounding')::bigint+coalesce(sum(amount_minor+cost),0),'withdrawalCost',coalesce(sum(cost) filter(where status='Paid'),0),'withdrawn',coalesce(sum(amount_minor) filter(where status='Paid' and not exists(select from public.sendoff_rewards where withdrawal=sendoff_withdrawals.id)),0),'rewardPaid',coalesce(sum(amount_minor) filter(where status='Paid' and exists(select from public.sendoff_rewards where withdrawal=sendoff_withdrawals.id)),0),'blocked',count(*) filter(where status<>'Paid')>0) into summary from public.sendoff_withdrawals;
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
 'balance',coalesce((select sum(case when state='Confirmed' then minor-fee when kind='Payout' then -minor-cost+topup else 0 end) from public.sendoff_activity a where a.slug=m.slug),0),
 'transferCount',coalesce(jsonb_array_length(payload->'transfers'),0),
 'busy',exists(select from public.sendoff_activity a where a.slug=m.slug and kind='Payout' and state<>'Paid')) entry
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
  coalesce(w.status,'Queued') as status,w.cost,w.receipt,w.completed,w.id
  from public.sendoff_rewards r join public.sendoff_referrers f using(code)
  left join public.sendoff_withdrawals w on r.withdrawal=w.id order by r.qualified desc,r.id limit 20 offset page_start) x;
 elsif section='Withdrawals' then
 select count(*) into total from public.sendoff_withdrawals;
 select jsonb_agg(w) into records from (select id,amount_minor,cost,status,at,completed,receipt,conversation_id,(select code from public.sendoff_rewards where withdrawal=w.id) as referral from public.sendoff_withdrawals w order by at desc,id desc limit 20 offset page_start) w;
 end if;
 return jsonb_build_object('metrics',summary,'destination',dest,'records',coalesce(records,'[]'::jsonb),'total',coalesce(total,0));
end $$;
