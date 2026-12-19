import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {randomUUID} from 'node:crypto'
import {accountReference,maskedNameMatches,validNumberConfirmation} from './daraja.mjs'
assert.equal(accountReference('jasper'),'jasper')
assert.equal(accountReference('jasperotienoouma'),'jasperotieno')
assert.equal(accountReference('jasper-kisumu'),'jasperkisumu')
const owner=randomUUID()
process.env.SENDOFF_OWNER_DIGEST=createHash('sha256').update(owner).digest('hex')
process.env.SENDOFF_KEY='fixture'
const {default:handler,journey}=await import('./api/page.mjs')
const boundary=Date.parse('2026-12-17T18:00:00+03:00')
for(const now of [boundary,boundary+1,Date.parse('2026-12-31T23:00:00Z'),Date.parse('2028-02-29T04:00:00Z')]){
 const q={}
 journey(q,now)
 const first=Date.parse(q.events[0].when+'+03:00')
 assert(first-now>=4*86400000&&first-now<11*86400000)
 assert.equal(new Date(first).getUTCDay(),1)
 assert.equal(new Date(q.burialAt+'Z').getUTCDay(),5)
 assert(q.events.every((e,i)=>new Date(e.when+'Z').getUTCDay()===i+1))
 assert(q.programme.includes(q.service.split(' · ')[0]))
 if(now===boundary)assert.equal(q.burialAt,'2026-12-25T14:00')
 if(now===boundary+1)assert.equal(q.burialAt,'2027-01-01T14:00')
}
Object.assign(process.env,{VERCEL_ENV:'production',DARAJA_CONSUMER_KEY:'fake',DARAJA_CONSUMER_SECRET:'fake',DARAJA_B2C_SECURITY_CREDENTIAL:'A'.repeat(344),DARAJA_SHORTCODE:'123456',DARAJA_PASSKEY:'example',DARAJA_B2C_INITIATOR_NAME:'dummy'})
const phone='+254700000001',name='Mock Person',slug='testmemorial',password=randomUUID()
for(const n of [name,'Mock Test','Mock Test Person'])assert(maskedNameMatches(n,'Mock Test Person'))
assert(!maskedNameMatches('Mock Wrong','Mock Test Person'))
assert(!validNumberConfirmation(phone,phone,phone))
let row,lookup='offline',stk,b2c,pushes=0,sends=0,paid=false
global.fetch=async(url,options)=>{
 const u=new URL(url),body=options.body&&JSON.parse(options.body)
 if(url.includes('sendoff_wallet'))return Response.json([{version:1,bands:[[100,0],[250000,8]]}])
 if(u.host.endsWith('supabase.co')){
 if(url.includes('/sendoff_rewards?'))return Response.json([])
 if(url.includes('/sendoff_referrers?'))return Response.json([{msisdn:u.searchParams.get('code')==='eq.SELF'?'254700000001':'254700000002'}])
 if(u.searchParams.get('select')==='slug')return Response.json([{slug}])
 if(u.searchParams.get('slug')==='eq.owner')return Response.json([])
 if(options.method==='GET')return Response.json(row?[row]:[])
 if(row&&body.revision!==row.revision+1)return Response.json([])
 row=body;return Response.json([row])
 }
 assert.equal(u.host,'api.safaricom.co.ke')
 if(url.includes('oauth'))return Response.json({access_token:'fixture'})
 if(url.includes('hakikisha'))return lookup==='offline'?Response.json({},{status:503}):Response.json({responseCode:'0',fullName:lookup==='wrongPhone'?name:lookup,msisdn:lookup==='wrongPhone'?'254700000002':phone})
 if(url.includes('stkpushquery'))return Response.json({MerchantRequestID:'merchant',CheckoutRequestID:body.CheckoutRequestID,ResponseCode:'0',ResultCode:paid==='timeout'?1037:paid?0:4999})
 if(url.includes('stkpush/')){pushes++;stk=body;return Response.json({ResponseCode:'0',MerchantRequestID:'merchant',CheckoutRequestID:pushes===1?'checkout':'checkout'+pushes})}
 if(url.includes('paymentrequest')){sends++;b2c=body;return Response.json({ResponseCode:'0',ConversationID:'C1',OriginatorConversationID:'O1'})}
 throw Error('Unexpected request')
}
let cookie
async function call(action,data={},expected=200,url='https://localhost/',manager=false){
 let status=200,out
 await handler({body:{slug,action,...data},method:'POST',headers:{host:'localhost:4191','content-type':'application/json',cookie:manager?cookie:''},query:Object.fromEntries(new URL(url).searchParams)},{setHeader(k,v){if(k==='Set-Cookie')cookie=v.split(';')[0]},status(n){status=n;return this},json(o){out=o}})
 assert.equal(status,expected,action+' '+(out?.error||status))
 return out
}
const setup={name:'Test Memorial',treasurerName:name,password,phone,approve:true}
assert((await call('create',setup)).fallback)
const fallback={...setup,riskAccepted:true,phoneFirst:phone,phoneSecond:'0700000001'}
await call('create',{...fallback,phoneSecond:'0700000002'},400)
lookup=name
await call('create',{...fallback,phoneSecond:'0700000002'},400)
lookup='wrongPhone'
await call('create',fallback,409)
lookup='Another Person'
await call('create',fallback,409)
lookup='offline'
await call('create',{...fallback,referral:'SELF'})
assert.equal(row.payload.referral,undefined)
row=undefined
await call('create',{...fallback,referral:'A7B2',reward:9000,target:100000})
assert.equal(row.payload.referral.code,'A7B2')
assert.equal(row.payload.referral.reward,200)
assert.equal(row.payload.referral.target,20000)
assert.equal((await call('manage',{},200,undefined,true)).referral,undefined)
assert.equal(row.payload.milestone,5000)
assert.equal(row.payload.verification,'self_confirmed')
assert.equal(row.payload.automatic.recipient,row.payload.recipient)
lookup=name
await call('treasurer',setup,200,undefined,true)
assert.equal(row.payload.automatic.verification,'provider')
await call('publish',{},200,undefined,true)
assert.equal((await call('read')).referral,undefined)
await call('tribute',{letter:true,private:true,author:'Test',text:'family only'})
const secret=row.payload.tributes.at(-1)
assert(secret.private)
assert(!JSON.stringify(await call('read')).includes('family only'))
await call('moderate',{id:secret.id,state:'Approved'},403,undefined,true)
await call('ways',{age:78,circles:'Family,Friends',focus:'candle'},200,undefined,true)
assert.equal((await call('read')).ways.focus,'candle')
const goal=row.payload.goals[0].id
const wall=ms=>new Date(ms+3*3600000).toISOString().slice(0,16)
const start=Date.parse(row.payload.firstPublished)
const last=wall(start+90*86400000)
row.payload.burialAt=wall(start-86400000)
assert.equal((await call('read')).deadline,wall(start-2*86400000))
assert.equal((await call('read')).closed,true)
await call('give',{goal,amount:50,donor:'Guest',pay:false},409)
await call('deadline',{deadline:last},403)
await call('deadline',{deadline:wall(start+90*86400000+60000)},400,undefined,true)
await call('deadline',{deadline:last},200,undefined,true)
assert.equal((await call('read')).deadline,last)
assert.equal((await call('read')).closed,false)
assert.equal((await call('manage',{},200,undefined,true)).pledgeLimit,last)
assert.equal(row.payload.goals.length,1)
const medical={medical:true,title:'Medical bills',description:'Hospital costs',target:30000}
await call('goal',medical,403)
await call('goal',medical,200,undefined,true)
await call('goal',medical,409,undefined,true)
const target=(await call('read')).goals.find(g=>g.medical)
assert.equal(target.target,30000)
await call('give',{goal:target.id,amount:500,donor:'Supporter',pay:false})
const afterPledge=(await call('read')).goals
assert.equal(afterPledge[0].pledged,0)
assert.equal(afterPledge[1].pledged,500)
assert.equal(afterPledge[1].raised,0)
await call('approveAccount',{},403)
row.payload.ledger=Array.from({length:5000},(_,i)=>({id:randomUUID(),goal,status:'Pledged',amount:10,publicName:'Guest '+i}))
await call('give',{goal,amount:100,donor:'Test',pay:false})
const guest=await call('read')
assert.equal(guest.bps,undefined)
assert.ok(guest.quote)
const bid={goal,amount:100,donor:'Test',pay:true,song:'A song',artist:'Band',dedication:'With love',request:randomUUID(),phone,quote:guest.quote}
const legacy=await call('give',{...bid,quote:undefined},409)
assert.match(legacy.error,/No prompt was sent/)
const stale=await call('give',{...bid,quote:'expired'},409)
assert.equal(stale.reviewQuote,guest.quote)
assert.equal(pushes,0)
await call('give',{...bid,pay:false},400)
await call('give',bid)
assert.equal(pushes,1)
assert.equal(stk.AccountReference,slug)
assert.equal((await call('read')).songs.length,0)
paid=true
const cb={Body:{stkCallback:{CheckoutRequestID:'checkout',ResultCode:0}}}
for(let i=0;i<2;i++)await call('',cb,200,stk.CallBackURL)
const page=await call('read')
assert.equal(page.songTotal,100)
assert.equal(page.songs[0].bids,1)
assert.equal(page.goals[0].raised,100)
assert.equal(page.goals[0].pledged,50100)
assert.equal(page.contributionCount,5002)
assert.equal(page.contributions.length,12)
assert.equal((await call('read',{offset:4992})).contributions.length,10)
await call('ledger',{},403)
const report=await call('ledger',{filter:'Confirmed'},200,undefined,true)
assert.equal(report.ledger.length,1)
const ids=new Set()
for(let offset=0;offset<5002;offset+=250){
 const part=await call('ledger',{export:true,offset},200,undefined,true)
 assert(part.ledger.length<=250)
 for(const r of part.ledger)ids.add(r.id)
}
assert.equal(ids.size,5002)
console.log('PASS 5,002 entries on one page, confirmed song bid, callback replay, pagination and complete export')
const {lifetime}=await import('./api/page.mjs')
const life=lifetime(row.payload)
assert.equal(Date.parse(life.end)-Date.parse(row.payload.firstPublished),90*86400000)
assert(!lifetime(row.payload,Date.parse(life.end)-1).private)
assert(lifetime(row.payload,Date.parse(life.end)).private)
row.payload.firstPublished=new Date(Date.now()-90*86400000).toISOString()
await call('read',{},404)
await call('preserve',{phone:'0700000009',years:1,amount:500,end:lifetime(row.payload).end,request:randomUUID()},409,undefined,true)
await call('publish',{},409,undefined,true)
row.payload.firstPublished=new Date(Date.now()-89*86400000).toISOString()
const renewal={phone:'0700000009',years:1,amount:500,end:lifetime(row.payload).end,request:randomUUID()}
await call('preserve',renewal,403)
await call('preserve',{...renewal,amount:1},409,undefined,true)
const prior=sends
await call('preserve',renewal,200,undefined,true)
assert.equal(stk.AccountReference,slug)
await call('preserve',renewal,409,undefined,true)
const event={Body:{stkCallback:{CheckoutRequestID:'checkout'+pushes,ResultCode:0}}}
await call('',event,200,stk.CallBackURL)
const until=row.payload.preserveUntil
assert.equal((await call('read')).deadline,wall(Date.parse(row.payload.firstPublished)+90*86400000))
assert(lifetime(row.payload,Date.parse(until)).private)
assert(Date.parse(until)>Date.now()+364*86400000)
await call('',event,200,stk.CallBackURL)
assert.equal(row.payload.preserveUntil,until)
assert.equal(row.payload.renewals.length,1)
assert.equal(sends,prior)
assert.equal((await call('read')).goals[0].raised,100)
assert.equal(row.payload.ledger.length,5002)
console.log('PASS private expiry, simulated extension, duplicate callback, no family credit or payout')

