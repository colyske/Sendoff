-- Isolated fixture, no external dispatch. Run without an open Owner withdrawal.
begin;
do $test$
declare
 w public.sendoff_wallet%rowtype; wid uuid:=gen_random_uuid(); ref uuid:=gen_random_uuid(); fixture_reward_id uuid:=gen_random_uuid();
 phone text:='254700000008'; link text; phase text; report jsonb; available bigint;
begin
 select * into w from public.sendoff_wallet where singleton;
 link:=public.sendoff_register_referrer(phone,'test-withdrawals');
 insert into public.sendoff_activity(id,slug,kind,state,occurred,minor,fee,reference)
 values(gen_random_uuid(),'walletfixture','Collection','Confirmed',now(),10000000,200000,gen_random_uuid()::text);
 insert into public.sendoff_rewards(id,code,slug,target,reward) values(fixture_reward_id,link,'walletfixture',20000,1);
 assert public.sendoff_claim_reward(fixture_reward_id,ref,repeat('a',64)) is null;
 update public.sendoff_rewards set reward=200 where id=fixture_reward_id;
 assert public.sendoff_claim_reward(fixture_reward_id,ref,repeat('a',64)) is not null;
 foreach phase in array array['Sending','Pending','Review'] loop
  update public.sendoff_withdrawals set status=phase where id=ref;
  report:=public.sendoff_dashboard('Withdrawals',0,'All')->'metrics';
  assert (report->>'blocked')::boolean=false;
  assert (report->>'reserved')::bigint>=20000;
 end loop;
 assert public.sendoff_reserve_checked(wid,10,repeat('b',64),w.msisdn,w.version,0);
 assert (public.sendoff_dashboard('Withdrawals',0,'All')#>>'{metrics,blocked}')::boolean;
 assert not public.sendoff_reserve_checked(gen_random_uuid(),10,repeat('c',64),w.msisdn,w.version,0);
 assert not public.sendoff_reserve_checked(wid,10,repeat('d',64),w.msisdn,w.version,0);
end $test$;
rollback;
