-- Run against a test database with migrations applied. No external provider calls.
begin;
do $test$
declare link text; rid uuid:=gen_random_uuid(); wid uuid:=gen_random_uuid(); cid uuid:=gen_random_uuid(); p jsonb; slugname text:='referraltest'||substr(md5(rid::text),1,8); claim jsonb;
begin
 link:=public.sendoff_register_referrer('254700000001','test');
 assert link=public.sendoff_register_referrer('254700000001','test');
 p:=jsonb_build_object('production',true,'published',true,'firstPublished',now(),'contact',jsonb_build_object('number','+254700000002'),'referral',jsonb_build_object('id',rid,'code',link,'target',20000,'reward',200),'ledger','[]'::jsonb);
 insert into public.memorials(slug,revision,payload) values(slugname,1,p);
 p:=p||jsonb_build_object('ledger',jsonb_build_array(jsonb_build_object('id',cid,'at',now(),'amount',20000,'status','Pledged')));
 update public.memorials set payload=p,revision=2 where slug=slugname;
 assert not exists(select from public.sendoff_rewards where id=rid);
 p:=jsonb_set(p,'{ledger,0}',(p#>'{ledger,0}')||jsonb_build_object('status','Confirmed','event','stk-query:'||cid,'checkout',cid,'feeMinor',40000,'netMinor',1960000));
 update public.memorials set payload=p,revision=3 where slug=slugname;
 assert exists(select from public.sendoff_rewards where id=rid);
 claim:=public.sendoff_claim_reward(rid,wid,repeat('a',64));
 assert claim is not null and claim->>'msisdn'='254700000001' and claim->>'amount_minor'='20000';
 assert public.sendoff_claim_reward(rid,gen_random_uuid(),repeat('a',64)) is null;
 assert public.sendoff_dashboard('Referrals',0,'All')#>>'{records,0,status}'='Sending';
 update public.sendoff_withdrawals set status='Paid' where id=wid;
 assert (public.sendoff_dashboard('Withdrawals',0,'All')#>>'{metrics,rewardPaid}')::bigint>=20000;
end $test$;
rollback;
