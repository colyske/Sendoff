import {journalDb} from '../journal/core.mjs'
import {replenish} from '../journal/reserve.mjs'
export const config={maxDuration:60}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store')
 const secret=process.env.CRON_SECRET
 if(req.method!=='GET'||!secret||req.headers.authorization!=='Bearer '+secret)return res.status(403).end()
 try{
  const released=await journalDb(true)
  const reserve=await replenish().catch(()=>{console.warn('Journal refill unavailable');return 'skipped'})
  return res.json({released,reserve})
 }
 catch{res.status(503).end('Publication failed')}
}
