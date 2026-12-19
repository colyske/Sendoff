import {standard,validRates,b2cFee,maxTransfer} from '../public/tariff.mjs'
import {buildWays,categorize,preferences,showcase,dayKey} from '../giving.mjs'
const demoDays=new Map()
async function showcaseEvents(item,ticket){
 const today=dayKey()
 if(process.env.SENDOFF_KEY)return financeDb('rpc/sendoff_showcase',{today,ticket,item})
 for(const key of demoDays.keys())if(key!==today)demoDays.delete(key)
 if(!demoDays.has(today))demoDays.set(today,new Map())
 const events=demoDays.get(today)
 if(item&&!events.has(ticket))events.set(ticket,{...item,id:ticket,confirmed:now()})
 return [...events.values()]
}
import {randomUUID as id,createHash,scrypt} from 'node:crypto'
const derive=(password,salt)=>new Promise((resolve,reject)=>{
 check(typeof password==='string'&&password.trim().length>=12&&password.length<=128,'Use 12–128 characters for the manager password',400)
 scrypt(password,salt,64,(err,key)=>err?reject(err):resolve(key.toString('hex')))
})
import {isSubdomainSlug} from '../routing.mjs'
import {mayUsePayoutNumberFallback,validNumberConfirmation,configured,origin,stk,oauthToken,paymentRequest,submitPayment,validConversation,lookupB2cRecipient,verifyProviderPayment} from '../daraja.mjs'
const hash=x=>createHash('sha256').update(String(x)).digest('hex')
function check(ok,message='Access denied',status=403){if(!ok)throw {message,status}}
function str(x,n=3000,required=false){
 check(typeof x==='string'&&x.length<=n&&(!required||x.trim()),'Check the required fields and length',400)
 return x.trim()
}
function money(x){check(Number.isSafeInteger(x)&&x>0&&x<=100000000,'Enter whole Kenyan shillings',400);return x}
const now=()=>new Date().toISOString()
async function db(slug,revision,payload){
 const key=process.env.SENDOFF_KEY?.trim()
 const method=!payload?'GET':revision?'PATCH':'POST'
 const r=await fetch('https://dwxupaacuirfilcvugao.supabase.co/rest/v1/memorials'+(method==='POST'?'':'?slug=eq.'+slug+(revision?'&revision=eq.'+revision:'')),{
 method,headers:{apikey:key,...(key?.startsWith('ey')?{Authorization:'Bearer '+key}:{}),'Content-Type':'application/json',Prefer:'return=representation'},
 body:payload?JSON.stringify({slug,revision:(revision||0)+1,payload}):undefined})
 check(r.status!==409,'Address already used',409)
 check(r.ok,'Storage unavailable',503)
 const [row]=await r.json()
 check(!payload||row,'Page changed. Refresh and try again.',409)
 return row
}
import {local,hosted} from '../owner-access.mjs'
function assignTreasurer(p,b){
 const name=str(b.treasurerName,100,true).replace(/\s+/g,' ')
 const phone=str(b.phone,25,true).replace(/[\s()-]/g,'').replace(/^(?:\+254|254|0)/,'')
 check(/^\p{L}[\p{L}.'’-]*(?: \p{L}[\p{L}.'’-]*)+$/u.test(name),'Enter the treasurer’s full names',400)
 check(/^[17]\d{8}$/.test(phone),'Enter a Kenyan mobile number such as 0712 345 678',400)
 check(b.approve===true,'Approve the receiving number',400)
 p.contact={name,number:'+254'+phone}
 const to=name+' · '+p.contact.number
 p.audit.push({actor:'Website Manager',at:now(),from:p.recipient||'Unset',to})
 p.recipient=to

}
async function policy(){
 const row=await db('owner')
 return row||{revision:0,payload:{bps:200,changes:[]}}
}
function applyFee(row,bps){
 if(row.event&&row.feeMinor===undefined){
 row.bps=bps
 row.feeMinor=Math.round(row.amount*bps/100)
 row.netMinor=row.amount*100-row.feeMinor
 }
}
const freeTerm=90*86400000
function pledgeLimit(p){
 // Nairobi wall time at the last selectable minute, independent of preservation.
 const start=p.firstPublished?Date.parse(p.firstPublished):Date.now()
 return new Date(start+freeTerm+3*3600000).toISOString().slice(0,16)
}
function pledgeDate(p,value){
 const stamp=kenyaTime(value)
 check(!stamp||stamp<=pledgeLimit(p),'Choose a deadline within 90 days of first publication.',400)
 return stamp
}
function effective(p){
 const limit=p.production?pledgeLimit(p):''
 const fallback=p.burialAt?new Date(Date.parse(p.burialAt+'Z')-86400000).toISOString().slice(0,16):''
 const date=p.deadline||fallback||(p.firstPublished?limit:'')
 return limit&&date>limit?limit:date
}
function grant(members,b,allowed){
 check(allowed.includes(b.role)&&members.length<50)
 const token=id()
 members.push({id:id(),name:str(b.label,70,true),role:b.role,digest:hash(token),at:now()})
 return token
}
const membersView=members=>members.map(({digest,...m})=>m)
async function register(role){
 const key=process.env.SENDOFF_KEY?.trim()
 const report=[]
 for(let offset=0;;offset+=50){
 const response=await fetch('https://dwxupaacuirfilcvugao.supabase.co/rest/v1/memorials?select=slug,production:payload->production,testCompleted:payload->testCompleted,automatic:payload->automatic,name:payload->>name,published:payload->published,open:payload->open,recipient:payload->>recipient,approved:payload->>approved,transfers:payload->transfers,ledger:payload->ledger&slug=not.in.(owner,daniel)&order=slug&limit=50&offset='+offset,{headers:{apikey:key,...(key?.startsWith('ey')?{Authorization:'Bearer '+key}:{})}})
 check(response.ok,'Cannot load memorials',503)
 const batch=await response.json()
 for(const row of batch){ if(!row.production)continue
 const item={testCompleted:row.testCompleted,slug:row.slug,name:row.name,published:row.published,open:row.open}
 if(role!=='Admin'){
 const sum=fn=>(row.ledger||[]).reduce((v,r)=>v+fn(r),0)
 item.paid=sum(r=>r.status==='Confirmed'?r.amount:0)
 item.fees=sum(r=>r.feeMinor||0)/100
 item.pledged=sum(r=>r.status==='Pledged'?r.amount:0)
 }
 if(role==='Owner')item.collections=(row.ledger||[])
 .filter(r=>r.status==='Confirmed'&&r.event)
 .map(({amount,feeMinor,netMinor,bps,confirmed,checkout})=>({amount,feeMinor,netMinor,bps,confirmed,checkout}))
 if(role==='Owner')Object.assign(item,{recipient:row.recipient,automatic:!!row.automatic,live:enabled(row),balance:balance(row),transfers:(row.transfers||[]).map(safeTransfer),pending:(row.ledger||[]).filter(pending).map(r=>({id:r.id,payment:r.payment,amount:r.amount}))})
 report.push(item)
 }
 if(batch.length<50)return report
 }
}

