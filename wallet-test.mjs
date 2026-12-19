import assert from 'node:assert/strict'
import {maxTransfer,b2cFee} from './public/tariff.mjs'
assert.equal(maxTransfer(400,1),4)
assert.equal(maxTransfer(400),0)
assert.equal(maxTransfer(9800),98)
assert.equal(maxTransfer(500000)-5*maxTransfer(100000),16)
for(const [end,cost] of [[100,0],[1500,5],[5000,9],[20000,11],[250000,13]]){
 assert.equal(b2cFee(end),cost)
 assert.equal(maxTransfer((end+cost)*100),end)
 assert.equal(maxTransfer((end+cost)*100-1),end-1)
 if(end<250000)assert.ok(b2cFee(end+1)>cost)
}
assert.throws(()=>b2cFee(250001))
console.log('Withdrawal, batching and tariff boundaries passed')

import {randomUUID,createHash} from 'node:crypto'
const owner=randomUUID(),admin=randomUUID(),digest=x=>createHash('sha256').update(x).digest('hex')
Object.assign(process.env,{SENDOFF_KEY:'fixture',SENDOFF_OWNER_DIGEST:digest(owner),VERCEL_ENV:'production',DARAJA_CONSUMER_KEY:'fake',DARAJA_CONSUMER_SECRET:'fake',DARAJA_B2C_SECURITY_CREDENTIAL:'A'.repeat(344),DARAJA_SHORTCODE:'123456',DARAJA_PASSKEY:'example',DARAJA_B2C_INITIATOR_NAME:'dummy'})
let entry,callback,sends=0,settlements=0
let claimed=false
import {TOTP,Secret} from 'otpauth'
import {security} from './owner-security.mjs'
process.env.SENDOFF_AUTH_SECRET=digest(randomUUID())
let clock=Date.now(),state={sealed:'',revision:0},cookie=''
Date.now=()=>clock
const authHeaders={host:'www.sendoff.site',origin:'https://www.sendoff.site'}
const store=async(path,body)=>{if(body)state=body;return [state]}
const auth=body=>security({body,headers:authHeaders},{setHeader(k,v){cookie=v.split(';')[0]}},store,true,'ownerAuth')
const {secret,email}=await auth({operation:'begin'})
const fresh=()=>new TOTP({secret:Secret.fromBase32(secret)}).generate({timestamp:clock+=30000})
await auth({operation:'enroll',password:owner,authCode:fresh()})
await auth({operation:'login',email,password:owner,authCode:fresh()})
global.fetch=async(url,options)=>{
 if(url.includes('sendoff_owner_security'))return Response.json(await store(url,options.body&&JSON.parse(options.body)))
 const body=options.body&&JSON.parse(options.body)
 if(url.includes('sendoff_register_referrer'))return Response.json(body.phone==='254700000123'?'A7B2':null)
 if(url.includes('sendoff_rewards?'))return Response.json([{id:'fixture'}])
 if(url.includes('sendoff_claim_reward')){
  if(claimed)return Response.json(null)
  claimed=true
  entry={digest:body.proof,amount_minor:20000,status:'Sending',msisdn:'254700000123'}
  return Response.json({amount_minor:entry.amount_minor,msisdn:entry.msisdn})
 }
 if(url.includes('slug=eq.owner'))return Response.json([{revision:1,payload:{staff:[{role:'Admin',digest:digest(admin)}]}}])
 if(url.includes('sendoff_ready_payouts'))return Response.json([])
 if(url.includes('sendoff_wallet'))return Response.json([{msisdn:'254700000001',version:1,bands:[[100,0],[250000,8]]}])
 if(url.includes('sendoff_control'))return Response.json(true)
 if(url.includes('sendoff_reserve')){
  if(entry)return Response.json(false)
  entry={digest:body.proof,amount_minor:body.kes*100,status:'Sending',msisdn:body.destination}
  return Response.json(true)
 }
 if(url.includes('sendoff_withdrawals')){
  if(options.method==='PATCH'){
   if(body.status==='Paid')settlements++
   Object.assign(entry,body)
  }
  return Response.json([entry])
 }
 if(url.includes('oauth'))return Response.json({access_token:'fixture'})
 if(url.includes('paymentrequest')){
  callback=Object.fromEntries(new URL(body.ResultURL).searchParams)
  sends++
  return Response.json({ResponseCode:'0',ConversationID:'C1',OriginatorConversationID:'O1'})
 }
 throw Error('Unexpected request')
}
const {default:handler}=await import('./api/page.mjs')
async function call(body,expected,query={}){
 let status=200,out
 const signed=body.key===owner
 if(signed)body={...body,key:undefined,authCode:fresh()}
 await handler({body,method:'POST',headers:{...authHeaders,cookie:signed?cookie:'','content-type':'application/json'},query},{setHeader(){},status(n){status=n;return this},json(o){out=o}})
 assert.equal(status,expected,JSON.stringify(out))
 return out
}
const request={action:'withdrawFees',version:1,amount:10,fee:0,request:randomUUID(),confirm:true,destination:'•••• 0001',key:owner}
const update={key:owner,action:'updateRates',bands:[[100,0],[250000,8]],version:1,confirm:true,source:'fixture'}
await call({...update,key:admin},403)
await call({...update,action:'changeWallet',key:admin},403)
await call({...update,bands:[[250000,-1]]},400)
await call({...update,action:'changeWallet',current:'0700000001',phoneFirst:'+254700000002',phoneSecond:'0700000003'},400)
await call(update,200)
await call({...request,version:0},409)
assert.equal(maxTransfer(100000,10,update.bands),992)
for(const key of [admin,randomUUID()])await call({...request,key},403)
await call({action:'refreshPayouts',key:admin},200)
await call({...request,destination:'•••• 9999'},409)
await call({...request,amount:4},400)
assert.equal(sends,0)
await call(request,200)
assert.equal(entry.status,'Pending')
await call(request,409)
assert.equal(sends,1)
const result={Result:{ResultCode:0,ConversationID:'C1',OriginatorConversationID:'O1',TransactionID:'EXAMPLE123',ResultParameters:{ResultParameter:[{Key:'TransactionAmount',Value:10}]}}}
await call(result,403,{...callback,token:'incorrect'})
await call(result,200,callback)
await call(result,200,callback)
assert.equal(entry.status,'Paid')
assert.equal(settlements,1)
console.log('Admin refresh, protected withdrawal, duplicate dispatch and callback checks passed')
const {rewardQueue}=await import('./api/page.mjs')
for(const phone of ['0700 000 123','+254700000123','254700000123']){
 assert.deepEqual(await call({action:'registerReferral',phone},200),{code:'A7B2',target:20000,reward:200})
}
await call({action:'registerReferral',phone:'071'},400)
const settings={action:'setReferrals',revision:1,target:30000,reward:300,key:owner}
await call({...settings,key:admin},403)
await call({...settings,key:randomUUID()},403)
await call({...settings,reward:30000},400)
await call({...settings,reward:1},400)
await call({...settings,reward:9},400)
await call({...settings,reward:10},200)
await call({action:'owner',section:'Referrals',key:admin},403)
assert.equal((await call(settings,200)).referralTerms.reward,300)
await Promise.all([rewardQueue(),rewardQueue()])
assert.equal(sends,2)
assert.equal(entry.status,'Pending')
await call(result,200,callback)
assert.equal(entry.status,'Review')
assert.equal(entry.provider_code,'0')
assert.match(entry.review_reason,/did not match/)
await call({Result:{...result.Result,ResultCode:17}},200,callback)
assert.equal(entry.provider_code,'17')
assert.match(entry.review_reason,/Check the statement/)
await rewardQueue()
assert.equal(sends,2)
result.Result.ResultParameters.ResultParameter[0].Value=200
await call(result,200,callback)
await call(result,200,callback)
assert.equal(settlements,2)
assert.equal(entry.review_reason,null)
assert.equal(entry.status,'Paid')
console.log('Referral phone formats, owner permissions, concurrent reservation and callback checks passed')
entry=null
await call({...request,request:randomUUID()},200)
const declined={Result:{ResultType:0,ResultCode:2,ConversationID:'C1',OriginatorConversationID:'O1'}}
await call(declined,200,{...callback,kind:'timeout'})
assert.equal(entry.status,'Review')
await call(declined,200,callback)
assert.equal(entry.status,'Declined')
assert.match(entry.review_reason,/KSh 10/)
await call(declined,200,{...callback,kind:'timeout'})
assert.equal(entry.status,'Declined')
assert.equal(settlements,2)