// The scheduler and Daraja are both mocked. No external transfers.
const {payoutPlan,finalPayout}=await import('./api/page.mjs')
const expired={firstPublished:'2020-01-01',ledger:[{status:'Pledged',amount:5000}]}
assert.equal(finalPayout(expired),false)
expired.ledger.push({status:'Confirmed',amount:1,event:'verified'})
assert.equal(finalPayout(expired),false)
expired.ledger[1].amount=10
assert.equal(finalPayout(expired),true)
assert.equal(finalPayout({...expired,renewals:[{payment:'Pending'}]}),false)
const {standard}=await import('./public/tariff.mjs')
for(const [minor,amount,topUpMinor] of [[0,0,0],[1,0,0],[38,0,0],[900,0,0],[901,10,99],[9800,98,0],[10001,100,0],[10501,101,99],[500000,4991,0],[25001301,250000,0]]){
 assert.deepEqual(payoutPlan(minor,standard,true),{amount,topUpMinor})
}
assert.equal(payoutPlan(38,standard,false).amount,0)
process.env.CRON_SECRET=randomUUID()
const mock=global.fetch
global.fetch=(url,opt)=>String(url).includes('/rpc/sendoff_retire')?Response.json(0):mock(url,opt)
async function daily(){
 let status=200
 await handler({method:'GET',headers:{authorization:'Bearer '+process.env.CRON_SECRET}},{setHeader(){},status(n){status=n;return this},json(){}})
 assert.equal(status,200)
}
await daily()
assert.equal(sends,0)
row.payload.preserveUntil=new Date(Date.now()-1000).toISOString()
const donation=row.payload.ledger.find(r=>r.status==='Confirmed')
Object.assign(donation,{amount:1,feeMinor:2,netMinor:98})
await daily()
assert.equal(sends,0)
Object.assign(donation,{amount:10,feeMinor:20,netMinor:980})
await daily()
assert.equal(sends,1)
assert.equal(b2c.Amount,10)
assert.equal(row.payload.transfers[0].topUpMinor,20)
await daily()
assert.equal(sends,1)
const receipt={Result:{ResultCode:0,ConversationID:'C1',OriginatorConversationID:'O1',TransactionID:'EXAMPLE123',ResultParameters:{ResultParameter:[{Key:'TransactionAmount',Value:10}]}}}
for(let repeat=0;repeat<2;repeat++)await call('',receipt,200,b2c.ResultURL)
await daily()
assert.equal(sends,1)
assert.equal((await call('ledger',{},200,undefined,true)).balance,0)
assert.equal(row.payload.transfers[0].status,'Paid')
console.log('PASS expired below-milestone payout, rounding, fee bands, callback replay and zero remaining balance')
row.payload.preserveUntil=new Date(Date.now()+86400000).toISOString()
const medicalPayment={goal:target.id,amount:100,donor:'Test',pay:true,phone:'0700000007',request:randomUUID()}
const before=pushes
const review=await call('give',{...medicalPayment,quote:''},409)
assert.equal(pushes,before)
const accepted=await call('give',{...medicalPayment,quote:review.reviewQuote})
assert.equal(accepted.payment,'Pending')
assert.equal(pushes,before+1)
assert.equal(stk.Amount,100)
assert.equal(row.payload.ledger.at(-1).goal,target.id)
console.log('PASS medical checkout with stale form, explicit resubmission and exactly one simulated prompt')
paid='timeout'
const lookupRequest={ref:accepted.reference,request:medicalPayment.request}
await call('providerCheck',{started:row.payload.ledger.at(-1).started},403)
for(let i=0;i<2;i++)assert.deepEqual(await call('checkPayment',lookupRequest),{payment:'Failed',resultCode:'1037'})
assert.equal(pushes,before+1)
assert.equal(sends,1)
console.log('PASS 1037 timeout reported on first and repeated check, no additional prompt or payout')
