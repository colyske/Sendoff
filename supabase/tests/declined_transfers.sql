-- Run in a fixture database without an unsettled Owner withdrawal.
begin;
do $test$
declare w public.sendoff_wallet%rowtype; test_id uuid:=gen_random_uuid(); charge int; before_hold bigint; pending_hold bigint; after_hold bigint;
begin
 select * into w from public.sendoff_wallet where singleton;
 charge:=public.sendoff_b2c_cost(20000)/100;
 insert into public.sendoff_activity(id,slug,kind,state,occurred,minor,fee,reference)
 values(gen_random_uuid(),'declinefixture','Collection','Confirmed',now(),5000000,100000,gen_random_uuid()::text);
 before_hold:=(public.sendoff_dashboard('Withdrawals',0,'All')#>>'{metrics,reserved}')::bigint;
 assert not public.sendoff_reserve_checked(test_id,4,repeat('a',64),w.msisdn,w.version,0);
 assert public.sendoff_reserve_checked(test_id,200,repeat('a',64),w.msisdn,w.version,charge);
 update public.sendoff_withdrawals set status='Review' where id=test_id;
 pending_hold:=(public.sendoff_dashboard('Withdrawals',0,'All')#>>'{metrics,reserved}')::bigint;
 assert pending_hold=before_hold+20000+100*charge;
 update public.sendoff_withdrawals set status='Declined',provider_code='2' where id=test_id;
 after_hold:=(public.sendoff_dashboard('Withdrawals',0,'All')#>>'{metrics,reserved}')::bigint;
 assert after_hold=before_hold;
 assert not public.sendoff_reserve_checked(test_id,200,repeat('a',64),w.msisdn,w.version,charge);
 assert public.sendoff_reserve_checked(gen_random_uuid(),200,repeat('b',64),w.msisdn,w.version,charge);
end $test$;
rollback;
