create function public.sendoff_daily_edition(draft jsonb)
returns jsonb language plpgsql security definer set search_path='' set timezone='Africa/Nairobi' as $$
declare
 edition public.sendoff_journal%rowtype;
 stamp timestamptz;
 kind text := 'fallback';
begin
 perform pg_advisory_xact_lock(133040215);
 stamp := clock_timestamp();
 if stamp::time < time '06:00' then return jsonb_build_object('kind','early'); end if;
 select * into edition from public.sendoff_journal where published >= stamp::date order by published desc limit 1;
 if found then return jsonb_build_object('kind','existing','slug',edition.slug); end if;
 if draft->>'method'='gateway' and length(draft->>'model')>0 then
   insert into public.sendoff_journal(slug,position,article,due,published)
   select draft->>'slug',coalesce(max(position),-1)+1,draft||jsonb_build_object('generatedOn',stamp::date),stamp,stamp
   from public.sendoff_journal on conflict do nothing returning * into edition;
   if found then kind := 'ai'; end if;
 end if;
 if edition.slug is null then
   update public.sendoff_journal set published=stamp
   where slug=(select slug from public.sendoff_journal where published is null and due<=stamp order by due limit 1)
   and published is null returning * into edition;
   if not found then raise exception 'No edition available'; end if;
 end if;
 return jsonb_build_object('kind',kind,'slug',edition.slug,'model',edition.article->>'model','published',edition.published);
end $$;
revoke all on function public.sendoff_daily_edition(jsonb) from public,anon,authenticated;
grant execute on function public.sendoff_daily_edition(jsonb) to service_role;
