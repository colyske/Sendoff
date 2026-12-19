const auth=async(operation,data={})=>{
 const response=await fetch('/api/page',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,action:'ownerAuth',operation,key:sessionStorage.sendoffOwner})})
 const x=await response.json()
 if(!response.ok)throw Error(x.error||'Sign-in unavailable.')
 return x
}
const email='<label>Email<input type=email name=email required autocomplete=username></label>'
const password=fresh=>`<label>${fresh?'New password':'Password'}<input name=password type=password required minlength=14 maxlength=128 autocomplete="${fresh?'new':'current'}-password"></label>${fresh?'<small>Use at least 14 characters.</small>':''}`
const code=(backup=false)=>`<label>${backup?'Authenticator or backup code':'Six-digit authenticator code'}<input name=authCode autocomplete=one-time-code ${backup?'maxlength=28':'inputmode=numeric pattern="[0-9]{6}" maxlength=6'} required></label>`
const button=(id,t)=>`<button type=button class=line data-security="${id}">${t}</button>`
const form=(op,body,label)=>`<form data-security="${op}">${body}<button class=solid>${label}</button></form>`
function screen(title,body){
 document.title='Sendoff · '+title
 document.querySelector('#tools').innerHTML=''
 document.querySelector('main').innerHTML=`<section class=lockbox><article><small>Sendoff · Owner</small><h1>${title}</h1>${body}<p role=alert class=error></p></article></section>`
 window.scrollTo(0,0)
}
const back=button('loginPage','Back to sign in')
const home=()=>location.replace('/owner')
export function signIn(){
 screen('Welcome back',form('login',email+password(false)+code(true),'Sign in')+button('passkey','Sign in with a passkey')+button('forgot','Forgot password?')+button('lost','Replace a lost authenticator'))
}
function setup(x,replace=false){
 screen('Connect your authenticator',`<p>${x.email}</p><p>Scan this QR code in Google Authenticator or another authenticator app. On the same phone, copy the setup key instead.</p><img width="215" src="${x.qr}" alt="Authenticator setup QR"><details><summary>Show setup key</summary><code>${x.secret}</code></details>`+
 form(replace?'replaceFinish':'enroll',(replace?'':'<input type=hidden name=email autocomplete=username value="'+x.email+'">'+password(true))+code(),'Verify and get backup codes')+back)
}
function showCodes(codes){
 sessionStorage.removeItem('sendoffOwner')
 screen('Save your backup codes',`<p>Keep these somewhere private away from your phone. Each works once. This is the only time they are shown.</p>
 <pre>${codes.join('\n')}</pre><p>To sign in, wait for a fresh authenticator code. Your first successful sign-in retires the private link.</p>`+button('loginPage','I saved my codes · Sign in'))
}
async function settings(){
 const s=await auth('status')
 if(s.setup&&!s.session)return screen('Set up secure sign-in','<p>Use your email and password on any device. Have an authenticator app ready. You’ll receive ten backup codes.</p>'+button('begin','Start setup')+button('dashboard','Back to dashboard'))
 if(!s.session)return signIn()
 screen('Account security',`<p>${s.remaining} backup codes left · ${s.passkeys} ${s.passkeys===1?'passkey':'passkeys'}</p><p>Use a fresh authenticator code for each change.</p>`+
 form('register',code(),'Add a passkey')+'<p>Use your device’s fingerprint, face recognition or screen lock.</p>'+
 form('codes',code(),'Replace all backup codes')+form('revoke',code(),'Sign out other devices and remove all passkeys')+button('dashboard','Back to dashboard'))
}
async function passkeys(){
 if(!window.PublicKeyCredential)throw Error('Passkeys are unavailable in this browser.')
 if(!window.SimpleWebAuthnBrowser)await new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.src='/passkeys.js';s.onload=resolve;s.onerror=()=>reject(Error('Unable to load passkeys.'));document.head.append(s)
 })
 return window.SimpleWebAuthnBrowser
}
async function handle(op,data){
 if(op==='loginPage')return signIn()
 if(op==='dashboard')return home()
 if(op==='security')return settings()
 if(op==='begin')return setup(await auth('begin'))
 if(op==='forgot')return screen('Reset password',form('reset',email+password(true)+'<label>Unused backup code<input name=backup required></label>'+code(),'Reset and sign out other devices')+'<p>This removes existing passkeys.</p>'+back)
 if(op==='lost')return screen('Replace authenticator','<p>Use one backup code. After verification, all devices and passkeys will be signed out.</p>'+form('replace',email+password(false)+'<label>Unused backup code<input name=authCode required></label>','Connect new authenticator')+back)
 if(op==='replace')return setup(await auth(op,data),true)
 if(op==='register'||op==='passkey'){
  const lib=await passkeys(),register=op==='register'
  const optionsJSON=await auth(register?'register':'passkeyStart',data)
  const response=register?await lib.startRegistration({optionsJSON}):await lib.startAuthentication({optionsJSON})
  await auth(register?'registerFinish':'passkeyFinish',{response,challenge:optionsJSON.challenge})
  if(register)return settings()
 }else{
  const result=await auth(op,data)
  if(result.codes)return showCodes(result.codes)
  if(op==='revoke')return settings()
 }
 sessionStorage.removeItem('sendoffOwner');home()
}
async function run(el,data){
 el.disabled=true
 try{await handle(el.dataset.security,data)}
 catch(err){
  const error=document.querySelector('.lockbox [role=alert]')
  if(error)error.textContent=err.message
  else window.alert(err.message)
 }finally{el.disabled=false}
}
export function init(){
 document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-security]')
  if(b){e.stopImmediatePropagation();run(b,{})}
 },true)
 document.addEventListener('submit',e=>{
  const f=e.target
  if(!f.dataset.security)return
  e.preventDefault();e.stopImmediatePropagation()
  if(f.dataset.busy)return
  f.dataset.busy='1';const controls=[...f.closest('article').querySelectorAll('button')];controls.forEach(x=>x.disabled=true)
  run(f,Object.fromEntries(new FormData(f))).finally(()=>{delete f.dataset.busy;controls.forEach(x=>x.disabled=false)})
 },true)
}
export const logout=()=>auth('logout')
export function confirmOwner(){
 return new Promise((resolve,reject)=>{
  const d=document.createElement('dialog')
  d.innerHTML='<h2>Confirm it’s you</h2><p>Enter a fresh code from your authenticator.</p><form>'+code()+'<button class=solid>Confirm</button><button type=button>Cancel</button></form>'
  document.body.append(d)
  d.querySelector('[type=button]').onclick=()=>d.close()
  d.onsubmit=e=>{e.preventDefault();e.stopPropagation();resolve(d.querySelector('input').value);d.close()}
  d.onclose=()=>{d.remove();reject(Error('Cancelled.'))}
  d.showModal()
 })
}
