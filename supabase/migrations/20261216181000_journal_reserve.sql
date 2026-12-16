-- Only the server can append. One writer at a time, at most one extra
-- article per Nairobi day, with 30 days as the target reserve.
create function public.sendoff_append_guide(draft jsonb) returns boolean
language plpgsql security definer set search_path='' set timezone='Africa/Nairobi' as $$
declare next_i int; next_time timestamptz;
begin
 perform pg_advisory_xact_lock(133040215);
 if (select count(*) from public.sendoff_journal where published is null)>=30 or
 exists(select from public.sendoff_journal where article->>'generatedOn'=current_date::text)
 then return false; end if;
 select coalesce(max(position),-1)+1,greatest(max(due)::date+1,current_date+1)+time '06:00'
 into next_i,next_time from public.sendoff_journal;
 insert into public.sendoff_journal(slug,position,article,due)
 values(draft->>'slug',next_i,draft||jsonb_build_object('generatedOn',current_date),next_time)
 on conflict do nothing;
 return found;
end $$;
revoke all on function public.sendoff_append_guide(jsonb) from public,anon,authenticated;
grant execute on function public.sendoff_append_guide(jsonb) to service_role;
