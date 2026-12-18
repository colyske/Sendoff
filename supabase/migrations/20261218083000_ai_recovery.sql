-- An authenticated owner can recover from a fallback once per Nairobi day.
create function public.sendoff_publish_ai(draft jsonb) returns text
language plpgsql security definer set search_path='' set timezone='Africa/Nairobi' as $$
declare released text;
begin
 perform pg_advisory_xact_lock(133040215);
 if draft->>'method' is distinct from 'gateway' or exists(
 select from public.sendoff_journal where article->>'generatedOn'=current_date::text
 and (article->>'method' is distinct from 'worked-example' or published is null))
 then return null; end if;
 insert into public.sendoff_journal(slug,position,article,due,published)
 select draft->>'slug',coalesce(max(position),-1)+1,draft||jsonb_build_object('generatedOn',current_date),now(),now()
 from public.sendoff_journal
 on conflict do nothing returning slug into released;
 return released;
end $$;
revoke all on function public.sendoff_publish_ai(jsonb) from public,anon,authenticated;
grant execute on function public.sendoff_publish_ai(jsonb) to service_role;
