import assert from 'node:assert/strict'
import {security} from './owner-security.mjs'
import {TOTP,Secret} from 'otpauth'
import {randomBytes} from 'node:crypto'
process.env.SENDOFF_AUTH_SECRET=randomBytes(32).toString('hex')
let state={sealed:'',revision:0},cookie='',now=Date.now()
Date.now=()=>now
const db=async(path,data,method)=>{
 if(method==='PATCH'){
  assert(path.endsWith('eq.'+state.revision))
  state=data
 }
 return [state]
}
const call=(operation,b={},legacy=false,action='ownerAuth',origin='https://www.sendoff.site')=>security({headers:{host:'www.sendoff.site',origin,cookie},body:{operation,...b}},{setHeader(k,v){cookie=v.split(';')[0]}},db,legacy,action)
const denied=async p=>assert.rejects(p,e=>[401,403].includes(e.status))
const authorize=(action,authCode,legacy=false)=>call('',{authCode},legacy,action)
const password=randomBytes(22).toString('hex')
await denied(call('begin'))
await denied(call('begin',{},true,'ownerAuth','https://jasper.sendoff.site'))
const {secret,email}=await call('begin',{},true)
const fresh=(s=secret)=>new TOTP({secret:Secret.fromBase32(s)}).generate({timestamp:now+=30000})
const authCode=fresh()
const {codes}=await call('enroll',{password,authCode},true)
assert.equal(codes.length,10)
assert(!state.sealed.includes(secret))
await denied(call('login',{email,password,authCode}))
await denied(call('login',{email:'other@example.org',password,authCode:fresh()}))
await denied(authorize('withdrawFees',fresh(),true))
await call('login',{email,password,authCode:fresh()})
const one=cookie
cookie=''
await denied(authorize('owner',null,true))
await call('login',{email,password,authCode:codes[0]})
await denied(call('login',{email,password,authCode:codes[0]}))
await denied(authorize('withdrawFees',''))
const step=fresh()
assert(await authorize('withdrawFees',step))
await denied(authorize('changeWallet',step))
assert(await authorize('changeWallet',fresh()))
await call('revoke',{authCode:fresh()})
const two=cookie
cookie=one
await denied(authorize('owner'))
cookie=two
assert(await authorize('owner'))
await call('logout')
await denied(authorize('owner'))
const next=randomBytes(20).toString('hex')
await call('reset',{email,password:next,backup:codes[1],authCode:fresh()})
await denied(call('login',{email,password,authCode:fresh()}))
const replacement=await call('replace',{email,password:next,authCode:codes[2]})
const updated=await call('replaceFinish',{authCode:fresh(replacement.secret)})
await denied(call('login',{email,password:next,authCode:codes[3]}))
await call('login',{email,password:next,authCode:updated.codes[0]})
now+=43201000
await denied(authorize('owner'))
console.log('PASS Owner enrollment, session expiry, link retirement, cross-origin denial, replay, recovery, sign-out, withdrawal and wallet checks')
