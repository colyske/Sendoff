import assert from 'node:assert/strict'
import {included} from './journal/reserve.mjs'
const rates={pricing:{input:'0.0000001',output:'0.0000004'}}
assert(included(rates,{tier:'free',balance:'4.90'}))
for(const credit of [null,{balance:3},{tier:'free',balance:0},{tier:'free',balance:6},{tier:'paid',balance:3},{tier:'free',is_paid:true,balance:3}])assert(!included(rates,credit))
assert(!included({pricing:{input:1,output:2}},{tier:'free',balance:5}))
import {readFileSync} from 'node:fs'
import {validate,parseNews,xml} from './journal/core.mjs'
import {render} from './journal/render.mjs'
import {review,replenish} from './journal/reserve.mjs'
import publish from './api/publish.mjs'
const queue=JSON.parse(readFileSync('journal/articles.json'))
validate(queue)
const list=queue.map(a=>({...a,published:new Date().toISOString()}))
assert.throws(()=>validate([queue[0],queue[0]]))
assert.throws(()=>review({...queue[0],title:'https://example.org'},[]))
const live=list.slice(0,4)
assert.equal(render(live,{slug:queue[4].slug}),null)
assert.match(render(live,{slug:queue[1].slug}),/wa.me/)
assert.equal((render(list,{page:2}).match(/class="story /g)||[]).length,6)
assert.equal(render(list,{page:80}),null)
assert.equal((xml(live,true).match(/<item>/g)||[]).length,4)
assert.equal((xml(live,false).match(/<loc>/g)||[]).length,5)
const news='<item><title>Funeral planning &amp; travel</title><link>https://news.google.com/rss/articles/item</link><source>Example</source><pubDate>'+new Date().toUTCString()+'</pubDate></item>'
assert.equal(parseNews(news+news).length,1)
assert.equal(parseNews(news.replace('https:', 'javascript:')).length,0)
assert.match(render(live,{},parseNews(news)),/Funeral planning &amp; travel/)
let status=200
await publish({method:'GET',headers:{}},{setHeader(){},status(n){status=n;return this},end(){}})
assert.equal(status,403)
status=200
await publish({method:'POST',body:{action:'publishToday',key:'x'.repeat(64)},headers:{}},{setHeader(){},status(n){status=n;return this},end(){}})
assert.equal(status,403)
process.env.SENDOFF_KEY='fake'
process.env.VERCEL_OIDC_TOKEN='fake'
global.fetch=async (url,opt)=>{
 if(url.endsWith('sendoff_append_guide')){
  assert.equal(JSON.parse(opt.body).draft.method,'worked-example')
  return Response.json(true)
 }
 if(url.includes('sendoff_journal'))return Response.json([{title:'Planning transport',published:'today'}])
 if(url.endsWith('models'))return Response.json({data:[{id:'nvidia/nemotron-3.5-lightning-free',pricing:{input:'1',output:'0'}}]})
 throw Error('Paid model should not be called')
}
assert.equal(await replenish(),'example: no-free-model')
delete process.env.VERCEL_OIDC_TOKEN
assert.equal(await replenish('mock-runtime-token'),'example: no-free-model')
const {workedGuide}=await import('./journal/examples.mjs')
const titles=queue.map(a=>a.title)
for(let i=0;i<3;i++){
 const item=workedGuide(titles,'2026-12-18')
 review(item,titles)
 titles.push(item.title)
}
assert.equal(workedGuide(titles,'2026-12-18'),null)
const {dailyEdition}=await import('./journal/reserve.mjs')
const generated=workedGuide([],'2026-12-18')
let calls=0
for(const scenario of ['ai','fallback','existing']){
 global.fetch=async(url,opt)=>{
  if(url.includes('sendoff_journal'))return Response.json([{title:'Cooking rice',published:scenario==='existing'?new Date().toISOString():null}])
  if(url.endsWith('models'))return Response.json({data:[{id:'google/gemini-2.5-flash-lite',...rates}]})
  if(url.endsWith('credits'))return Response.json({tier:'free',balance:4})
  if(url.endsWith('chat/completions')){
   calls++
   return Response.json({choices:[{message:{content:scenario==='ai'?JSON.stringify(generated):'bad'}}]})
  }
  assert(url.endsWith('sendoff_daily_edition'))
  const {draft}=JSON.parse(opt.body)
  if(scenario==='ai'){
   assert.equal(draft.method,'gateway')
   assert.equal(draft.model,'google/gemini-2.5-flash-lite')
  }else assert.equal(draft,null)
  return Response.json({kind:scenario})
 }
 assert.equal((await dailyEdition('fake')).kind,scenario)
}
assert.equal(calls,2)
console.log('PASS journal content, duplicate guard, pagination, embargo, share, RSS, sitemap, news filtering, cron auth and model cost guard')
