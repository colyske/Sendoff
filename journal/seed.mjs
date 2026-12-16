// Print initial SQL for a new installation. Run once after the journal migration.
import {readFileSync} from 'node:fs'
import {validate} from './core.mjs'
const rows=JSON.parse(readFileSync(new URL('articles.json',import.meta.url)))
validate(rows)
console.log(`insert into public.sendoff_journal(slug,position,article,due)
select a->>'slug',i-1,a,case when i<=4 then now() else
 ((now() at time zone 'Africa/Nairobi')::date+(i-4)::int+time '06:00') at time zone 'Africa/Nairobi' end
from jsonb_array_elements('${JSON.stringify(rows).replaceAll("'","''")}'::jsonb) with ordinality j(a,i)
on conflict(slug) do nothing;
select public.sendoff_publish();`)