async function financeDb(path,body,method='POST'){
 const key=process.env.SENDOFF_KEY?.trim()
 check(key,'Production storage required',403)
 const r=await fetch('https://dwxupaacuirfilcvugao.supabase.co/rest/v1/'+path,{
 method,headers:{apikey:key,...(key.startsWith('ey')?{Authorization:'Bearer '+key}:{}),'Content-Type':'application/json',Prefer:'return=representation'},
 body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(12000)})
 check(r.ok,'Finance service unavailable. Refresh before retrying.',503)
 return r.json()
}
async function platformPage(role,b){
 if(!process.env.SENDOFF_KEY)return {register:await register(role)}
 const section=b.section||'Overview'
 check(['Overview','Memorials','Contributions','Payouts','Withdrawals','Referrals','Staff','Fees','Audit'].includes(section))
 check(!['Withdrawals','Referrals'].includes(section)||role==='Owner')
 check(role!=='Admin'||['Overview','Memorials','Payouts'].includes(section))
 const filter_by=b.filter||'All',idx=b.index??0
 check(Number.isSafeInteger(idx)&&idx>=0&&idx<=1000000&&['All','Pending','Review','Paid','Declined','Sending','Confirmed','Failed','Pledged'].includes(filter_by))
 const data=await financeDb('rpc/sendoff_dashboard',{section,idx,filter_by})
 if(role!=='Owner'){
 delete data.destination
 for(const k of ['reserved','withdrawn','withdrawalCost','rewardPaid','blocked'])delete data.metrics[k]
 if(role==='Admin'){
 const {memorials,published,raising,held,payouts}=data.metrics
 data.metrics={memorials,published,raising,held,payouts}
 }
 data.records=data.records.map(x=>section==='Memorials'?{name:x.name,slug:x.slug,open:x.open,published:x.published}:
 role==='Admin'?{slug:x.slug,name:x.name,occurred:x.occurred,state:x.state,id:x.id}:{...x,recipient:undefined})
 }
 if(section==='Memorials'){data.register=data.records;delete data.records}
 else data.register=[]
 return data
}
const uuidPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
async function walletSettings(){
 if(!process.env.SENDOFF_KEY)return {bands:standard,version:1}
 const [w]=await financeDb('sendoff_wallet?select=msisdn,account_name,bands,version&singleton=eq.true',undefined,'GET')
 check(w&&validRates(w.bands),'Payment settings unavailable',503)
 return w
}
async function changeControl(a,b){
 const w=await walletSettings()
 check(process.env.SENDOFF_KEY&&b.version===w.version&&b.confirm===true,'Refresh your dashboard first.',409)
 let phone=null,rates=null,evidence
 if(a==='updateRates'){
 check(validRates(b.bands),'Check each fee and range. The last range must end at 250,000.',400)
 rates=b.bands
 evidence=str(b.source,180,true)
 check(evidence.length>=3,'Enter the Safaricom notice or source.',400)
 }else{
 check(configured()&&b.current===w.msisdn.replace(/^254/,'0'),'Check the current number.',400)
 check(typeof b.phoneFirst==='string'&&validNumberConfirmation(b.phoneFirst,b.phoneSecond,b.phoneFirst),'The two new numbers must match.',400)
 phone=b.phoneFirst.slice(1)
 check(/^254[17]\d{8}$/.test(phone)&&phone!==w.msisdn,'Enter a different Kenyan number.',400)
 evidence=await verifyRecipient({contact:{name:w.account_name,number:b.phoneFirst}},b)
 if(evidence==='fallback')return {fallback:true}
 }
 const ok=await financeDb('rpc/sendoff_control',{expected:w.version,rates,phone,evidence})
 check(ok===true,'Refresh the dashboard. A withdrawal may still be pending.',409)
 return {saved:true}
}
async function withdrawFees(b){
 check(configured()&&b.confirm===true&&typeof b.request==='string'&&uuidPattern.test(b.request))
 const amount=money(b.amount)
 check(amount>=10,'Wait until you have at least KSh 10 to withdraw.',400)
 const wallet=await walletSettings()
 check(b.version===wallet.version&&amount<=250000&&b.fee===b2cFee(amount,wallet.bands),'Refresh the withdrawal amount and fee',409)

 check(wallet&&b.destination==='•••• '+wallet.msisdn.slice(-4),'Refresh the saved destination',409)
 const env={...process.env,SENDOFF_ORIGIN:origin},token=nonce()
 const t={id:b.request,slug:'owner',msisdn:wallet.msisdn,amount_minor:amount*100,shortcode:env.DARAJA_SHORTCODE,command_id:'BusinessPayment'}
 const request=paymentRequest(t,token,env.DARAJA_B2C_SECURITY_CREDENTIAL,env)
 const access=await oauthToken()
 const reserved=await financeDb('rpc/sendoff_reserve_checked',{expected:b.version,charge:b.fee,wid:t.id,kes:amount,proof:hash(token),destination:t.msisdn})
 check(reserved===true,'Insufficient available fees, duplicate request or another withdrawal is pending. Refresh withdrawals.',409)
 return sendWalletPayment(t,request,access,env)
}
async function sendWalletPayment(t,request,access,env){
 let result
 try{result=await submitPayment(request,access,{env})}catch{}
 const status=result?'Pending':'Review'
 await financeDb('sendoff_withdrawals?id=eq.'+t.id+'&status=eq.Sending',{...result,status},'PATCH')
 return {status,id:t.id}
}
async function withdrawalResult({kind,ref,token},body){
 check(['result','timeout'].includes(kind)&&typeof ref==='string'&&uuidPattern.test(ref)&&typeof token==='string')
 const path='sendoff_withdrawals?id=eq.'+ref
 const [t]=await financeDb(path,undefined,'GET')
 check(t&&t.digest===hash(token)&&t.conversation_id&&t.originator_id&&body.Result?.ConversationID===t.conversation_id&&body.Result.OriginatorConversationID===t.originator_id)
 if(heldTransfer(t)){
 const update=transferOutcome(t,kind,body.Result)
 await financeDb(path+'&status=in.(Sending,Pending,Review)',update,'PATCH')
 }
 return {ResultCode:0,ResultDesc:'Accepted'}
}
const heldTransfer=t=>!['Paid','Declined','Cancelled'].includes(t.status)
const declineReasons={
 1:'Insufficient funds in the M-Pesa business account.',
 2:'Below the KSh 10 M-Pesa minimum.',
 3:'Above the M-Pesa transfer limit.',
 4:'The daily transfer limit would be exceeded.',
 8:'The recipient’s M-Pesa wallet would exceed its balance limit.',
 11:'The business M-Pesa account is inactive.',
 21:'The business operator lacks payout permission.',
 2001:'M-Pesa rejected the business operator credentials.'
}
function transferOutcome(t,kind,r){
 const code=String(r.ResultCode??'')
 const meta={provider_code:/^-?\d{1,10}$/.test(code)?code:null,responded_at:now()}
 const params=r.ResultParameters?.ResultParameter
 const param=k=>Array.isArray(params)?params.find(x=>x.Key===k)?.Value:undefined
 if(kind==='result'&&String(r.ResultType??0)==='0'&&Object.hasOwn(declineReasons,code)&&!param('TransactionReceipt')){
  return {...meta,status:'Declined',review_reason:declineReasons[code]+' Funds released.',completed:now()}
 }
 if(kind==='result'&&String(r.ResultCode)==='0'&&Number(param('TransactionAmount'))===t.amount_minor/100&&
 typeof r.TransactionID==='string'&&/^[A-Z0-9]{8,20}$/.test(r.TransactionID)&&
 (!param('TransactionReceipt')||param('TransactionReceipt')===r.TransactionID)&&
 (!param('ReceiverPartyPublicName')||String(param('ReceiverPartyPublicName')).split(' ')[0]===t.msisdn)){
 return {...meta,status:'Paid',review_reason:null,receipt:r.TransactionID,completed:now()}
 }
 return {...meta,status:'Review',review_reason:kind==='timeout'?'M-Pesa timed out. Check the statement before retrying.':
  code==='0'?'The receipt or transfer details did not match.':'M-Pesa did not confirm a final outcome. Check the statement.'}
}
async function refreshSettlement(b,role){
 check(typeof b.memorial==='string'&&isSubdomainSlug(b.memorial)&&typeof b.ref==='string'&&uuidPattern.test(b.ref))
 const slug=b.memorial,p=(await db(slug))?.payload
 check(p?.production)
 if(b.collection===true){
 check(role!=='Admin')
 const row=p.ledger.find(x=>x.id===b.ref&&x.payment==='Pending')
 check(row,'Payment already updated. Refresh the list.',409)
 return reconcile(slug,row)
 }
 const t=p.transfers?.find(x=>x.id===b.ref)
 check(t)
 if(t.status==='Paid'&&authorized(p))await wake(slug)
 const current=(await db(slug)).payload.transfers.find(x=>x.id===b.ref)
 return {status:current.status}
}

