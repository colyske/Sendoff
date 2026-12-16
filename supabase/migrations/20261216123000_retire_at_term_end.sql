create or replace function public.sendoff_retire() returns integer language plpgsql security definer
 set search_path='' set timezone='UTC' as $$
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
 or exists(select from jsonb_array_elements(p->'transfers') t where t->>'status' is distinct from 'Paid')
 or exists(select from jsonb_array_elements(p->'ledger') r where r->>'status'='Confirmed' and (r->>'netMinor' is null or r->>'event' is null))
 or exists(select from (
 select r->>'recipient' as recipient,(r->>'netMinor')::bigint net from jsonb_array_elements(p->'ledger') r where r->>'status'='Confirmed'
 union all select t->>'recipient',-(t->>'amount_minor')::bigint-coalesce((t->>'costMinor')::bigint,0) from jsonb_array_elements(p->'transfers') t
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
end $$;
revoke all on function public.sendoff_retire() from public,anon,authenticated;
grant execute on function public.sendoff_retire() to service_role;
