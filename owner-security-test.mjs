import assert from 'node:assert/strict'
import {security} from './owner-security.mjs'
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
const authorize=(action,ownerPassword,legacy=false)=>call('',{ownerPassword},legacy,action)
const password=randomBytes(22).toString('hex')
await denied(call('begin'))
await denied(call('begin',{},true,'ownerAuth','https://jasper.sendoff.site'))
const {email}=await call('begin',{},true)
const {codes}=await call('enroll',{password},true)
assert.equal(codes.length,10)
assert(!state.sealed.includes(password))
await denied(call('enroll',{password},true))
await denied(call('login',{email,password:'wrong'}))
await denied(call('login',{email:'other@example.org',password}))
await denied(authorize('withdrawFees',password,true))
await call('login',{email,password})
const one=cookie
cookie=''
await denied(authorize('owner',null,true))
await call('login',{email,password})
await denied(authorize('withdrawFees',''))
await denied(authorize('changeWallet','wrong'))
assert(await authorize('withdrawFees',password))
assert(await authorize('changeWallet',password))
await denied(call('register',{ownerPassword:'wrong'}))
await call('revoke',{ownerPassword:password})
const two=cookie
cookie=one
await denied(authorize('owner'))
cookie=two
assert(await authorize('owner'))
await call('logout')
await denied(authorize('owner'))
const next=randomBytes(20).toString('hex')
await denied(call('reset',{email,password:next,backup:'wrong'}))
await call('reset',{email,password:next,backup:codes[1]})
await denied(call('reset',{email,password,backup:codes[1]}))
await denied(call('login',{email,password}))
await call('login',{email,password:next})
assert.equal((await call('status')).remaining,9)
await call('codes',{ownerPassword:next})
await denied(call('reset',{email,password,backup:codes[0]}))
now+=43201000
await denied(authorize('owner'))
console.log('PASS password-only Owner login, session expiry, link retirement, origin, single-use recovery, revocation and wallet protection')