const referralTerms=p=>p.referralTerms||{target:20000,reward:200}
export function referralPhone(value){
 const phone=str(value,25,true).replace(/[\s()-]/g,'').replace(/^(?:\+254|254|0)/,'')
 check(/^[17]\d{8}$/.test(phone),'Enter a Kenyan M-Pesa number',400)
 return '254'+phone
}
async function lookupCode(code){
 if(typeof code!=='string'||! /^[A-Z0-9]{4}$/.test(code))return
 const [ref]=await financeDb('sendoff_referrers?select=msisdn&code=eq.'+code,undefined,'GET')
 return ref?.msisdn
}
export async function rewardQueue(rid){
 if(!configured()||!process.env.SENDOFF_KEY)return
 const list=await financeDb('sendoff_rewards?select=id&withdrawal=is.null&order=qualified&limit=12'+(rid?'&id=eq.'+rid:''),undefined,'GET')
 if(!list.length)return
 const env={...process.env,SENDOFF_ORIGIN:origin},access=await oauthToken()
 for(const {id:rewardId} of list){
  const token=nonce(),wid=id()
  const claim=await financeDb('rpc/sendoff_claim_reward',{rid:rewardId,wid,proof:hash(token)})
  if(!claim)continue
  const t={...claim,id:wid,slug:'owner',shortcode:env.DARAJA_SHORTCODE,command_id:'BusinessPayment'}
  const request=paymentRequest(t,token,env.DARAJA_B2C_SECURITY_CREDENTIAL,env)
  await sendWalletPayment(t,request,access,env)
 }
}
const signedOwner=Symbol('signedOwner')
async function ownerRequest(a,key,b){
 check(key===signedOwner||typeof key==='string'&&key.length>=32)
 const {payload,revision}=await policy()
 const staff=payload.staff??=[]
 const role=key===signedOwner||hash(key)===(process.env.SENDOFF_KEY?hosted:local)?'Owner':staff.find(m=>m.digest===hash(key))?.role
 check(role)
 if(a==='setReferrals'){
  check(role==='Owner'&&revision===b.revision)
  const target=money(b.target),reward=money(b.reward)
  check(reward>=10&&reward<target&&reward<=250000,'Set a reward of at least KSh 10, below the target and up to KSh 250,000',400)
  payload.referralTerms={target,reward}
  ;(payload.referralHistory??=[]).push({target,reward,at:now()})
  await db('owner',revision,payload)
  return {referralTerms:payload.referralTerms,revision:revision+1}
 }
 if(a==='setPlans'){
 check(role==='Owner'&&revision===b.revision)
 const plans={}
 for(const year of Object.keys(defaultPlans)){
 const price=b.plans?.[year]
 check(Number.isSafeInteger(price)&&price>=1&&price<=250000,'Enter whole prices from KSh 1 to 250,000',400)
 plans[year]=price
 }
 payload.plans=plans
 ;(payload.priceHistory??=[]).push({plans,at:now()})
 await db('owner',revision,payload)
 return {plans,revision:revision+1}
 }
 if(['updateRates','changeWallet'].includes(a)){check(role==='Owner');return changeControl(a,b)}
 if(a==='withdrawFees'){check(role==='Owner');return withdrawFees(b)}
 if(a==='refreshSettlement')return refreshSettlement(b,role)
 if(a==='checkTariffs'){
 check(role==='Owner'&&configured()&&process.env.SENDOFF_KEY)
 return {states:await monitorTariffs()}
 }
 if(a==='refreshPayouts'){
 check(configured()&&process.env.SENDOFF_KEY)
 const ready=await financeDb('rpc/sendoff_ready_payouts',{})
 await Promise.all(ready.map(x=>wake(x.slug)))
 return {checked:ready.length}
 }
 if(a!=='owner'){
 check(role!=='Admin')
 check(b.revision===revision,'Refresh before changing settings.',409)
 let token
 if(a==='setFee'){
 check(role==='Owner')
 check(Number.isInteger(b.bps)&&b.bps>=0&&b.bps<=10000,'Choose a percentage between 0 and 100',400)
 payload.changes.unshift({at:now(),from:payload.bps,to:b.bps})
 payload.bps=b.bps
 }else{
 const allowed=role==='Owner'?['SuperAdmin','Admin']:['Admin']
 if(a==='staffAdd')token=grant(staff,b,allowed)
 else{
 const m=staff.find(m=>m.id===b.id)
 check(a==='staffRemove'&&m&&allowed.includes(m.role))
 payload.staff=staff.filter(x=>x!==m)
 }
 const m=token?staff.at(-1):staff.find(x=>x.id===b.id)
 ;(payload.accessLog??=[]).unshift({at:now(),label:m.name,role:m.role,action:token?'Granted':'Revoked'})
 }
 await db('owner',revision,payload)
 if(a!=='setFee')return {token}
 }
 const info={role,revision:a==='setFee'?revision+1:revision,...await platformPage(role,b)}
 if(role==='Owner'){info.plans=payload.plans||defaultPlans;info.referralTerms=referralTerms(payload)}
 if(role!=='Admin'){const w=await walletSettings();info.bands=w.bands;info.version=w.version}
 if(role==='Admin')return info
 if(role==='Owner'&&process.env.SENDOFF_KEY){
 const record=await db('system_tariffs')
 if(['Fees','Withdrawals'].includes(b.section))info.controlLog=await financeDb('sendoff_control_log?select=*&order=version.desc&limit=20',undefined,'GET')
 if(record)info.tariffs={audit:record.payload.audit,at:record.payload.at,states:record.payload.observations.map(x=>x.state)}
 }
 return {...info,staff:membersView(staff),bps:payload.bps,changes:payload.changes,accessLog:payload.accessLog||[]}
}
export function journey(p,now=Date.now()){
 // Monday evening in Nairobi. Move the entire programme together on Thursday.
 const day=86400000,week=7*day,anchor=Date.parse('2026-12-14T18:00:00+03:00')
 const first=anchor+Math.ceil((now+4*day-anchor)/week)*week
 const date=i=>new Date(first+i*day)
 const at=(i,time)=>date(i).toISOString().slice(0,10)+'T'+time
 const label=i=>date(i).toLocaleDateString('en-GB',{timeZone:'Africa/Nairobi',weekday:'long',day:'numeric',month:'long'})
 Object.assign(p,{
 location:'Nairobi & Kisumu, Kenya',
 story:'Jasper grew up in Dunga, Kisumu, where his father taught him to read the wind on Lake Victoria. He later settled in Nairobi, where he lived for more than thirty years until his death. He always kept a spare chair at his table for someone just arriving from home.\n\nEach visit to Dunga began before sunrise. Jasper would mend nets with the younger fishers and take an apprentice out on the water. His family will bring him home to rest by the lake.',
 service:label(2)+' · 10:00 am\nSt. Mark’s Chapel, Nairobi',
 burial:'Family home, Dunga, Kisumu',
 burialAt:at(4,'14:00'),deadline:'',
 directions:'In Nairobi, meet at the chapel gate on Thursday at 5:30 am. The cortege leaves at 6:00 am for Kisumu via Nakuru and Kericho. In Kisumu, family ushers will meet guests at Dunga Beach and guide them to the homestead.',
 programme:`${label(2)} · Nairobi\n10:00 am   Memorial service at St. Mark’s Chapel\n\n${label(3)} · Nairobi to Kisumu\n5:30 am   Assemble at the chapel\n6:00 am   Cortege departs for Kisumu\n4:00 pm   Family welcome at Dunga\n\n${label(4)} · Dunga, Kisumu\n9:00 am   Guests arrive at the family home\n10:00 am   Funeral service and tributes\n2:00 pm   Burial at the homestead\n3:00 pm   Lunch together`,
 updates:'The family bus will travel with the cortege from Nairobi to Kisumu on Thursday. Please confirm your seat with the transport coordinator at the Tuesday harambee.',
 events:[
 {id:'planning',title:'Committee meeting',when:at(0,'18:00'),venue:'South B Community Hall, Nairobi',details:'We will agree on the budget, transport and arrangements in Dunga.'},
 {id:'dunga',title:'Family harambee',when:at(1,'17:30'),venue:'South B Community Hall, Nairobi',details:'Join us for tea, memories and fundraising for the journey home.',goal:'fund'},
 {id:'vigil',title:'Evening prayers',when:at(2,'18:00'),venue:'Family residence, South B, Nairobi',details:'We will pray together before Thursday’s departure.'},
 {id:'cortege',title:'Cortege to Kisumu',when:at(3,'06:00'),venue:'St. Mark’s Chapel, Nairobi',details:'Arrive by 5:30 am. The bus leaves with the cortege for Dunga, Kisumu.',goal:'circle'}]
 })
}
function kenyaTime(value){
 if(!value)return ''
 const stamp=str(value,16,true)
 const date=new Date(stamp+'Z')
 check(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(stamp)&&Number.isFinite(+date)&&date.toISOString().slice(0,16)===stamp,'Choose a valid date and time',400)
 return stamp
}
function addEvent(p,b){
 const e={id:b.id||id(),title:str(b.title,85,true),when:str(b.when,16,true),venue:str(b.venue,150,true),details:str(b.details||'',400),goal:str(b.goal||'',60)}
 check(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(e.when)&&!isNaN(Date.parse(e.when+'+03:00')),'Select a date and time',400)
 check(!e.goal||p.goals.some(g=>g.id===e.goal))
 p.events??=[]
 if(b.id){const old=p.events.find(x=>x.id===b.id);check(old);Object.assign(old,e)}
 else{check(p.events.length<40);p.events.push(e)}
 p.events.sort((a,b)=>a.when.localeCompare(b.when))
}
function medicalGoal(target){return {id:id(),medical:true,name:'Medical bills',target:money(target),description:'Help the family settle outstanding hospital and treatment costs.'}}
function page(name,chair){return {name,chair,open:false,published:false,goals:[],ledger:[],audit:[],tributes:[],hidden:[]}}
function simulate(row){
 // Provider fixture lives only on the server. No client result or amount is trusted.
 const result={CheckoutRequestID:row.id,MerchantRequestID:row.merchant,ResponseCode:'0',ResultCode:0}
 const event=verifyProviderPayment(row.id,row.id,row.amount*100,'KES',{environment:'simulation',merchantRequestId:row.merchant},()=>({ok:true,result}))
 if(event.verified&&!row.event){row.event=event.eventId;row.status='Confirmed';row.confirmed=now()}
}
function demo(){
 const p=page('Jasper Otieno Ouma',null)
 Object.assign(p,{published:true,open:true,years:'1948 — 2026',location:'Kisumu, Kenya',story:'Jasper knew the lake by the sound of the water against his boat. For more than forty years, he set out from Dunga Beach before sunrise, often with a young apprentice beside him.\n\nAt home, there was always room for one more chair at his table. His children and grandchildren remember his quiet humour, his old radio and the way he made time for every visitor.',goals:[{id:'fund',name:'Funeral expenses',target:250000},{id:'nets',name:'Fishing nets for an apprentice',target:40000,legacy:true}],tributes:[{author:'Achieng',text:'You taught me to mend a net before I could cast one. I still hear your laugh every morning on the water.',state:'Featured'}]})
 for(const [goal,amounts] of [['fund',[5000,2500,15000,20000,20000,100000]],['nets',[2000,500,1500,3000,2000,3000]]]){
 const names=['Grace Akinyi','Anonymous','Peter Otieno','Mary Wanjiru','Joseph Mwangi','Atieno & family']
 amounts.forEach((amount,i)=>{
 const r={goal,amount,id:id(),merchant:id(),publicName:names[i]};simulate(r);p.ledger.push(r)
 })
 }
 for(const [goal,amount,publicName] of [['fund',25000,'Mercy Auma'],['fund',12500,'Anonymous'],['nets',5000,'Omondi & family']])p.ledger.push({id:id(),merchant:id(),goal,amount,publicName,status:'Pledged',at:now()})
 return p
}

