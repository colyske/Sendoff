import {dailyEdition,publishAI} from '../journal/reserve.mjs'
import {createHash} from 'node:crypto'
export const config={maxDuration:280}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store')
 const secret=process.env.CRON_SECRET
 const manual=req.method==='POST'&&req.body?.action==='publishToday'&&typeof req.body?.key==='string'&&req.body.key.length>=32&&createHash('sha256').update(req.body.key).digest('hex')===process.env.SENDOFF_OWNER_DIGEST?.trim()
 if(!manual&&(req.method!=='GET'||!secret||req.headers.authorization!=='Bearer '+secret))return res.status(403).end()
 try{
  if(manual&&req.body.aiOnly===true){
   try{return res.json(await publishAI(req.headers['x-vercel-oidc-token']))}
   catch(e){return res.status(503).json({reason:/^(Format|Similar topic|Review required|Journal unavailable|Missing JSON|No content|Review [a-z-]+)$/.test(e.message)?e.message:e.name})}
  }
  const edition=await dailyEdition(req.headers['x-vercel-oidc-token'])
  const trigger=manual?'manual':req.headers['user-agent']==='vercel-cron/1.0'?'cron':'other'
  console.log('sendoff-edition',JSON.stringify({trigger,...edition}))
  return res.json(edition)
 }
 catch{res.status(503).end('Publication failed')}
}
