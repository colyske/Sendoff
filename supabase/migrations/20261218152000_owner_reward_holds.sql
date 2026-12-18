-- Keep all debits in the balance calculation, but serialize Owner requests only
-- against other Owner requests. A referral keeps its original, immutable payee.
alter table public.sendoff_withdrawals add column provider_code text,
 add column review_reason text, add column responded_at timestamptz,
 add column reward_id uuid unique references public.sendoff_rewards(id);
update public.sendoff_withdrawals w set reward_id=r.id from public.sendoff_rewards r where w.id=r.withdrawal;
create unique index sendoff_owner_hold on public.sendoff_withdrawals((true)) where status<>'Paid' and reward_id is null;
drop index public.withdrawal_hold;

do $migration$
declare
 fn regprocedure;
 prior text;
 revised text;
 guard text := $g$status<>'Paid' and reward_id is null$g$;
begin
 foreach fn in array array[
   'public.sendoff_control(integer,jsonb,text,text)'::regprocedure,
   'public.sendoff_reserve_checked(uuid,integer,text,text,integer,integer)'::regprocedure,
   'public.sendoff_dashboard(text,integer,text)'::regprocedure,
   'public.sendoff_claim_reward(uuid,uuid,text)'::regprocedure
 ] loop
   prior:=pg_get_functiondef(fn);
   if fn='public.sendoff_dashboard(text,integer,text)'::regprocedure then
     revised:=replace(prior,$a$'blocked',count(*) filter(where status<>'Paid')>0$a$,
      $a$'blocked',count(*) filter(where $a$||guard||$a$)>0$a$);
     revised:=replace(revised,'w.cost,w.receipt,w.completed,w.id',
      'w.cost,w.receipt,w.completed,w.id,w.provider_code,w.review_reason,w.responded_at,w.conversation_id');
   elsif fn='public.sendoff_claim_reward(uuid,uuid,text)'::regprocedure then
     revised:=replace(prior,'if not found then return null; end if;','if not found or r.reward<10 then return null; end if;');
     revised:=replace(revised,'(id,amount_minor,msisdn,digest,cost) values(wid,r.reward*100,dest,proof,charge)',
       '(id,amount_minor,msisdn,digest,cost,reward_id) values(wid,r.reward*100,dest,proof,charge,r.id)');
     if strpos(revised,'charge,r.id)')=0 then raise exception 'Unexpected reward insert'; end if;
   else
     revised:=replace(prior,$a$status<>'Paid') then return false;$a$,'('||guard||')) then return false;');
   end if;
   if revised=prior then raise exception 'Unexpected function definition: %',fn; end if;
   execute revised;
 end loop;
end $migration$;
grant update(provider_code,review_reason,responded_at) on public.sendoff_withdrawals to service_role;
