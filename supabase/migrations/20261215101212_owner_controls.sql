alter table public.sendoff_wallet
 add column bands jsonb not null default '[[100,0],[1500,5],[5000,9],[20000,11],[250000,13]]',
 add column version integer not null default 1;
create table public.sendoff_control_log(
 version int primary key, at timestamptz not null default now(), kind text not null,
 before_value jsonb not null, after_value jsonb not null, evidence text not null
);
alter table public.sendoff_control_log enable row level security;
revoke all on public.sendoff_control_log from public,anon,authenticated,service_role;
grant select on public.sendoff_control_log to service_role;

create function public.sendoff_control(expected integer, rates jsonb, phone text, evidence text)
returns boolean language plpgsql security definer set search_path='' as $$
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
  if exists(select from public.sendoff_withdrawals where status<>'Paid') then return false; end if;
  insert into public.sendoff_control_log(version,kind,before_value,after_value,evidence) values(w.version+1,'Number',to_jsonb(right(w.msisdn,4)),to_jsonb(right(phone,4)),evidence);
  update public.sendoff_wallet set msisdn=phone,version=w.version+1 where singleton;
 else return false; end if;
 return true;
end $$;

-- Freeze the charge when reserving funds, including across later tariff changes.
alter table public.sendoff_withdrawals alter column cost drop expression;
create or replace function public.sendoff_b2c_cost(minor bigint) returns bigint
language sql stable strict set search_path='' as $$
 select 100*(v->>1)::bigint from public.sendoff_wallet w, jsonb_array_elements(w.bands) v
 where singleton and minor between 100 and 100*(v->>0)::bigint order by (v->>0)::int limit 1
$$;
create function public.sendoff_reserve_checked(wid uuid, kes int, proof text, destination text, expected int, charge int)
returns boolean language plpgsql security definer set search_path='' as $$
declare available bigint;
begin
 perform 1 from public.sendoff_wallet where singleton and msisdn=destination and version=expected for update;
 if not found or charge is null or kes is null or kes not between 1 and 250000 or proof !~ '^[0-9a-f]{64}$' then return false; end if;
 if public.sendoff_b2c_cost(kes*100) is distinct from charge*100 then return false; end if;
 if exists(select from public.sendoff_withdrawals where id=wid or status<>'Paid') then return false;end if;
 select coalesce(sum(fee),0)-(select coalesce(sum(amount_minor+cost),0) from public.sendoff_withdrawals) into available from public.sendoff_activity where kind='Collection' and state='Confirmed';
 if available<(kes+charge)*100 then return false;end if;
 insert into public.sendoff_withdrawals(id,amount_minor,digest,msisdn,cost) values(wid,kes*100,proof,destination,charge*100);
 return true;
end $$;
revoke execute on function public.sendoff_reserve(uuid,int,text,text) from service_role;
revoke all on function public.sendoff_control(integer,jsonb,text,text), public.sendoff_reserve_checked(uuid,int,text,text,int,int) from public,anon,authenticated;
grant execute on function public.sendoff_control(integer,jsonb,text,text), public.sendoff_reserve_checked(uuid,int,text,text,int,int) to service_role;
notify pgrst,'reload schema';