const isOwner=k=>k===signedOwner||typeof k==='string'&&k.length>=32&&hash(k)===(process.env.SENDOFF_KEY?hosted:local)
const enabled=p=>configured()&&p.production&&p.approved===p.recipient&&!!p.recipient
const nonce=()=>hash(id()+id())
const phoneNumber=x=>str(x,25,true).replace(/[\s()-]/g,'').replace(/^(\+254|0)/,'254')
const pending=r=>['Sending','Pending','Review'].includes(r.payment)
function balance(p){
 const earned=p.ledger.reduce((n,r)=>n+(r.event&&r.status==='Confirmed'&&r.recipient===p.recipient?r.netMinor:0),0)
 const held=(p.transfers||[]).reduce((n,t)=>n+(t.status!=='Declined'&&t.recipient===p.recipient?t.amount_minor+(t.costMinor||0)-(t.topUpMinor||0):0),0)
 return earned-held
}
const safeTransfer=({digest,...t})=>t
async function mutate(slug,fn){
 for(let attempt=0;attempt<5;attempt++){
 const {payload,revision}=await db(slug)
 if(!fn(payload))return
 try{await db(slug,revision,payload);return}catch(e){if(e.status!==409)throw e}
 }
 check(false,'Reconciliation pending',409)
}
const defaultPlans={1:500,3:1200,5:1750,10:3000}
const paymentRows=p=>p.ledger.concat(p.renewals||[])
function monthsAfter(ms,n){
 const day=new Date(ms),date=day.getUTCDate()
 day.setUTCMonth(day.getUTCMonth()+n,1)
 day.setUTCDate(Math.min(date,new Date(Date.UTC(day.getUTCFullYear(),day.getUTCMonth()+1,0)).getUTCDate()))
 return day.toISOString()
}
export function lifetime(p,time=Date.now()){
 if(!p.firstPublished)return null
 const end=p.preserveUntil||new Date(Date.parse(p.firstPublished)+freeTerm).toISOString()
 const cutoff=Date.parse(end)
 return {end,private:time>=cutoff,days:Math.ceil((cutoff-time)/86400000)}
}
async function startPayment(slug,p,revision,row,b){
 if(!row.years) check(enabled(p),'M-Pesa is not enabled for this recipient',409)
 const phone=phoneNumber(b.phone)
 check(/^254[17]\d{8}$/.test(phone)&&row.amount<=250000,'Check phone and amount',400)
 check(paymentRows(p).filter(r=>r.started&&Date.now()-Date.parse(r.started)<60000).length<25,'Too many prompts. Please wait a minute.',429)
 check(!pending(row)&&!row.event&&(row.years||row.recipient===p.recipient),'Already processing or recipient changed',409)
 check(!paymentRows(p).some(r=>r.phone===phone&&Date.now()-Date.parse(r.started)<60000),'Please wait a minute before requesting another prompt.',429)
 check(typeof b.request==='string'&&/^[a-f0-9-]{36}$/.test(b.request)&&!paymentRows(p).some(r=>r.request===b.request||r.attempts?.some(x=>x.request===b.request)),'Duplicate payment request',409)
 const bps=row.years?0:(await policy()).payload.bps
 if(!row.years){
 const quote=hash(slug+':'+bps+':'+p.firstPublished)
 if(b.quote!==undefined&&b.quote!==quote){
 // No request has been saved or sent. A new submission still has to pass all checks.
 throw {status:409,reviewQuote:quote,message:'Payment details updated. No prompt was sent. Refresh this page before paying.'}
 }
 check(b.quote===quote||b.bps===bps,'This payment form is out of date. No prompt was sent. Close this tab and reopen the memorial link to pay.',409)
 }
 const access=await oauthToken(),token=nonce()
 if(row.payment==='Failed'){
 ;(row.attempts??=[]).push({checkout:row.checkout,started:row.started,request:row.request})
 delete row.checkout
 }
 Object.assign(row,{phone,request:b.request,bps,started:now(),payment:'Sending',digest:hash(token)})
 await db(slug,revision,p)
 let answer
 try{
 answer=await stk(row,access,origin+'/api/page?kind=stk&slug='+slug+'&ref='+row.id+'&token='+token,slug)
 check(String(answer.ResponseCode)==='0'&&validConversation(answer.CheckoutRequestID)&&validConversation(answer.MerchantRequestID))
 }catch{
 await mutate(slug,q=>{const r=paymentRows(q).find(r=>r.id===row.id);r.payment='Review';return true})
 check(false,'Prompt status unknown. Do not retry until reconciled.',409)
 }
 await mutate(slug,q=>{
 const r=paymentRows(q).find(r=>r.id===row.id)
 check(!paymentRows(q).some(x=>x.checkout===answer.CheckoutRequestID))
 Object.assign(r,{checkout:answer.CheckoutRequestID,merchant:answer.MerchantRequestID,payment:'Pending'})
 return true
 })
 return {reference:row.id,payment:'Pending'}
}
// The confirmed net balance is the durable queue. Reserve it with the same
// revision check as manual transfers, before any provider payment request.
function authorized(p){
 return enabled(p)&&!p.testCompleted&&p.automatic?.recipient===p.recipient&&
 p.automatic.number===p.contact?.number&&p.automatic.shortcode===process.env.DARAJA_SHORTCODE&&
 p.recipient===p.contact.name+' · '+p.contact.number
}
function milestone(n){
 check(Number.isInteger(n)&&n>=10&&n<=250000,'Choose a milestone from KSh 10 to 250,000',400)
 return n
}
// Only round the final disbursement. At a tariff boundary or provider cap,
 // send the largest affordable amount first and drain the rest after confirmation.
