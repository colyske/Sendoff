create function public.sendoff_release_generated() returns text
language plpgsql security definer set search_path='' set timezone='Africa/Nairobi' as $$
declare released text;
begin
 perform pg_advisory_xact_lock(133040215);
 update public.sendoff_journal set due=now(),published=now()
 where article->>'generatedOn'=current_date::text and published is null
 returning slug into released;
 return released;
end $$;
revoke all on function public.sendoff_release_generated() from public,anon,authenticated;
grant execute on function public.sendoff_release_generated() to service_role;
