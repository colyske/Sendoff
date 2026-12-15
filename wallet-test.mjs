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
global.fetch=async(url,options)=>{
 const body=options.body&&JSON.parse(options.body)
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
 await handler({body,method:'POST',headers:{'content-type':'application/json'},query},{setHeader(){},status(n){status=n;return this},json(o){out=o}})
 assert.equal(status,expected,JSON.stringify(out))
}
const request={action:'withdrawFees',version:1,amount:4,fee:0,request:randomUUID(),confirm:true,destination:'•••• 0001',key:owner}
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
await call(request,200)
assert.equal(entry.status,'Pending')
await call(request,409)
assert.equal(sends,1)
const result={Result:{ResultCode:0,ConversationID:'C1',OriginatorConversationID:'O1',TransactionID:'EXAMPLE123',ResultParameters:{ResultParameter:[{Key:'TransactionAmount',Value:4}]}}}
await call(result,403,{...callback,token:'incorrect'})
await call(result,200,callback)
await call(result,200,callback)
assert.equal(entry.status,'Paid')
assert.equal(settlements,1)
console.log('Admin refresh, protected withdrawal, duplicate dispatch and callback checks passed')