export function payoutPlan(minor,bands,final){
 if(!Number.isSafeInteger(minor)||minor<=0)return {amount:0,topUpMinor:0}
 const limit=final?Math.ceil(minor/100)*100:minor
 const amount=maxTransfer(limit,10,bands)
 const topUpMinor=amount?Math.max(0,(amount+b2cFee(amount,bands))*100-minor):0
 check(topUpMinor<100&&(final||!topUpMinor))
 return {amount,topUpMinor}
}
export function finalPayout(p){
 if(!lifetime(p)?.private||paymentRows(p).some(pending))return false
 // The final payment must still meet Safaricom's B2C minimum.
 const gross=p.ledger.reduce((sum,r)=>r.status==='Confirmed'&&r.event?sum+r.amount:sum,0)
 return Number.isSafeInteger(gross)&&gross>=10
}
async function wake(slug){
 for(let attempt=0;attempt<2;attempt++){
 try{
 const {payload:p,revision}=await db(slug)
 if(!authorized(p)||p.transfers?.some(heldTransfer))return
 const last=p.transfers?.at(-1)
 if(last?.status==='Declined'&&!p.ledger.some(r=>r.event&&r.confirmed>last.completed))return
 const minor=balance(p),final=finalPayout(p)
 if(minor<=0||(!final&&minor<100*(p.milestone||10)))return
 const settings=await walletSettings(),{amount}=payoutPlan(minor,settings.bands,final)
 if(amount<10)return
 await dispatch(slug,p,revision,{amount,recipient:p.recipient},true,settings,final)
 return
 }catch(error){
 // Re-read after a race or pre-dispatch failure. A persisted claim blocks
 // any resend, even if the original HTTP response or database update was lost.
 if(attempt===1)console.warn('Payout recovery required',error.status||503)
 }
 }
}
// A changed document is a review signal, never executable pricing policy.
async function auditCharges(){
 const stats={collections:0,payouts:0,exceptions:0}
 for(let offset=0;;offset+=25){
 const rows=await financeDb('memorials?select=ledger:payload->ledger,transfers:payload->transfers&payload->>production=eq.true&order=slug&limit=25&offset='+offset,undefined,'GET')
 for(const p of rows){
 for(const r of p.ledger||[])if(r.event&&r.status==='Confirmed'){
 stats.collections++
 if((r.collectionCostMinor??(r.amount<=100?0:null))!==0)stats.exceptions++
 }
 for(const t of p.transfers||[])if(t.status==='Paid'){
 stats.payouts++
 if((t.costMinor??0)!==100*b2cFee(t.amount_minor/100,t.bands))stats.exceptions++
 }
 }
 if(rows.length<25)return stats
 }
}
async function monitorTariffs(){
 const saved=await db('system_tariffs')
 const files=['M-PESA-BULK-PAYMENT-TARIFF-FORM.pdf','paybill-standard-tariff.pdf']
 const audit=await auditCharges().catch(()=>({error:true}))
 const observations=await Promise.all(files.map(async(file,i)=>{
 const previous=saved?.payload.observations[i]
 const baseline=previous?.baseline
 for(const name of i?[file,'PAYBILL-STANDARD-TARIFF.pdf']:[file])try{
 const response=await fetch('https://www.safaricom.co.ke/images/Downloads/'+name,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(6500)})
 if(!response.ok||Number(response.headers.get('content-length'))>6500000)throw Error()
 const bytes=Buffer.from(await response.arrayBuffer())
 if(bytes.length<1000||bytes.length>10000000||bytes.toString('ascii',0,5)!=='%PDF-')throw Error()
 const digest=createHash('sha256').update(bytes).digest('hex')
 return {file,pageBaseline:previous?.pageBaseline,baseline:baseline||digest,digest,state:!baseline?'First observation':digest===baseline?'Unchanged':'Changed · review required'}
 }catch{}
 const page=i?'paybill':'bulk'
 try{
 const res=await fetch('https://www.business.safaricom.co.ke/products/m-pesa-'+page,{signal:AbortSignal.timeout(7500),redirect:'error'})
 if(!res.ok)throw Error()
 const html=await res.text()
 const title=html.match(/<title>([^<]+)<\/title>/i)?.[1]||''
 if(!(i?/paybill/i:/bulk payments/i).test(title))throw Error()
 const terms=html.split('</head>').pop().split('<script')[0].replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()
 if(terms.length<200)throw Error()
 const fingerprint=createHash('sha256').update(terms).digest('hex')
 const pageBaseline=previous?.pageBaseline||fingerprint
 return {file,baseline,digest:previous?.digest,pageBaseline,state:pageBaseline===fingerprint?(previous?.pageBaseline?'Business page unchanged · PDF unavailable':'Business page recorded · PDF unavailable'):'Business page changed · review required'}
 }catch{return {file,baseline,pageBaseline:previous?.pageBaseline,state:'Unavailable',digest:previous?.digest}}
 }))
 await db('system_tariffs',saved?.revision||0,{audit,observations,at:now()})
 return observations.map(x=>x.state)
}
async function recover(){
 const key=process.env.SENDOFF_KEY?.trim()
 check(configured()&&key)
 const end=Date.now()+180000
 let scanned=0,errors=0
 for(let offset=0;Date.now()<end;offset+=25){
 const url='https://dwxupaacuirfilcvugao.supabase.co/rest/v1/memorials?select=slug&or=(payload->automatic.not.is.null,payload->renewals.not.is.null)&order=slug&limit=25&offset='+offset
 const response=await fetch(url,{headers:{apikey:key,...(key.startsWith('ey')?{Authorization:'Bearer '+key}:{})},cache:'no-store'})
 check(response.ok,'Queue unavailable',503)
 const batch=await response.json()
 for(const {slug} of batch){
 if(Date.now()>=end)break
 try{
 const {payload:p}=await db(slug)
 for(const r of p.renewals||[])if(r.payment==='Pending'&&r.checkout)await reconcile(slug,r,false)
 if(!authorized(p))continue
 scanned++
 for(const r of p.ledger.filter(x=>x.payment==='Pending'&&x.checkout)){
 if(Date.now()>=end)break
 try{await reconcile(slug,r,false)}catch{errors++}
 }
 await wake(slug)
 }catch{errors++}
 }
 if(batch.length<25)break
 }
 return {scanned,errors}
}
async function reconcile(slug,row,trigger=true){
 if(row.payment!=='Pending')return {payment:row.payment,resultCode:row.resultCode}
 const result=await stk(row,await oauthToken())
 const event=verifyProviderPayment(row.checkout,row.id,row.amount*100,'KES',
 {environment:'production',merchantRequestId:row.merchant},()=>({ok:true,result}))
 if(!event.verified&&!event.terminal)return {payment:'Pending'}
 let payment,referral
 await mutate(slug,q=>{
 referral=q.referral
 const r=paymentRows(q).find(x=>x.id===row.id)
 check(r.checkout===row.checkout&&r.merchant===row.merchant&&r.amount===row.amount)
 payment=r.payment
 if(r.event||payment!=='Pending')return false
 if(event.verified){
 check(!paymentRows(q).some(x=>x.event===event.eventId))
 Object.assign(r,{status:'Confirmed',payment:'Confirmed',event:event.eventId,confirmed:now()})
 if(r.memory&&r.way&&q.tributes.length<500){
  q.tributes.push({id:id(),author:r.publicName,text:r.memory,state:'Pending',way:r.way})
  delete r.memory
 }
 if(r.years){
 q.preserveUntil=monthsAfter(Math.max(Date.parse(lifetime(q).end),Date.now()),12*r.years)
 payment=r.payment
 return true
 }
 r.collectionCostMinor=0
 r.tariff='business-bouquet-zero-merchant-fee'
 applyFee(r,r.bps)
 }else{
 r.payment='Failed'
 r.resultCode=event.resultCode
 if(r.status!=='Pledged')r.status='Failed'
 }
 payment=r.payment
 return true
 })
 if(trigger&&!row.years&&payment==='Confirmed'){
  await wake(slug)
  if(referral)await rewardQueue(referral.id).catch(()=>console.warn('Referral processing delayed'))
 }
 return {payment,resultCode:payment==='Failed'?event.resultCode:undefined}
}
async function enableTreasurer(p,b){
 if(!configured()){check(!process.env.SENDOFF_KEY,'M-Pesa is temporarily unavailable. Try again later.',503);return true}
 check(!p.paymentHold&&!p.testCompleted,'M-Pesa has been paused for this page.',409)
 const verification=await verifyRecipient(p,b)
 if(verification==='fallback')return false
 p.approved=p.recipient
 p.verification=verification
 p.automatic={recipient:p.recipient,number:p.contact.number,verification,shortcode:process.env.DARAJA_SHORTCODE,at:now()}
 p.audit.at(-1).verification=verification
 return true
}
async function verifyRecipient(p,b){
 if(b.phoneFirst!==undefined||b.phoneSecond!==undefined||b.riskAccepted)check(validNumberConfirmation(b.phoneFirst,b.phoneSecond,p.contact.number),'The numbers don’t match. Correct both entries to match the saved number.',400)
 let match
 try{
 match=await lookupB2cRecipient(p.contact.number,{env:{...process.env,DARAJA_ENVIRONMENT:'production'},expectedName:p.contact.name})
 }catch(error){
 check(error.recipientLookupCode!=='number_mismatch','Safaricom returned a different number. Correct the M-Pesa number and try again.',409)
 check(mayUsePayoutNumberFallback(error),'Safaricom could not confirm this recipient. Check their details.',409)
 if(!b.riskAccepted)return 'fallback'
 check(b.riskAccepted===true&&validNumberConfirmation(b.phoneFirst,b.phoneSecond,p.contact.number),'Enter the saved number in +254 format first and 07 or 01 format second. Both must match.',400)
 return 'self_confirmed'
 }

 check(match.verified&&match.nameMatches,'The registered name doesn’t match. Check the name and number.',409)
 return 'provider'
}
async function dispatch(slug,p,revision,b,automatic=false,settings,final=false){
 const {bands,version}=settings||await walletSettings()
 if(final)check(automatic&&finalPayout(p))
 const {amount,topUpMinor}=payoutPlan(balance(p),bands,final)
 if(topUpMinor){
 // Even across multiple settlements, rounding cannot consume other families' funds.
 const fees=p.ledger.reduce((s,r)=>r.status==='Confirmed'&&r.event?s+r.feeMinor:s,0)
 const spent=(p.transfers||[]).reduce((s,t)=>s+(t.status==='Declined'?0:t.topUpMinor||0),0)
 check(Number.isSafeInteger(fees)&&spent+topUpMinor<=fees,'Check previous payout and charge totals',409)
 }
 check(enabled(p)&&b.recipient===p.recipient&&amount>0&&amount===b.amount,'Check recipient and available amount',409)
 check(!(p.transfers||[]).some(heldTransfer),'Reconcile the last transfer first',409)
 let verification
 if(automatic){
 check(authorized(p))
 try{
 verification=await verifyRecipient(p,{})
 // The recipient was already confirmed at setup. An outage alone does
 // not invalidate that authorization. A mismatch always stops automation.
 if(verification==='fallback')verification=p.automatic.verification
 }catch(error){
 if(!error.status)throw error
 delete p.automatic;delete p.approved
 p.audit.push({actor:'M-Pesa',at:now(),from:p.recipient,to:'Paused · recipient check failed'})
 await db(slug,revision,p)
 return {status:'Paused'}
 }
 }else{
 check(!p.automatic,'Automatic payouts are active',409)
 verification=await verifyRecipient(p,b)
 if(verification==='fallback')return {fallback:true}
 }
 const env={...process.env,SENDOFF_ORIGIN:origin},token=nonce()
 const t={final,topUpMinor,bands,version,costMinor:100*b2cFee(amount,bands),automatic,verification,id:id(),slug,recipient:p.recipient,msisdn:p.contact.number.slice(1),amount_minor:amount*100,
 shortcode:env.DARAJA_SHORTCODE,command_id:'BusinessPayment',at:now(),status:'Sending',digest:hash(token)}
 const request=paymentRequest(t,token,env.DARAJA_B2C_SECURITY_CREDENTIAL,env)
 const access=await oauthToken()
 ;(p.transfers??=[]).push(t)
 await db(slug,revision,p)
 let result
 try{result=await submitPayment(request,access,{env})}catch{}
 await mutate(slug,q=>{
 const transfer=q.transfers.find(x=>x.id===t.id)
 Object.assign(transfer,result,{status:result?'Pending':'Review'})
 return true
 })
 return {status:result?'Pending':'Review',id:t.id}
}
async function callback(query,body){
 const {kind,slug,ref,token}=query
 if(slug==='owner')return withdrawalResult(query,body)
 check(isSubdomainSlug(slug)&&typeof token==='string'&&typeof ref==='string')
 const p=(await db(slug))?.payload
 check(p?.production)
 if(kind==='stk'){
 const row=paymentRows(p).find(x=>x.id===ref)
 check(row&&row.digest===hash(token)&&row.checkout&&row.checkout===body.Body?.stkCallback?.CheckoutRequestID)
 await reconcile(slug,row)
 }else{
 check(['result','timeout'].includes(kind))
 await mutate(slug,q=>{
 const t=q.transfers?.find(x=>x.id===ref),r=body.Result
 check(t&&t.digest===hash(token)&&t.conversation_id&&r?.ConversationID===t.conversation_id&&r.OriginatorConversationID===t.originator_id)
 if(!heldTransfer(t))return false
 const update=transferOutcome(t,kind,r)
 if(update.receipt)check(!q.transfers.some(x=>x.receipt===update.receipt))
 Object.assign(t,update)
 return true
 })
 }
 if(kind==='result')await wake(slug)
 return {ResultCode:0,ResultDesc:'Accepted'}
}

