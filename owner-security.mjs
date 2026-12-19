import {randomBytes,createHash,createCipheriv,createDecipheriv,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {TOTP,Secret} from 'otpauth'
import QRCode from 'qrcode'
import {generateRegistrationOptions,verifyRegistrationResponse,generateAuthenticationOptions,verifyAuthenticationResponse} from '@simplewebauthn/server'
const email='info.asterazure@gmail.com',rpID='www.sendoff.site',origin='https://'+rpID
const cookie='__Host-sendoff-owner',random=()=>randomBytes(32).toString('hex')
const digest=x=>createHash('sha256').update(x).digest('hex')
const requireOk=(ok,message='Sign in again.',status=403)=>{if(!ok)throw {message,status}}
const derive=(pw,salt)=>promisify(scrypt)(pw,salt,64,{N:65536,r:8,p:2,maxmem:100663296})
function seal(value,key){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv)
 const enc=Buffer.concat([cipher.update(JSON.stringify(value)),cipher.final()])
 return Buffer.concat([iv,cipher.getAuthTag(),enc]).toString('base64')
}
function open(value,key){
 if(!value)return {sessions:[],keys:[]}
 const buf=Buffer.from(value,'base64'),d=createDecipheriv('aes-256-gcm',key,buf.subarray(0,12))
 d.setAuthTag(buf.subarray(12,28))
 return JSON.parse(Buffer.concat([d.update(buf.subarray(28)),d.final()]).toString())
}
const otp=secret=>new TOTP({issuer:'Sendoff',label:email,secret:Secret.fromBase32(secret)})
function totp(s,code){
 if(!/^\d{6}$/.test(code))return false
 const timestamp=Date.now(),delta=otp(s.secret).validate({token:code,timestamp,window:1})
 if(delta===null)return false
 const tick=Math.floor(timestamp/30000)+delta
 if(tick<=(s.tick||0))return false
 s.tick=tick
 return true
}
function backup(s,code){
 const i=s.codes.indexOf(digest(code.replace(/[ -]/g,'').toLowerCase()))
 if(i<0)return false
 s.codes.splice(i,1)
 return true
}
function issue(s){
 const codes=Array.from({length:10},()=>randomBytes(10).toString('hex').match(/.{4}/g).join('-'))
 s.codes=codes.map(c=>digest(c.replaceAll('-','')))
 return codes
}
export const sessionCookie=req=>req.headers.cookie?.split(/; */).find(c=>c.startsWith(cookie+'='))?.slice(cookie.length+1)
export const elevated=new Set(['withdrawFees','changeWallet','payout','approveAccount','staffAdd'])
export async function security(req,res,db,legacy,action){
 const b=req.body,op=action==='ownerAuth'?b.operation:'authorize'
 requireOk(req.headers.host===rpID&&req.headers.origin===origin,'Open www.sendoff.site/owner to sign in.')
 const key=Buffer.from(process.env.SENDOFF_AUTH_SECRET?.trim()||'','hex')
 requireOk(key.length===32,'Owner security unavailable.',503)
 const path='sendoff_owner_security?id=eq.1'
 const [{sealed,revision}]=await db(path,undefined,'GET')
 const s=open(sealed,key),now=Date.now()
 const save=async()=>{
  const rows=await db(path+'&revision=eq.'+revision,{sealed:seal(s,key),revision:revision+1},'PATCH')
  requireOk(rows.length===1,'Another request finished first. Try again.',409)
 }
 const token=sessionCookie(req)
 s.sessions=s.sessions.filter(t=>t.until>now)
 const current=s.sessions.find(t=>t.hash===digest(token||''))
 const set=value=>res.setHeader('Set-Cookie',cookie+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+(value?43200:0))
 const text=x=>typeof x==='string'?x.trim():''
 const code=text(b.authCode)
 const fail=async()=>{
  s.failures=(s.failures||[]).filter(t=>now-t<600000)
  s.failures.push(now);await save()
  requireOk(false,'Check your details or wait for a fresh code.',401)
 }
 const limited=()=>requireOk((s.failures||[]).filter(t=>now-t<600000).length<8,'Too many attempts. Try again in ten minutes.',429)
 const login=async()=>{
  const value=random()
  s.active=true;s.failures=[];delete s.pending
  s.sessions=s.sessions.slice(-9)
  s.sessions.push({hash:digest(value),until:now+43200000})
  await save();set(value);return {signedIn:true}
 }
 if(op==='logout'){
  if(current){s.sessions=s.sessions.filter(t=>t!==current);await save()}
  set('');return {}
 }
 if(op==='authorize'){
  if(legacy&&!s.active&&(!s.password&&!elevated.has(action)||action==='owner'))return true
  requireOk(current,'Sign in with your password or passkey.')
  if(elevated.has(action)){
   limited()
   if(!totp(s,code))return fail()
   s.failures=[];await save()
  }
  return true
 }
 if(op==='status')return {setup:legacy&&!s.password,session:!!current,remaining:current?s.codes.length:undefined,passkeys:current?s.keys.length:undefined}
 const password=typeof b.password==='string'?b.password:''
 const passwordValid=()=>requireOk(password.length>=14&&password.length<=128,'Use 14 to 128 characters.',400)
 const identity=text(b.email).toLowerCase()===email
 if(op==='begin'){
  requireOk(legacy&&!s.password)
  const secret=new Secret({size:20}).base32
  s.pending={secret,expires:now+600000}
  const qr=await QRCode.toDataURL(otp(secret).toString(),{width:240})
  await save();return {secret,qr,email}
 }
 if(op==='enroll'){
  requireOk(legacy&&!s.password&&s.pending?.expires>now,'Restart setup from the private link.')
  passwordValid();limited()
  if(!totp(s.pending,code))return fail()
  s.secret=s.pending.secret;s.tick=s.pending.tick;delete s.pending
  s.salt=random();s.password=(await derive(password,s.salt)).toString('hex')
  const codes=issue(s)
  await save();return {codes}
 }
 if(op==='login'||op==='reset'||op==='replace'){
  limited()
  if(!identity||!s.password||password.length>128)return fail()
  if(op==='reset'){
   passwordValid()
   if(!totp(s,code)||!backup(s,text(b.backup)))return fail()
   s.salt=random();s.password=(await derive(password,s.salt)).toString('hex')
   s.sessions=[];s.keys=[];delete s.recovery
  }else{
   const valid=timingSafeEqual(await derive(password,s.salt),Buffer.from(s.password,'hex'))
   if(!valid)return fail()
   if(op==='replace'){
    if(!backup(s,code))return fail()
    const secret=new Secret({size:20}).base32,recovery=random()
    s.recovery={secret,hash:digest(recovery),expires:now+600000}
    const qr=await QRCode.toDataURL(otp(secret).toString(),{width:240})
    await save();set(recovery);return {qr,secret,email}
   }
   if(!totp(s,code)&&!backup(s,code))return fail()
  }
  return login()
 }
 if(op==='replaceFinish'){
  limited()
  requireOk(s.recovery?.expires>now&&s.recovery.hash===digest(token||''))
  if(!totp(s.recovery,code))return fail()
  s.secret=s.recovery.secret;s.tick=s.recovery.tick;s.sessions=[];s.keys=[]
  delete s.recovery;const codes=issue(s);await save();set('');return {codes}
 }
 if(op==='passkeyStart'){
  requireOk(s.keys.length)
  const options=await generateAuthenticationOptions({rpID,userVerification:'required'})
  s.challenges=[...(s.challenges||[]).filter(x=>x.until>now).slice(-19),{value:options.challenge,until:now+120000}]
  await save();return options
 }
 if(op==='passkeyFinish'){
  const entry=s.keys.find(k=>k.id===b.response?.id)
  const challenge=s.challenges?.find(c=>c.value===b.challenge&&c.until>now)
  requireOk(entry&&challenge)
  const result=await verifyAuthenticationResponse({response:b.response,expectedChallenge:challenge.value,expectedOrigin:origin,expectedRPID:rpID,requireUserVerification:true,credential:{...entry,publicKey:Buffer.from(entry.publicKey,'base64url')}}).catch(()=>null)
  requireOk(result?.verified)
  entry.counter=result.authenticationInfo.newCounter
  s.challenges=s.challenges.filter(c=>c!==challenge)
  return login()
 }
 requireOk(current)
 if(op==='registerFinish'){
  requireOk(current.untilKey>now)
  const result=await verifyRegistrationResponse({response:b.response,expectedChallenge:current.challenge,expectedOrigin:origin,expectedRPID:rpID,requireUserVerification:true}).catch(()=>null)
  requireOk(result?.verified)
  const {id,publicKey,counter}=result.registrationInfo.credential
  requireOk(!s.keys.some(k=>k.id===id))
  s.keys.push({id,publicKey:Buffer.from(publicKey).toString('base64url'),counter})
  delete current.challenge;delete current.untilKey;await save();return {}
 }
 requireOk(['register','revoke','codes'].includes(op));limited()
 if(!totp(s,code))return fail()
 s.failures=[]
 if(op==='register'){
  requireOk(s.keys.length<10,'Remove existing passkeys first.')
  const options=await generateRegistrationOptions({rpID,rpName:'Sendoff',userName:email,userID:Buffer.from(digest(email),'hex'),attestationType:'none',authenticatorSelection:{residentKey:'required',userVerification:'required'},excludeCredentials:s.keys.map(k=>({id:k.id}))})
  current.challenge=options.challenge;current.untilKey=now+120000
  await save();return options
 }
 if(op==='revoke'){s.sessions=[current];s.keys=[];s.challenges=[];delete s.recovery;await save();return {}}
 delete s.recovery;const codes=issue(s);await save();return {codes}
}
