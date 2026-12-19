const auth=async(operation,data={})=>{
 const response=await fetch('/api/page',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,action:'ownerAuth',operation,key:sessionStorage.sendoffOwner})})
 const x=await response.json()
 if(!response.ok)throw Error(x.error||'Sign-in unavailable.')
 return x
}
const email='<label>Email<input type=email name=email required autocomplete=username></label>'
let fieldNumber=0
function passwordField(label,name,fresh=false){
 const id='owner-pw-'+(++fieldNumber)
 return `<div class="passwordField"><label for="${id}">${label}</label><div><input id="${id}" name="${name}" type=password required minlength=${fresh?15:14} maxlength=128 autocomplete="${fresh?'new':'current'}-password" autocapitalize=none spellcheck=false><button type=button class="revealPassword" aria-controls="${id}" aria-label="Show ${label.toLowerCase()}">Show</button></div></div>`
}
const password=fresh=>passwordField(fresh?'New password':'Password','password',fresh)+(fresh?'<small>Use at least 15 characters.</small>'+passwordField('Repeat password','repeat',true):'')
const confirmField=()=>passwordField('Owner password','ownerPassword')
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
 screen('Welcome back',form('login',email+password(false),'Sign in')+button('passkey','Sign in with a passkey')+button('forgot','Forgot password or lost your passkey?'))
}
function setup(x){
 screen('Create your password',`<p>${x.email}</p><p>Use this email and password on any device. You can add a passkey later.</p>`+
 form('enroll','<input type=hidden autocomplete=username name=email value="'+x.email+'">'+password(true),'Save and get backup codes')+button('dashboard','Back to dashboard'))
}
function showCodes(codes){
 sessionStorage.removeItem('sendoffOwner')
 screen('Save your backup codes',`<p>Keep these somewhere private away from your phone. Each works once. This is the only time they are shown.</p>
 <pre>${codes.join('\n')}</pre><p>Your first successful sign-in retires the private link.</p>`+button('loginPage','I saved my codes · Sign in'))
}
async function settings(){
 const s=await auth('status')
 if(s.setup&&!s.session)return screen('Set up secure sign-in','<p>Use your email and password on any device. You’ll receive ten backup codes.</p>'+button('begin','Start setup')+button('dashboard','Back to dashboard'))
 if(!s.session)return signIn()
 screen('Account security',`<p>${s.remaining} backup codes left · ${s.passkeys} ${s.passkeys===1?'passkey':'passkeys'}</p><p>Confirm changes with your password. Once you add a passkey, you’ll also need it for security changes, withdrawals and changing your M-Pesa number. Keep your backup codes safe.</p>`+
 form('register',confirmField(),'Add a passkey')+'<p>Use your fingerprint, face recognition or device screen lock.</p>'+
 form('codes',confirmField(),'Replace all backup codes')+form('revoke',confirmField(),'Sign out other devices and remove all passkeys')+button('dashboard','Back to dashboard'))
}
async function proof(purpose){
 const {options}=await auth('stepStart',{purpose})
 if(!options)return {}
 const lib=await passkeys()
 return {ownerProof:await lib.startAuthentication({optionsJSON:options})}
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
 if(op==='forgot')return screen('Reset password',form('reset',email+'<label>Unused backup code<input name=backup required autocomplete=off maxlength=32></label>'+password(true),'Reset password')+'<p>This uses one backup code, signs out other devices and removes all passkeys.</p>'+back)
 if(['enroll','reset'].includes(op)){
  if(data.password!==data.repeat)throw Error('Passwords do not match.')
  delete data.repeat
 }
 if(['register','codes','revoke'].includes(op))Object.assign(data,await proof(op))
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
  const toggle=e.target.closest('button.revealPassword')
  if(toggle){
   const input=toggle.previousElementSibling
   const visible=input.type==='password'
   input.type=visible?'text':'password'
   toggle.textContent=visible?'Hide':'Show'
   toggle.setAttribute('aria-label',toggle.textContent+' '+input.labels[0].textContent.toLowerCase())
   return
  }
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
export async function confirmOwner(purpose){
 const ownerPassword=await new Promise((resolve,reject)=>{
  const d=document.createElement('dialog')
  d.innerHTML='<h2>Confirm it’s you</h2><form>'+confirmField()+'<button class=solid>Confirm</button><button type=button>Cancel</button></form>'
  document.body.append(d)
  d.querySelector('form > [type=button]').onclick=()=>d.close()
  d.onsubmit=e=>{e.preventDefault();e.stopPropagation();resolve(d.querySelector('input').value);d.close()}
  d.onclose=()=>{d.remove();reject(Error('Cancelled.'))}
  d.showModal()
 })
 return {ownerPassword,...await proof(purpose)}
}