export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store')
 try{
 if(req.method==='GET'){
 check(process.env.CRON_SECRET?.length>=32&&req.headers.authorization==='Bearer '+process.env.CRON_SECRET)
 const tariff=await monitorTariffs().catch(()=>['Check failed'])
 const retired=await financeDb('rpc/sendoff_retire',{}).catch(()=>null)
 const recovered=await recover()
 await rewardQueue().catch(()=>console.warn('Referral processing delayed'))
 return res.json({...recovered,tariff,retired})
 }
 check(req.method==='POST'&&req.headers['content-type']?.startsWith('application/json'))
 if(req.query?.kind)return res.json(await callback(req.query,req.body))
 const {action:a,slug:requested,key:provided,...b}=req.body
 let key=provided
 const office=['setReferrals','owner','setPlans','changeWallet','updateRates','setFee','staffAdd','staffRemove','withdrawFees','refreshSettlement','refreshPayouts','checkTariffs','providerCheck','approveAccount','pauseAccount','manualOnly','payout','retryCheck']
 if(a==='ownerAuth'||process.env.SENDOFF_KEY&&office.includes(a)&&(isOwner(key)||!key&&req.headers.cookie?.includes('__Host-sendoff-owner='))){
  const {security}=await import('../owner-security.mjs')
  const result=await security(req,res,financeDb,isOwner(key),a)
  if(a==='ownerAuth')return res.json(result)
  key=signedOwner
 }
 delete b.ownerPassword;delete b.ownerProof;delete b.authCode
 if(a==='setReferrals')return res.json(await ownerRequest(a,key,b))
 if(a==='referralInfo')return res.json({...referralTerms((await policy()).payload),valid:!!await lookupCode(b.code)})
 if(a==='registerReferral'){
  const phone=referralPhone(b.phone)
  const source_hash=hash(now().slice(0,10)+':'+(req.headers['x-vercel-forwarded-for']||req.headers['x-forwarded-for']||req.socket?.remoteAddress))
  const code=await financeDb('rpc/sendoff_register_referrer',{phone,source_hash})
  check(code,'Please try again in an hour',429)
  return res.json({code,...referralTerms((await policy()).payload)})
 }
 if(a==='rates')return res.json({bands:(await walletSettings()).bands})
 if(['setPlans','changeWallet','updateRates','owner','setFee','staffAdd','staffRemove','withdrawFees','refreshSettlement','refreshPayouts','checkTariffs'].includes(a))return res.json(await ownerRequest(a,key,b))
 const slug=['jasper','jasperotienoouma','danielotienoouma'].includes(requested)?'daniel':requested
 check(typeof slug==='string'&&isSubdomainSlug(slug),'Use 3–63 lowercase letters, digits or hyphens',400)
 if(a==='providerCheck'){
 check(isOwner(key)&&configured())
 if(!b.started){await oauthToken();return res.json({authenticated:true})}
 // Read-only lookup for a failed checkout. Never retry a collection or dispatch a payout.
 const record=await db(slug)
 const r=record?.payload?.ledger?.find(x=>x.started===b.started&&x.payment==='Failed'&&x.checkout)
 check(r,'No failed checkout found',404)
 const result=await stk({checkout:r.checkout},await oauthToken())
 check(result.CheckoutRequestID===r.checkout&&result.MerchantRequestID===r.merchant,'Unmatched checkout',409)
 return res.json({code:result.ResultCode,description:String(result.ResultDesc||'').replace(/\d{6,}/g,'[redacted]').slice(0,140)})
 }
 const cookie='manager_'+slug
 const setSession=value=>res.setHeader('Set-Cookie',cookie+'='+value+'; HttpOnly; Path=/; SameSite=Strict; Max-Age='+(value?43200:0)+(/^(localhost|127\.0\.0\.1):/.test(req.headers.host)?'':'; Secure'))
 function issue(p){
 const token=id()
 p.session={digest:hash(token),expires:Date.now()+43200000}
 return token
 }
 if(a==='create'){
 const readable=str(b.name,90,true).normalize('NFD').toLowerCase().replace(/[^a-z]/g,'').slice(0,52)
 check(readable.length>=3&&slug.startsWith(readable)&&/^[a-z]+(-[a-z]+)?$/.test(slug)&&slug!=='daniel','Use the full name, optionally followed by a town',400)
 const salt=id()
 const draft=page(str(b.name,90,true),null)
 draft.production=true
 if(b.photo){check(/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(str(b.photo,650000)));draft.photo=b.photo}
 draft.auth={salt,digest:await derive(b.password,salt)}
 const token=issue(draft)
 draft.story='We gather to remember a life that touched ours in so many ways. Please share a memory, a saying or a moment that still makes you smile. Our family will treasure each one.'
 draft.location=str(b.location||'',100)
 draft.burialAt=kenyaTime(b.burialAt)
 draft.deadline=pledgeDate(draft,b.deadline)
 draft.years=str(b.years||'',80)
 assignTreasurer(draft,b)
 if(b.referral){
  const number=await lookupCode(b.referral)
  if(number&&'+'+number!==draft.contact.number)
   draft.referral={id:id(),code:b.referral,...referralTerms((await policy()).payload)}
 }
 draft.milestone=milestone(b.milestone??5000)
 draft.open=true
 draft.goals.push({id:id(),name:'Funeral expenses',target:money(b.target||250000)})
 if(b.medicalTarget!=null)draft.goals.push(medicalGoal(b.medicalTarget))
 if(!await enableTreasurer(draft,b))return res.json({fallback:true})
 await db(slug,0,draft)
 setSession(token);return res.json({})
 }
 const example=slug==='daniel'
 if(example)check(['read','demoGift'].includes(a),'This fictional example is read-only',403)
 if(a==='demoGift')check(example)
 const stored=example?{payload:demo()}:await db(slug)

 const {payload:p,revision}=stored||{}
 check(p,'Memorial unavailable',404)
 const token=req.headers.cookie?.split(/; */).find(v=>v.startsWith(cookie+'='))?.slice(cookie.length+1)
 const manager=!!(p.production&&token&&p.session?.expires>Date.now()&&p.session.digest===hash(token))
 const legacy=!p.production&&p.chair&&p.chair===hash(key)
 const life=lifetime(p)
 if(a==='preserve'){
 check(manager&&life)
 check(!life.private,'This memorial has retired',409)
 const plans=(await policy()).payload.plans||defaultPlans
 check(Number.isSafeInteger(b.years)&&Object.hasOwn(plans,b.years)&&plans[b.years]===b.amount&&b.end===life.end,'Refresh to see current prices and dates',409)
 check(!(p.renewals||[]).some(pending),'A renewal is already being checked',409)
 const row={id:id(),years:b.years,amount:b.amount,status:'Pending',at:now()}
 ;(p.renewals??=[]).push(row)
 return res.json(await startPayment(slug,p,revision,row,b))
 }
 if(a==='login'||a==='treasurer'){
 check(p.auth&&(a==='login'||manager))
 const auth=p.auth
 if(Date.now()-(auth.start||0)>300000){auth.start=Date.now();auth.failures=0}
 check(auth.failures<8,'Try again after five minutes',429)
 if(await derive(b.password,auth.salt)!==auth.digest){
 auth.failures++;await db(slug,revision,p);check(false,'Incorrect password')
 }
 auth.failures=0
 if(a==='login'){const next=issue(p);await db(slug,revision,p);setSession(next);return res.json({})}
 }
 if(a==='logout'){check(manager);delete p.session;await db(slug,revision,p);setSession('');return res.json({})}
 if(!example&&!p.production)check(['read','manage','ledger'].includes(a),'Archived preview',403)
 if(['approveAccount','pauseAccount','manualOnly','payout','retryCheck'].includes(a)){
 check(isOwner(key)&&p.production&&!p.testCompleted&&configured())
 if(a==='payout'){
 check(b.transferCount===(p.transfers||[]).length,'Transfer history changed. Refresh before paying.',409)
 return res.json(await dispatch(slug,p,revision,b))
 }
 if(a==='retryCheck'){
 const row=paymentRows(p).find(x=>x.id===b.ref&&x.payment)
 check(row);return res.json(await reconcile(slug,row))
 }
 check(p.recipient===b.recipient)
 if(a==='manualOnly'){
 check(authorized(p))
 delete p.automatic
 }else if(a==='approveAccount'){
 delete p.paymentHold
 const verification=await verifyRecipient(p,b)
 if(verification==='fallback')return res.json({fallback:true})
 p.verification=verification
 p.approved=p.recipient
 if(b.automatic===true){
 check(b.transferCount===(p.transfers||[]).length&&b.balance===balance(p),'Balance changed. Refresh before enabling automatic payments.',409)
 p.automatic={recipient:p.recipient,number:p.contact.number,verification,shortcode:process.env.DARAJA_SHORTCODE,at:now()}
 }else delete p.automatic
 }else{p.paymentHold=true;delete p.approved;delete p.automatic}
 p.audit.push({actor:'Platform verification',at:now(),from:p.recipient,to:a==='manualOnly'?'Manual payouts':a==='approveAccount'?p.verification+(p.automatic?' · automatic payouts':' · manual payouts'):'Paused'})
 await db(slug,revision,p)
 if(p.automatic)await wake(slug)
 return res.json({approved:enabled(p)})
 }
 if(a==='checkPayment'){
 const row=p.ledger.find(x=>x.id===b.ref&&x.payment)
 check(row&&(manager||row.request===b.request))
 return res.json(await reconcile(slug,row))
 }
 const visible=p.published&&!life?.private&&!p.hidden.includes('tributes')
 const giving=p.published&&!life?.private&&p.open&&!!(p.recipient||slug==='daniel')
 if(slug==='daniel'){
 if(p.ledger.some(r=>!r.at&&!r.publicName))p.ledger=[...demo().ledger,...p.ledger.filter(r=>r.at)]
 p.photo='/daniel.jpg'
 p.music='lake'
 journey(p)
 p.goals.forEach(g=>g.description=g.legacy?'Equip a young fisher at Dunga Beach with a first set of nets, in the spirit of Jasper’s years of mentoring.':'Help the family cover transport to Dunga, the chapel service and lunch for guests.')
 p.tributes.push({state:'Approved',author:'Peter',text:'He taught me to read the wind before I learned to row. Every apprentice got a place in his boat.'},{state:'Approved',author:'Atieno',text:'I will miss the little whistle that told us he was almost home, and all the stories that came with supper.'})
 }
 if(slug==='daniel'){
 const bill={...medicalGoal(350000),id:'hospital'}
 p.goals.splice(1,0,bill)
 p.ledger.push({id:id(),goal:bill.id,amount:75000,publicName:'Neighbours in South B',status:'Confirmed',event:'sample-hospital'},{id:id(),goal:bill.id,amount:15000,publicName:'The Otieno family',status:'Pledged'})
 for(const [author,text] of [
 ['Wanjiru','Jasper knew every neighbour by name. He even remembered the day my youngest started school.'],
 ['Sam','You taught me to tie a proper knot. I still check it twice, just as you did.'],
 ['Naliaka','Our Wednesday walks will feel different without your stories.'],
 ['Kevin','You showed up at the bus stop at five in the morning so I wouldn’t have to travel alone.'],
 ['Mama Joy','There was always a little extra tea in your pot.'],
 ['Akinyi','I hear your laugh whenever the cousins get together.'],
 ['Otis','You trusted me with the boat before I trusted myself. Thank you.'],
 ['Ruth','I keep the recipe for your fish stew tucked inside my cookbook.'],
 ['Daniel','The first person to welcome me to South B. I will do that for the next neighbour.'],
 ['Nyambura','You made room for my children in the front row at choir practice.'],
 ['Moses','I still have the radio we fixed together one rainy afternoon.'],
 ['Lilian','You taught us to listen until the quietest person in the room had spoken.'],
 ['Ochieng','Every time I mend a net, I remember the patience you had with me.'],
 ['Esther','Rest gently, Uncle. Your chair by the window will always be yours.'],
 ['Kamau','Our morning chess games taught me to slow down and look again.'],
 ['Tom','The drive to Kisumu always went faster with your songs.'],
 ['Faith','Thank you for coming to every school concert, even on the busiest days.'],
 ['Miriam','I will miss the way you whistled as you opened the gate.'],
 ['Ali','My first pay packet came from a job you helped me find. I have never forgotten.'],
 ['Beatrice','When I moved house you arrived with a hammer, a loaf of bread and the whole afternoon to spare.']
 ])p.tributes.push({author,text,state:'Approved'})
 // Demo bids contribute directly to the funeral fund.
 for(const [song,amount,publicName,dedication,artist] of [['Amazing Grace',7500,'Choir & friends','For all those Sunday mornings.'],['Mungu Atukuzwe',4800,'Lakeview neighbours','We still hear you singing in the boat.'],['Malaika',3500,'Auntie Rose','For our evenings on the veranda.','Fadhili William'],['Kuliko Jana',2800,'The cousins','','Sauti Sol'],['Kisumu 100',2500,'Dunga friends','','Suzanna Owiyo'],['It Is Well',1700,'Grace','','Traditional'],['Daima',1500,'Nairobi neighbours','','Eric Wainaina'],['Stand by Me',950,'Ken','','Ben E. King'],['What a Wonderful World',800,'Auma family','','Louis Armstrong']])p.ledger.push({id:id(),goal:p.goals[0].id,artist:artist||(song==='Amazing Grace'?'Traditional':'St. Mark’s Choir'),song,amount,publicName,dedication,status:'Confirmed',event:'sample-'+song})
 for(const [id,name,unit,unitName,target,description,amount] of [['mile','Nairobi to Kisumu',100,'kilometre',35000,'Sponsor a kilometre of the journey home. Invite a friend to cover the next stretch.',12800],['years','A light for every year',250,'year',19500,'Choose a year you spent together. Help light 78 candles for Jasper’s 78 years.',6250]]){p.goals.push({id,name,unit,unitName,target,description});p.ledger.push({id:id+'-gift',goal:id,amount,publicName:'Family friends',status:'Confirmed',event:'sample-'+id})}
 for(const g of [{id:'flowers',name:'Flowers of remembrance',target:15000,unit:1500,unitName:'bouquet',description:'Help the family arrange flowers for the service.'},{id:'bus',name:'Bring the family home',target:40000,unit:1000,unitName:'seat',description:'Sponsor a bus seat from Nairobi to Kisumu.'},{id:'circle',name:'Friends of Dunga',target:50000,unit:500,unitName:'friend',description:'100 friends giving KSh 500 each can cover the family’s travel costs.'},{id:'meal',name:'Share a meal',unitName:'meal',target:30000,unit:300,description:'Sponsor lunch for guests coming to the service.'}])if(!p.goals.some(x=>x.id===g.id))p.goals.push(g)
 }
 if(example){
  showcase(p)
  const songs=p.ledger.filter(r=>r.song)
  const simulated=await showcaseEvents().catch(()=>null)
  check(Array.isArray(simulated),'Sample activity is unavailable. Try again soon.',503)
  for(const r of simulated){
   const track=songs[r.track]
   if(track)Object.assign(r,{song:track.song,artist:track.artist})
   else if(r.track===-1)Object.assign(r,{song:'Guest request',artist:'Demo playlist'})
   p.ledger.push({...r,event:'demo-'+r.id,status:'Confirmed',publicName:'Demo guest'})
  }
  if(a==='demoGift'){
   check(b.day===dayKey()&&uuidPattern.test(b.request)&&p.goals.some(g=>g.id===b.goal),'Refresh the sample and try again.',409)
   const gift={goal:b.goal,amount:money(b.amount)}
   check(gift.amount<=250000,'Choose up to KSh 250,000',400)
   if(b.way)categorize(p,b,gift)
   else if(b.song){
    check(b.goal==='fund')
    gift.track=songs.findIndex(r=>r.song===b.song&&r.artist===b.artist)
   }else if(b.gathering){
    const event=p.events.find(e=>e.id===b.gathering&&e.goal===b.goal)
    check(event);gift.gathering=event.title
   }
   await showcaseEvents(gift,b.request)
   return res.json({simulated:true,day:dayKey(),track:gift.track})
  }
 }
 const deadline=effective(p), closed=!!deadline&&Date.now()>=Date.parse(deadline+'+03:00')
 if(a==='give'&&b.pay===false)check(!closed,'New pledges have closed.',409)
 const requests=p.ledger.filter(r=>r.song&&r.event&&r.status==='Confirmed').reverse()
 const playlist=(all=false)=>{
 const songs=new Map()
 for(const r of requests){
 if(!all&&r.hiddenSong)continue
 const key=JSON.stringify([r.song,r.artist].map(x=>x.trim().replace(/\s+/g,' ').toLowerCase())),s=songs.get(key)||{title:r.song,artist:r.artist,amount:0,bids:0}
 s.amount+=r.amount;s.bids++
 if(!s.dedication&&r.dedication){s.dedication=r.dedication;s.by=r.publicName}
 songs.set(key,s)
 }
 return [...songs.values()].sort((x,y)=>y.amount-x.amount)
 }
 const totals=p.goals.map(g=>({...g,raised:p.ledger.filter(r=>r.goal===g.id&&r.status==='Confirmed').reduce((s,r)=>s+r.amount,0)}))
 for(const g of totals)g.pledged=p.ledger.filter(r=>r.goal===g.id&&r.status==='Pledged').reduce((s,r)=>s+r.amount,0)
 if(a==='read'){
 check(p.published&&!life?.private,'This memorial is private',404)
 const out={example,archived:!p.production&&!example,name:p.name,goals:giving?totals:[],tributes:visible?p.tributes.filter(t=>!t.private&&['Featured','Approved'].includes(t.state)):null}
 if(giving||p.ledger.some(r=>r.way&&r.event)){
  out.ways=buildWays(p)
  if(!giving)out.ways={date:out.ways.date,cards:out.ways.cards.filter(c=>['candle','garden','tree','doves','mosaic'].includes(c.id)&&c.total).map(({id,count,total,target,colors})=>({id,count,total,target,colors}))}
 }
 out.events=p.events||[]
 if(!p.hidden.includes('burial'))out.burialAt=p.burialAt
 out.live=!!(giving&&enabled(p))
 if(!example)out.quote=hash(slug+':'+(await policy()).payload.bps+':'+p.firstPublished)
 out.theme=p.theme
 out.music=p.music
 out.songs=playlist()
 if(giving){
 out.songTotal=requests.reduce((n,r)=>n+r.amount,0)
 out.deadline=deadline
 out.closed=closed
 // Only expose public names and pledge tickets while fundraising is open.
 const list=p.ledger.filter(r=>r.publicName&&(r.status==='Pledged'||(r.event&&r.status==='Confirmed'))).reverse()
 const offset=Number.isSafeInteger(b.offset)&&b.offset>=0?b.offset:0
 out.contributionCount=list.length
 out.contributions=list.slice(offset,offset+12).map(r=>({name:r.publicName,amount:r.amount,goal:r.goal,status:r.status,way:r.way,label:r.label,ticket:r.status==='Pledged'?r.ticket:undefined}))
 }else out.contributions=[]

 for(const k of ['years','location','story','service','burial','directions','programme','updates','stream','photo'])if(!p.hidden.includes(k))out[k]=p[k]
 return res.json(out)
 }
 const role='Website Manager'
 if(a==='manage'){
 check(manager||legacy)
 const {auth,session,team,chair,treasurer,ledger,transfers,pilot,automatic,renewals,referral,...view}=p
 view.ways=buildWays(p)
 return res.json({...view,life,pledgeLimit:pledgeLimit(p),plans:(await policy()).payload.plans||defaultPlans,receipts:renewals?.map(({amount,years,at,payment})=>({amount,years,at,payment})),bands:(await walletSettings()).bands,songs:playlist(),requests:requests.map(({id,song,hiddenSong,dedication})=>({id,song,hiddenSong,dedication})),availableMinor:balance(p),busy:p.transfers?.some(heldTransfer)||false,transferCount:p.transfers?.length||0,automatic:authorized(p),role,archived:!!legacy,effective:deadline,goals:totals})
 }
 if(a==='releaseBalance'){
 check(manager&&authorized(p))
 check(b.transferCount===(p.transfers||[]).length&&b.recipient===p.recipient,'Balance changed. Refresh before releasing.',409)
 return res.json(await dispatch(slug,p,revision,b,true))
 }
 if(a==='ledger'){check(manager||legacy);
 const offset=Number.isSafeInteger(b.offset)&&b.offset>=0?b.offset:0
 const list=['Confirmed','Pledged'].includes(b.filter)?p.ledger.filter(r=>r.status===b.filter):p.ledger
 const batch=b.export?list.slice(offset,offset+250):list.slice(Math.max(0,list.length-offset-12),Math.max(0,list.length-offset))
 return res.json({bps:(await policy()).payload.bps,automatic:authorized(p),transfers:(p.transfers||[]).map(safeTransfer),balance:balance(p),revision,ledgerCount:list.length,fees:p.ledger.reduce((s,r)=>s+(r.feeMinor||0),0),ledger:batch.map(({secret,digest,request,phone,attempts,...row})=>row),audit:p.audit,goals:totals,name:p.name})}

 let result={}
 if(a==='tribute'){
 check(visible&&p.tributes.length<500)
 p.tributes.push({id:id(),author:str(b.author,60,true),text:str(b.text,900,true),letter:!!b.letter,private:b.letter===true&&b.private===true,state:'Pending'})
 }else if(a==='fulfil'){
 check(giving&&enabled(p),'M-Pesa unavailable',409)
 const row=p.ledger.find(r=>r.ticket&&r.ticket===b.ticket&&r.status==='Pledged')
 check(row&&row.secret===hash(b.token))
 return res.json(await startPayment(slug,p,revision,row,b))

 }else if(a==='give'){
 check(giving&&p.goals.some(g=>g.id===b.goal))
 check(b.pay===false||(b.pay===true&&enabled(p)),'M-Pesa unavailable',409)
 const row={id:id(),merchant:id(),at:now(),recipient:p.recipient,goal:b.goal,amount:money(b.amount),note:str(b.note||'',60),status:'Pledged'}
 row.publicName=b.hide===true?'Anonymous':str(b.donor,60,true)
 if(b.way){
  check(b.pay===true&&!b.song&&!b.gathering)
  categorize(p,b,row)
  if(b.message&&visible)row.memory=str(b.message,180)
 }
 if(b.song!==undefined){check(b.goal===p.goals[0].id&&b.pay===true,'Song bids require M-Pesa payment.',400);row.song=str(b.song,90,true);row.artist=str(b.artist,80,true);row.dedication=str(b.dedication||'',120)}
 if(b.gathering){
 const gathering=p.events?.find(e=>e.id===b.gathering&&e.goal===b.goal)
 check(gathering)
 row.gathering=gathering.title
 }

 p.ledger.push(row)
 if(b.pay){row.status='Pending';return res.json(await startPayment(slug,p,revision,row,b))}
 row.ticket=id();result.token=nonce();row.secret=hash(result.token);result.ticket=row.ticket
 result.reference=row.id
 }else{
 check(manager)
 const what={songVisibility:'Updated song visibility',milestone:'Changed payout milestone to KSh '+b.milestone,save:'Edited memorial',deadline:'Changed pledge deadline',publish:'Published memorial',unpublish:'Unpublished memorial',moderate:'Tribute · '+b.state,treasurer:'Changed treasurer',toggle:'Changed fundraising status',goal:'Saved funding goal',event:'Saved gathering',removeEvent:'Removed gathering',logistics:'Updated programme and notices',addMember:'Granted committee access',revoke:'Revoked committee access'}
 what.ways='Updated giving activities'
 ;(p.activity??=[]).unshift({actor:role,role,action:what[a],at:now()})
 p.activity.length=Math.min(200,p.activity.length)
 switch(a){
 case 'songVisibility':{const r=p.ledger.find(x=>x.song&&x.id===b.id);check(r&&typeof b.hide==='boolean');r.hiddenSong=b.hide;break}
 case 'save':
 if('burialAt' in b)p.burialAt=kenyaTime(b.burialAt)
 if(b.theme)p.theme=['lake','grove','dawn'].includes(b.theme)?b.theme:'lake'
 if(b.music)p.music=['lake','bells'].includes(b.music)?b.music:'off'
 if(b.removePhoto)delete p.photo
 for(const k of ['name','years','location','story','service','burial','directions','programme','updates','stream'])p[k]=str(b[k]||'',k==='name'?90:3000,k==='name')
 check(!p.stream||/^https:\/\/[^\s]+$/i.test(p.stream),'Use an HTTPS livestream address',400)
 if(b.photo){check(/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(str(b.photo,650000)));p.photo=b.photo}
 p.hidden=b.hidden.filter(k=>typeof k==='string'&&k.length<20).slice(0,15)
 break
 case 'milestone':p.milestone=milestone(b.milestone);break
 case 'deadline':p.deadline=pledgeDate(p,b.deadline);break
 case 'treasurer':
 check((!balance(p)||(!p.approved&&p.contact?.number==='+'+phoneNumber(b.phone)&&p.contact?.name===b.treasurerName))&&!p.ledger.some(pending)&&!p.transfers?.some(heldTransfer),'Reconcile outstanding funds before changing treasurer',409)
 assignTreasurer(p,b);delete p.approved;delete p.verification;delete p.automatic
 if(!await enableTreasurer(p,b))return res.json({fallback:true})
 for(const r of p.ledger)if(r.status==='Pledged')r.recipient=p.recipient
 break
 case 'ways':p.givingOptions=preferences(b);break
 case 'event':addEvent(p,b);break
 case 'removeEvent':p.events=(p.events||[]).filter(e=>e.id!==b.id);break
 case 'goal':{
 const goal={name:str(b.title,80,true),description:str(b.description||'',300),target:money(b.target),legacy:b.legacy===true}
 goal.unit=b.unit?money(b.unit):0
 goal.unitName=goal.unit?str(b.unitName,32,true):''
 check(goal.unit<=goal.target,'Each sponsorship must fit the target',400)

 if(b.id){
 const old=p.goals.find(g=>g.id===b.id)
 check(old)
 Object.assign(old,goal)
 }else{check(p.goals.length<30);if(b.medical===true)check(!p.goals.some(g=>g.medical),'This fund already exists. Edit the existing goal.',409);p.goals.push({...goal,medical:b.medical===true,id:id()})}
 break
 }
 case 'unpublish':p.published=false;break
 case 'toggle':check(p.open||p.goals.length&&(!p.published||p.recipient),'Approve a goal and recipient first',400);p.open=!p.open;break
 case 'publish':
 check(p.contact&&p.recipient,'Complete treasurer details under Recipient first',400)
 check(!life?.private,'This memorial has retired',409)
 p.firstPublished??=now()
 p.published=true;break
 case 'moderate':{
 const t=p.tributes.find(t=>t.id===b.id)
 check(t&&['Featured','Approved','Hidden'].includes(b.state)&&(!t.private||b.state==='Hidden'))
 t.state=b.state;break
 }
 default:check(false)
 }
 }
 await db(slug,revision,p)
 if(['milestone','treasurer'].includes(a)&&authorized(p))await wake(slug)
 res.json(result)
 }catch(e){res.status(e.status||500).json({error:e.status?e.message:'Unable to process request',...(e.reviewQuote?{reviewQuote:e.reviewQuote}:{})})}
}



