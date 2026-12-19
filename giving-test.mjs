import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import handler from './api/page.mjs'
import {buildWays,categorize,preferences,dayKey} from './giving.mjs'
import {descriptions} from './public/activities.mjs'
import {art} from './public/vignettes.mjs'
import {gallery,spotlight} from './public/rituals.mjs'
delete process.env.SENDOFF_KEY
global.fetch=async()=>{throw Error('No provider or network in demo tests')}
async function call(action,data={},expected=200){
 let status=200,result
 await handler({method:'POST',body:{action,slug:'jasper',...data},headers:{'content-type':'application/json'},query:{}},{setHeader(){},status(n){status=n;return this},json(x){result=x}})
 assert.equal(status,expected,JSON.stringify(result?.error))
 return result
}
const before=await call('read')
for(const gifts of [0,1,2,5,6,19,123,1000]){
 const c={...before.ways.cards.find(x=>x.id==='candle'),gifts}
 const svg=art(c)
 const distant=svg.match(/class="distantLights"[^>]* d="([^"]*)"/)?.[1]||''
 assert.equal((svg.match(/class="flicker"/g)||[]).length+(distant.match(/M/g)||[]).length,gifts)
 assert(gallery({...before,ways:{cards:[c]}},'/',true).includes(gifts===1?'1 candle lit':gifts+' candles lit'))
}
const sum=q=>q.goals.reduce((n,g)=>n+g.raised,0)
assert.equal(before.live,false)
assert.deepEqual(before.ways.cards.map(c=>c.id).sort(),Object.keys(descriptions).sort())
assert(gallery(before,'https://jasper.sendoff.site',true).includes('Garden of remembrance'))
assert(spotlight(before,'/',true).includes('Today’s challenge'))
let add=0
for(const card of before.ways.cards){
 const opt=card.choices[0]
 if(!opt)continue
 const gift={way:card.id,choice:0,goal:opt[3]||card.goal,amount:opt[1],day:before.ways.date,request:randomUUID()}
 if(card.id==='candle'){
  await call('demoGift',{...gift,amount:1},409)
  await call('demoGift',{...gift,day:'2020-01-01'},409)
  await call('demoGift',{...gift,goal:'hospital'},409)
  await call('demoGift',{...gift,slug:'another'},403)
  await call('give',{...gift,pay:true},403)
 }
 await call('demoGift',gift)
 await call('demoGift',gift)
 add+=gift.amount
}
const bid={request:randomUUID(),goal:'fund',song:before.songs[0].title,artist:before.songs[0].artist,amount:123,day:before.ways.date}
await call('demoGift',bid)
const after=await call('read')
assert.equal(after.songTotal,before.songTotal+123)
assert.equal(sum(after),sum(before)+add+123)
const p={goals:[{id:'fund',target:100000}],hidden:[],ledger:[],givingOptions:preferences({match:true,notes:'Secret until funded',circles:'One, Two'})}
assert(!JSON.stringify(buildWays(p)).includes('Secret until funded'))
const t=Date.parse('2026-12-19T20:59:59Z')
assert.notEqual(dayKey(t),dayKey(t+1000))
assert.notEqual(buildWays(p,t).focus,buildWays(p,t+1000).focus)
p.givingOptions.focus='tree';p.givingOptions.focusDay=dayKey(t)
assert.equal(buildWays(p,t).focus,'tree')
const r={goal:'fund',amount:500,confirmed:new Date().toISOString()}
assert.throws(()=>categorize(p,{way:'match',choice:0},r))
categorize(p,{way:'match',choice:1},r)
p.ledger.push(r)
const match=()=>buildWays(p).cards.find(x=>x.id==='match')
assert.equal(match().remaining,0)
Object.assign(r,{event:'test',status:'Confirmed'})
assert.equal(match().remaining,500)
assert.throws(()=>categorize(p,{way:'match',choice:0},{goal:'fund',amount:501}))
console.log('PASS all giving activities, shared demo replay, server prices, day change, funded matching, hidden milestones and payment isolation')
