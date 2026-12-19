import {spotlight,gallery,managerTools,titleFor,shareWay} from './rituals.mjs'
import {art,tone} from './vignettes.mjs'
import {maxTransfer as transfer,b2cFee as fee,standard,validRates} from './tariff.mjs'
let activeBands=standard
const currentBands=()=>p?.bands||activeBands
const maxTransfer=(n,min=10)=>transfer(n,min,currentBands()),b2cFee=n=>fee(n,currentBands())
const $=s=>document.querySelector(s), main=$('main'), dialog=$('dialog'), tools=$('#tools')
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const cash=n=>'KSh '+n.toLocaleString('en-KE')
const hosted=location.hostname.match(/^([a-z0-9-]+)\.sendoff\.site$/)?.[1]
const label=hosted==='www'?'':hosted
const pathName=location.pathname.split('/')[2]
if(hosted && !location.hash && (location.pathname==='/' || location.pathname.startsWith('/m/'))){
 import('./analytics.mjs').then(({inject})=>inject({mode:'production',beforeSend(event){
   if(location.hash)return null
   return {...event,url:'https://www.sendoff.site'+(label||pathName?'/memorial':'/')}
 }})).catch(()=>{})
}
const slug=label||(['daniel','danielotienoouma','jasperotienoouma'].includes(pathName)?'jasper':pathName)||'jasper'
const base=hosted?'https://sendoff.site':location.origin
const link=base==='https://sendoff.site'?'https://'+slug+'.sendoff.site':base+'/m/'+slug
$('.brand').href=base
const [mode,rawKey]=location.hash.slice(1).split('/')
const ownerRoute=location.pathname==='/owner'
let attribution=Promise.resolve()
if(!label&&location.pathname==='/'){
 const url=new URL(location.href),code=url.searchParams.get('r')?.toUpperCase()
 if(code){
  url.searchParams.delete('r')
  history.replaceState(null,'',url)
  if(/^[A-Z0-9]{4}$/.test(code)&&!sessionStorage.sendoffReferral){
   attribution=Promise.resolve().then(()=>api('referralInfo',{code})).then(info=>{
    if(info.valid)sessionStorage.sendoffReferral=code
   }).catch(()=>notice('We could not check the referral link. Please open it again.'))
  }
 }
}
if(ownerRoute&&['owner','staff'].includes(mode)&&rawKey){sessionStorage.sendoffOwner=rawKey;history.replaceState(null,'','/owner')}
const key=ownerRoute?sessionStorage.sendoffOwner:rawKey
let p,tab='Overview',timeout,photo
function notice(t){$('#notice').textContent=t;clearTimeout(timeout);timeout=setTimeout(()=>$('#notice').textContent='',4500)}
let access
async function api(action,data={}){
 if(ownerRoute&&access&&p?.role==='Owner'&&['withdrawFees','changeWallet','payout','approveAccount','staffAdd'].includes(action)){
  data={...data,...await access.confirmOwner(action)}
 }
 const r=await fetch('/api/page',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug,...data,key,action})})
 const x=await r.json()
 if(r.status===409&&x.reviewQuote&&['give','fulfil'].includes(action)){
 p.quote=x.reviewQuote
 throw Error('Payment details updated. No prompt was sent. Check the amount and phone number, then request the prompt again.')
 }
 if(!r.ok)throw Error(x.error)
 return x
}
const btn=(a,t,c='')=>`<button type=button class="${c}" data-a="${a}">${t}</button>`
const input=(k,l,v='',type='text',extra='')=>`<label>${l}<input name="${k}" type="${type}" value="${esc(v)}" ${extra}></label>`
const area=(k,l,v='',extra='')=>`<label>${l}<textarea name="${k}" ${extra}>${esc(v)}</textarea></label>`
const form=(a,body,t)=>`<form id="${a}">${body}<button class=solid>${t}</button></form>`
function modal(title,body){dialog.classList.toggle('creating',title==='Create a memorial');dialog.innerHTML=btn('close','×','close')+`<h2>${title}</h2>`+body;if(!dialog.open)dialog.showModal();dialog.scrollTop=0}
const note='<small class=demo>Demo</small>'
const doves='<img class=doves src="/doves.svg" alt=""><span aria-hidden="true" class="petals">'+Array.from({length:12},(_,i)=>'<i style="left:'+((i*31+5)%98)+'%;animation-delay:-'+(i*3.72)+'s;animation-duration:'+(12+i%5*2)+'s"></i>').join('')+'</span>'
const legal='<a target="_blank" rel="noopener" href="/terms">Terms</a> · <a target="_blank" rel="noopener" href="/privacy">Privacy</a>'
const draftFields=['name','address','years','location','deadline','burialAt','medicalTarget','target','milestone']
function savedDraft(){try{return JSON.parse(sessionStorage.sendoffDraft||'{}')}catch{return {}}}
function remember(f){
 const fields=Object.fromEntries(draftFields.map(k=>[k,f.elements[k].value]))
 try{sessionStorage.sendoffDraft=JSON.stringify(fields)}catch{}
}
function pageControls(group,total){
 const start=(pages[group]||0)*12
 return total>12?'<div class=paging>'+(start?btn('batch:'+group+':-1','← Previous','line'):'<span></span>')+'<span>'+(start+1)+'–'+Math.min(start+12,total)+' of '+total+'</span>'+(start+12<total?btn('batch:'+group+':1','Next →','line'):'<span></span>')+'</div>':''
}
const block=(t,v)=>v?`<h3>${t}</h3><p>${esc(v)}</p>`:''
const prompt=['What did they always say?','What did they teach you?','What will you miss most?']
const icons=['M3 10L12 3L21 10V21H15V14H9V21H3Z','M4 5H20V21H4ZM8 3V7M16 3V7M4 10H20','M12 21L3 12C-2 4 8 0 12 7C16 0 26 4 21 12Z','M3 4H21V17H10L4 21V17H3Z M8 9H16M8 13H13','M4 4H20V20H4ZM8 9H16M8 13H16']
const icon=i=>`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[i]}"/></svg>`
function confirmPhone(f){
 const section=document.createElement('fieldset')
 section.className='confirmPhone'
 section.innerHTML='<legend>Check the number twice</legend><p>Safaricom couldn’t check the registered name. Check with the treasurer first. Both entries must match the number above.</p>'+input('phoneFirst','Start with +254','','tel','required autocomplete=off placeholder="+2547…"')+input('phoneSecond','Repeat starting with 07 or 01','','tel','required autocomplete=off placeholder="07… or 01…"')+'<label class=check><input name=riskAccepted type=checkbox required>I accept that a wrong number could send the family’s money to someone else.</label>'
 f.querySelector('.confirmPhone')?.remove()
 f.lastElementChild.before(section)
 section.scrollIntoView({block:'center'})
 section.querySelector('input').focus({preventScroll:true})
}

const arrow=' <span aria-hidden="true">→</span>'
const svg=(d,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`
const sprig=svg('M3 21Q7 12 20 4M10 12Q4 10 7 4Q11 6 10 12M6 17Q2 17 2 11Q6 12 6 17M14 9Q12 2 22 2Q22 9 14 9M7 16Q12 13 16 18Q10 21 7 16M12 11Q19 9 21 13Q16 16 12 11',26)
const openBook=svg('M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20')
const userIcon=svg('M20 21V19Q20 14 12 14T4 19V21M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7')
const features=[
 [svg('M8 3V7M16 3V7M3 10H21M5 5H19Q21 5 21 7V19Q21 21 19 21H5Q3 21 3 19V7Q3 5 5 5M8 15L11 18L16 13',32),'Create the page','Add their name, a photo and the funeral details. If you’re raising money, set a goal for costs like transport, meals or flowers.'],
 [svg('M8 17H12Q15 17 15 14H11L8 12H3V19L12 22L22 16Q21 14 19 15L14 17M12 11C-1 3 9 0 12 5C15 0 25 3 12 11Z',32),'Share it on WhatsApp','Send one link to family, friends and your committee. Anyone with the link can find the latest details, leave a tribute or, if fundraising is open, pledge or give.'],
 [svg('M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20M5 9L9 10M5 13L9 14M15 10L19 9M15 14L19 13',32),'Keep track of contributions','You can see what’s been pledged and what’s been paid. When your confirmed balance reaches the payout amount you chose, Sendoff automatically sends the money to your treasurer’s M-Pesa. When fundraising is over, you can close it and keep the page as a memorial.']
]
const start=btn('start','Create a memorial'+arrow,'solid')
const showcase=hosted?'https://jasper.sendoff.site/':'/m/jasper'
const committee=btn('home',userIcon+' Manage','committee')
function footer(q){
 const top=btn('top','↑ Back to top','rise')
 return `<footer class=shoreline><div class=container><div class=closing><div><a class=signature href="${base}"><img class="brand-logo" src="/sendoff-logo.webp" alt="Sendoff" width="720" height="221"></a><h2>${q?'In loving memory of<br><em>'+esc(q.name)+'</em>':'Together for the journey.<br><em>Always in our hearts.</em>'}</h2></div><div class=footLinks>${q?btn('Overview','Memorial')+(q.goals.length?btn('Give','Give in their memory'):'')+(!preview?btn('share','Share this page ↗'):''):'<a href="'+showcase+'">Visit Jasper’s memorial ↗</a><a href="#how">How it works</a><a href="#faq">Common questions</a>'}</div></div>
 <div class=footBase><span>Made in Kenya · Aster Azure Ltd</span><div>${legal} · <a href="mailto:info.asterazure@gmail.com">Contact</a></div>${top}</div></div></footer>`
}
function home(){
 document.title='Sendoff · Family memorials in Kenya'
 tools.innerHTML=`<div class=links><a href="#how">How it works</a><a href="${showcase}">Example memorial</a><a href="/blog">Blog</a><a href="#refer">Refer</a><a href="#faq">FAQs</a></div>${committee}${start}${btn('menu',svg('M3 6H21M3 12H21M3 18H21'),'menu')}`
 $('.menu').setAttribute('aria-label','Menu')
 main.innerHTML=`<div class=land><div class=container>
 ${doves}<div class=lead><small>${sprig} For families and funeral committees</small>
 <h1>One page for the funeral <em>and harambee</em></h1>
 <p>With Sendoff, you can share funeral details, raise money through M-Pesa and collect photos and tributes for someone you’ve lost. Share one link in your WhatsApp group so everyone knows where to go.</p>
 <div class=actions>${savedDraft().name?btn('start','Continue your draft →','solid'):start}<a class="line pill" href="#how">See how it works</a></div>
 </div>
 <a class=sample href="${showcase}"><img src="/daniel.jpg" alt=""><div><small>Sample memorial</small><strong>Jasper Otieno Ouma</strong>jasper.sendoff.site</div><span aria-hidden="true">↗</span></a>
 </div></div>
 <div class="container steps" id=how><h2>How it works</h2><ol class=three>${features.map(([s,t,d])=>`<li>${s}<h3>${t}</h3><p>${d}</p></li>`).join('')}</ol>${start}</div>
 <div class=journey><div class=container><div><small>Fictional example</small><h2>See Jasper’s memorial</h2><p>See what friends and family see when they open a Sendoff link. You can try any of these options without making a payment.</p><a class="example-link" href="${showcase}">${openBook} Open the example memorial ${arrow}</a></div><div class=ways>${[['song','♫','Bid on a song','Choose a favourite for the journey'],['meal','◌','Share a meal','Sponsor lunch after the service'],['nets','≈','Pass on his craft','Help an apprentice buy fishing nets']].map(([k,i,t,s])=>`<a href="${showcase}#${k}"><i aria-hidden="true">${i}</i><div><strong>${t}</strong><br>${s}</div><b aria-hidden="true">↗</b></a>`).join('')}</div></div></div>
 <section class=journalInvite><small>The Sendoff Journal</small><h2>A little help with the next step</h2><p>From the first committee meeting to the journey home, find practical guides for your family.</p><a class="pill line" href="/blog">Read the blog ${arrow}</a></section>
 <div class=container id=refer><article class=tint><small>Share Sendoff</small><h2>Know a committee that could use Sendoff?</h2><p>Share your personal link and earn an M-Pesa reward when a new memorial reaches its contribution milestone. Sendoff pays the reward.</p>${btn('refer','Get my referral link →','solid')}</article></div>
 <div class=questions id=faq><div class=container><h2>Questions families ask</h2>${[
 ['What do we need to get started?','Enter the name of the deceased and the committee treasurer’s full names and M-Pesa number. Review the draft and publish when the family agrees. You can add a photo, dates, a livestream or directions later.'],
 ['Who can see our page?','Anyone with the shared link can read it. We ask search engines to leave it out of search results. Keep the Website Manager password private.'],
 ['How does giving work?','Friends and family can make a pledge or contribute via M-Pesa. A pledge is a promise to give. It only counts as paid once M-Pesa confirms the payment. Contributors can choose to hide their names.'],
 ['Can we keep the memorial after the funeral?','Yes. Stop fundraising and hide the programme when you are ready. The first 90 days are free. Before the 90 days end, save a PDF or pay to keep the link for another 1, 3, 5 or 10 years. Otherwise the link retires.']
 ].map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div></div>
 ${footer()}`
 if(['#how','#faq','#refer'].includes(location.hash))$(location.hash).scrollIntoView()
}
const local=location.hostname==='127.0.0.1'||location.hostname==='localhost'
function shareBody(){
 return `<p>Anyone with this link can view the page. We ask search engines to keep it out of results.</p><input readonly aria-label="Memorial link" value="${link}"><div class=actions>${btn('copy','Copy link','solid')}${local?'<span class=fine>Local preview · only on this computer</span>':`<a class="pill line" href="https://wa.me/?text=${encodeURIComponent(p.name+' · '+link)}" target=_blank>WhatsApp ↗</a>`}</div>`
}
function milestoneEstimate(value){
 const n=number(value)
 if(!Number.isSafeInteger(n)||n<10||n>250000)return 'Choose KSh 10 to KSh 250,000.'
 const send=maxTransfer(n*100),cost=send?b2cFee(send):0,carry=n-send-cost
 if(!send)return 'Choose a higher amount to cover the M-Pesa fee.'
 const base=maxTransfer(100000),batch=maxTransfer(500000),saving=base&&batch?5*b2cFee(base)-b2cFee(batch):0
 const tip=saving>0?`Five separate KSh 1,000 payouts cost ${cash(5*b2cFee(base))} in fees. Waiting for KSh 5,000 costs ${cash(b2cFee(batch))}. You save ${cash(saving)}.`:'Waiting for a larger amount can mean fewer fees.'
 return `<b>At ${cash(n)}</b><br>Treasurer gets ${cash(send)} · Fee ${cash(cost)}${carry?'<br>'+cash(carry)+' stays for next time.':''}<p>${tip}</p>`
}
function milestoneFields(n){
 const [limit,first]=currentBands()[0]
 return `<fieldset class=milestone><legend>When should we send the money?</legend><p>When confirmed funds available for payout reach this amount, Sendoff automatically starts an M-Pesa transfer to your treasurer. No withdrawal request is needed. M-Pesa confirms when the money arrives.</p><p>${first===0&&currentBands()[1]?.[1]>0?'M-Pesa sends up to '+cash(limit)+' free. From '+cash(limit+1)+', there’s a fee each time.':'M-Pesa charges depend on the amount sent.'} Bigger payouts can save money by reducing the number of transfers.</p>
 ${amount('milestone','Send when we have (KSh)',n)}
 <div class=actions>${[10,1000,5000,10000].map(x=>btn('pickMilestone:'+x,x===10?'KSh 10 · ASAP':cash(x),'line')).join('')}</div>
 <div class=estimate aria-live=polite>${milestoneEstimate(n)}</div>
 <p class=fine>Choose KSh 10 for quick access, or KSh 5,000 if you can wait. You can ask for the money earlier. When the link expires, we automatically send the remaining balance, rounded up to the next whole shilling. Sendoff covers the rounding.</p></fieldset>`
}
function releasePanel(){
 const amount=maxTransfer(p.availableMinor)
 return `<article><small>Automatic payout milestone</small><h3>${cash(p.milestone||10)}</h3><p>${kes(p.availableMinor)} available after fees and reserved transfers.</p>${btn('editMilestone','Change milestone','line')}${p.automatic&&!p.busy&&amount>0?btn('early','Release balance now','solid'):''}</article>`
}
function setup(){
 if(label)return location.assign(base+'/#create')
 modal('Create a memorial',`<div class=welcomeCreate>${doves}<small>For someone you love</small><h3>Start with their name.</h3></div><p class=fine>Come back in this tab to continue. We only remember memorial details and amounts.</p>`+form('create',input('name','Full name of the deceased','','text','required maxlength=90 placeholder="e.g. Grace Wanjiku"')+input('picture','Portrait (optional)','','file','accept="image/jpeg,image/png,image/webp"')+input('address','Name for the memorial link','','text','pattern="[a-z0-9\\-]{3,63}" required placeholder="gracewanjiku"')+'<div id=addressHelp class=fine>Choose a short name for your link.</div><details><summary>Pledge deadline, burial time & fund details</summary>'+input('years','Life dates','','text','placeholder="1950 – 2026"')+input('location','Town or county')+input('deadline','Pledge deadline in Kenya (optional)','','datetime-local','max="'+draftLimit()+'"')+'<p class=fine>Defaults to 24 hours before burial. You can extend it past burial, up to 90 days from publication.</p>'+input('burialAt','Burial date and time in Kenya (optional)','','datetime-local')+amount('target','Funeral fund target (KSh)',250000,false)+'</details><div class=medicalSetup>'+amount('medicalTarget','Medical bills target (KSh, optional)',0,false)+'<p class=fine>Enter an amount to raise money for hospital bills separately. Leave blank to skip.</p></div>'+treasurerFields()+milestoneFields(5000)+input('password','Website Manager password','','password','required minlength=12 maxlength=128 autocomplete=new-password')+'<p class=fine>Use at least 12 characters. Keep your link name and password safe. Password recovery is not available.</p><p class=fine>By creating a draft, you agree to our '+legal+'.</p>','Create draft'))
 const f=$('#create'),saved=savedDraft()
 api('rates').then(({bands})=>{if(validRates(bands)&&f.isConnected){activeBands=bands;f.querySelector('.milestone').outerHTML=milestoneFields(number(f.elements.milestone.value))}}).catch(()=>{if(f.isConnected)f.querySelector('.estimate').textContent='Current fees unavailable. Please check again later.'})
 for(const k of draftFields)if(typeof saved[k]==='string')f.elements[k].value=saved[k]
 if(saved.address){f.elements.address.dataset.manual='1';$('#addressHelp').textContent=saved.address+'.sendoff.site'}
 f.querySelector('.estimate').innerHTML=milestoneEstimate(f.elements.milestone.value)
 f.addEventListener('input',()=>remember(f))
 if(saved.name)f.insertAdjacentHTML('afterbegin',btn('discard','Clear saved draft','line'))
}
function account(){
 if(label)return location.assign(base+'/m/'+slug+'#manager')
 modal('Website Manager',form('login',input('address','Link name or subdomain',location.pathname==='/'?'':slug,'text','required placeholder="gracewanjiku" autocomplete=username')+input('password','Password','','password','required autocomplete=current-password'),'Sign in'))
}
const amount=(k,l,v,required=true)=>input(k,l,v?Number(v).toLocaleString('en-KE'):'','text',`inputmode=numeric data-money ${required?'required':''} placeholder="0"`)
const number=x=>Number(String(x).replaceAll(',',''))
document.oninput=e=>{
 const el=e.target
 if(el.hasAttribute('data-money'))el.value=el.value.replace(/\D/g,'').slice(0,9).replace(/\B(?=(\d{3})+(?!\d))/g,',')
 if(el.name==='milestone'){el.form.querySelector('.estimate').innerHTML=milestoneEstimate(el.value);return}
 if(el.form?.getAttribute('id')==='setFee')return feeExample()
 if(el.form?.id!=='create')return
 const address=el.form.elements.address
 if(el===address)address.dataset.manual='1'
 if(el.name==='name'&&!address.dataset.manual)address.value=el.value.normalize('NFD').toLowerCase().replace(/[^a-z]/g,'').slice(0,52)
 $('#addressHelp').textContent=address.value?`${address.value}.sendoff.site · proposed address. Add a town after a hyphen if taken.`:'Your link will use their name.'
 remember(el.form)
}
let section='Overview',preview=false,audioCtx,timer
const musicLabel=()=>timer?'Ⅱ Pause music':'♫ Play music'
async function music(){
 if(timer){clearInterval(timer);timer=null;await audioCtx.close()}
 else{
 audioCtx=new AudioContext()
 await audioCtx.resume()
 let n=0
 const notes=p.music==='bells'?[72,76,79,81,79,76,74,67]:[60,67,69,64,62,69,67,64,57,64,67,72,69,64,62,55]
 const play=()=>{
 const o=audioCtx.createOscillator(),g=audioCtx.createGain(),t=audioCtx.currentTime
 o.frequency.value=440*2**((notes[n++%notes.length]-69)/12)
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.07,t+.1);g.gain.exponentialRampToValueAtTime(.0001,t+3)
 o.connect(g).connect(audioCtx.destination);o.start();o.stop(t+3)
 }
 play();timer=setInterval(play,900)
 }
 if($('[data-a=music]'))$('[data-a=music]').textContent=musicLabel()
}
const nav=(tabs,active,prefix='')=>`<nav>${tabs.map((t,i)=>t?btn(prefix+t,icon(i)+t,t===active?'active':''):'').join('')}</nav>`

let openedDemo=false
function songbook(q,edit=false){
 const songs=q.songs||[],can=!edit&&!preview&&(q.live||q.example)
 const total=q.songTotal??songs.reduce((n,s)=>n+s.amount,0)
 const list=paged('playlist',songs,s=>{
 const i=songs.indexOf(s)
 return `<div class=track><i>${String(i+1).padStart(2,'0')}</i><div><b>${esc(s.title)}</b><div class=fine>${esc(s.artist)} · ${s.bids} bid${s.bids===1?'':'s'}</div>${s.dedication?`<details><summary>Dedication</summary><p>“${esc(s.dedication)}” — ${esc(s.by)}</p></details>`:''}${can?shareWay(q,link,'songs',songKey(s),s.title):''}</div><strong>${cash(s.amount)}</strong>${can?btn('bid:'+i,'+ Bid','line'):''}</div>`
 },5)
 const review=edit&&q.requests?.length?'<details><summary>Review dedications</summary>'+paged('dedications',q.requests,r=>'<p>'+esc(r.song)+' · '+esc(r.dedication)+'</p>'+btn('hideSong:'+r.id+':'+(r.hiddenSong?'show':'hide'),r.hiddenSong?'Restore':'Hide entry','line'))+'</details>':''
 return `<article class=songbook id=playlist><div class=deck><i aria-hidden=true></i><div><small>♫ &nbsp; Playlist · ${songs.length} songs</small><h2>Songs we remember</h2></div></div><div class=mix><b>${cash(total)} raised</b>${can?btn('bid','＋ Request song','solid'):!edit&&!preview?'<p class=fine>Song bids need active M-Pesa collections.</p>':''}</div>${list}${review}<p class=footnote>Choose a song or back a favourite. Paid bids move songs up the list and help the funeral fund.</p></article>`
}
function bid(index){
 if(!p.example&&!p.live)return
 const s=p.songs[index],demo=p.example
 modal(s?'Enter a bid':'Request a song',form(demo?'trySong':'give',
 input('goal','',p.goals[0].id,'hidden')+input('song','Song title',s?.title,'text','required maxlength=90 '+(s?'readonly':''))+input('artist','Artist',s?.artist,'text','required maxlength=80 '+(s?'readonly':''))+input('dedication','Dedication (optional)','','text','maxlength=120')+'<div class=actions>'+[100,500,1000].map(n=>btn('preset:'+n,cash(n),'line')).join('')+'</div>'+amount('amount','Bid (KSh)',500)+(demo?'':payFields()+input('donor','Your name','','text','required maxlength=60')+'<label class=check><input type=checkbox name=hide> Hide my name</label><p class=fine>Your name, bid and dedication are public after confirmation unless you hide your name.</p>'),demo?'Demo · Place bid':'Request & pay with M-Pesa'))
}
function trial(id,e){
 const g=p.goals.find(x=>x.id===id)
 if(p.example&&g)modal(esc(e?.title||g.name),form('tryGoal',input('goal','',g.id,'hidden')+input('gathering','',e?.id||'','hidden')+progress(g)+amount('amount','Contribution (KSh)',g.unit||500),'Demo · Contribute'))
}
function goal(g,edit=false){
 return `<article><small>${g.medical?'Medical fund':g.legacy?'Legacy gift':'Funeral fund'}</small><h3>${esc(g.name)}</h3><p>${esc(g.description)}</p>${units(g)}${progress(g)}${edit?btn('editGoal:'+g.id,'Edit goal','line'):p.example?btn('trial:'+g.id,'Try a contribution →','solid'):preview||p.archived||(!p.live&&pledgeClosed())?'':btn('give:'+g.id,p.live?'Pay with M-Pesa':'Make a pledge','solid')}</article>`
}

function payments(q){
 const rows=q.contributions||[]
 if(!rows.length)return ''
 return `<article class=community id=supportList><small>Community support</small><h3>Contributions & pledges</h3>${rows.map(r=>`<div class=payment><div>${esc(r.name)}<div class=fine>${esc(q.goals.find(g=>g.id===r.goal)?.name)}${r.way?' · '+esc(titleFor(r.way))+' · '+esc(r.label):''}</div>${q.live&&r.ticket&&localStorage[pledgeKey(r.ticket)]?btn('fulfil:'+r.ticket,'Pay pledge','line'):''}</div><div class=paymentAmount><b>${cash(r.amount)}</b><div class="${r.status}">${r.status==='Confirmed'?'✓ Confirmed':'Pledged'}</div></div></div>`).join('')}${pageControls('payments',q.contributionCount)}</article>`
}
function progress(g){
 const paid=g.raised,pledged=g.pledged||0,scale=Math.max(g.target,paid+pledged)
 const pct=n=>Number((100*n/g.target).toFixed(1))+'%'
 const metric=(n,label,cls)=>`<div><span class="${cls}">● ${label}</span><b>${cash(n)}</b>${pct(n)} of target</div>`
 return `<div class=treasure><div class=crown>${sprig} ${pct(paid)} received</div><div class=spread><strong>Target ${cash(g.target)}</strong><span class=fine>${paid>=g.target?'Goal reached':cash(g.target-paid)+' still needed'}</span></div><div class=bar aria-hidden=true><i style="width:${100*paid/scale}%"></i><i style="width:${100*pledged/scale}%"></i>${scale>g.target?`<mark style="left:${100*g.target/scale}%"></mark>`:''}</div><div class=metrics>${metric(paid,'Confirmed','Confirmed')}${metric(pledged,'Pledged','Pledged')}</div>${scale>g.target?'<div class=fine>Marker shows the target. Pledges are still outstanding.</div>':''}</div>`
}
function give(id,e,pay=p.live){
 if(p.example)return trial(id,e)
 if(p.archived||preview)return notice('Example only')
 if(!pay&&pledgeClosed())return notice('New pledges are closed')
 const g=p.goals.find(g=>g.id===id)
 modal(esc(p.goals.find(g=>g.id===id).name),(p.live&&!pledgeClosed()?btn((pay?'promise:':'pay:')+id+':'+(e?.id||''),pay?'Make a pledge instead':'Pay now with M-Pesa','line'):'')+form('give',`<input type=hidden name=goal value="${id}"><input type=hidden name=gathering value="${e?.id||''}">${e?`<p>${esc(e.title)}</p>`:units(g)}<div class=actions>${(g.unit?[g.unit,g.unit*2,g.unit*5]:[500,1000,2500]).map(x=>btn('preset:'+x,cash(x),'line')).join('')}</div>`+amount('amount','Amount (KSh)')+(pay?payFields():'<p>This records a pledge only. No payment will be taken.</p>')+input('donor','Your name','','text','required maxlength=60')+'<label class=check><input type=checkbox name=hide> Hide my name</label><div id=privacy class=fine>Your name and amount will appear on this memorial '+(pay?'once confirmed.':'as a pledge.')+'</div>'+input('note','Private reference (optional)','','text','maxlength=60'),pay?'Request M-Pesa prompt':'Record pledge'))
}
const payFields=()=>input('phone','M-Pesa number','','tel','required maxlength=25 autocomplete=tel')+'<p>M-Pesa transactions powered by Aster Azure Ltd.</p><p class=fine>Check the amount in the M-Pesa prompt. M-Pesa charges may apply. Only enter your PIN on your phone.</p>'
const pledgeKey=t=>'pledge:'+slug+':'+t
async function track(ref,request,form){
 const title=dialog.querySelector('h2')?.textContent||'M-Pesa payment'
 modal('M-Pesa payment','<p>Waiting for Safaricom. Check your phone for the M-Pesa prompt. Please don’t request another payment while we check.</p>'+btn('check:'+ref,'Check payment','solid'))
 dialog.querySelector('[data-a^="check:"]').retryForm={form,title}
 for(let i=0;i<10;i++){
 await new Promise(resolve=>setTimeout(resolve,6000))
 if(!dialog.open||!dialog.querySelector('[data-a="check:'+ref+'"]'))return
 try{if(await checkPayment(ref,request))return}catch{notice('Waiting for M-Pesa. Do not pay again.')}
 }
}
async function checkPayment(ref,request){
 const button=dialog.querySelector('[data-a="check:'+ref+'"]')
 if(!button||button.checking)return false
 button.checking=true
 let result
 try{result=await api('checkPayment',{ref,request})}finally{button.checking=false}
 if(!dialog.open||!button.isConnected)return true
 const {payment,resultCode}=result
 if(payment==='Pending'){dialog.querySelector('p').textContent='Still waiting for Safaricom. If no prompt arrives, check payment status here before trying again.';return false}
 if(payment==='Failed'){
 const timeout=resultCode==='1037'
 const {form,title}=button.retryForm
 const message=timeout?'Safaricom couldn’t reach your phone in time (1037). Check the number and your Safaricom signal. Wait a minute before trying again.':'Safaricom reported that the payment did not go through. Check your M-Pesa messages before trying again.'
 modal(timeout?'M-Pesa prompt timed out':'Payment unsuccessful','<p>'+message+'</p>'+btn('close','Close','line')+'<button type=button class=solid id=reviewPayment>Review details</button>')
 $('#reviewPayment').onclick=()=>{
 delete form.dataset.request
 for(const el of form.querySelectorAll('button:not([type=button])'))el.disabled=false
 modal(title,'')
 dialog.append(form)
 }
 return true
 }
 dialog.close();await load()
 if(payment==='Confirmed'){
 const f=button.retryForm.form,w=f.elements.way?.value
 if(w||f.elements.song){
 const id=w||'songs',i=id==='circles'?Number(f.elements.choice.value):id==='songs'?p.songs.findIndex(s=>s.title===f.elements.song.value&&s.artist===f.elements.artist.value):null
 modal('Thank you',giftPic(wayById(id))+'<p>M-Pesa confirmed your contribution.</p>'+shareWay(p,link,id,i,id==='chain'?'I joined the 100 bob chain. Please join me and invite three friends.':undefined)+btn('close','Done','solid'))
 }
 }
 notice(payment==='Confirmed'?'Payment confirmed. Thank you.':payment==='Failed'?'Payment failed or cancelled':'Pending review. Do not pay again.')
 return true
}
function settlement(x){
 if(x.testCompleted)return '<strong>Completed private test</strong>'+transferList(x)
 const amount=maxTransfer(x.balance)
 return '<p>'+esc(x.recipient)+'</p>'+btn('recipientReview:'+x.slug,x.live?'Pause M-Pesa':'Enable automatic payouts','line')+
 (x.automatic?'<p>Automatic payouts on · '+cash(x.balance/100)+' available</p>'+btn('manual:'+x.slug,'Switch to manual payouts','line'):x.live?btn('auto:'+x.slug,'Enable automatic payouts','solid'):'')+
 (x.live&&!x.automatic&&amount>0&&!(x.busy??x.transfers.some(t=>!['Paid','Declined'].includes(t.status)))?btn('transfer:'+x.slug,'Pay treasurer '+cash(amount),'solid'):'')+
 '<div class=fine>Transfer costs are deducted before payout. Balances below KSh 10 carry forward.</div>'
}
function transferList(x){
 const list=[...(x.transfers||[])].reverse()
 return list.length?paged('transfers',list,t=>`<details class=compact><summary><span>${t.final?'Final payout':t.automatic?'Automatic':'Manual'}</span><small>${esc(t.status)}</small><b>${kes(t.amount_minor)}</b></summary><div>${t.at?dateLabel(t.at)+' · ':''}${transferMessage(t)}M-Pesa fee ${kes(t.status==='Declined'?0:t.costMinor)}${t.status!=='Declined'&&t.topUpMinor?' · Sendoff added '+kes(t.topUpMinor):''} · ${esc(t.verification)}<br>${esc(t.receipt||t.conversation_id||t.id)}</div></details>`,12):''
}
document.onchange=e=>{
 const f=e.target.form
 if(f?.id!=='give')return
 const {donor,hide}=f.elements,pledge=!f.elements.phone
 hide.parentElement.hidden=false
 donor.disabled=hide.checked
 donor.required=!hide.checked
 donor.parentElement.hidden=donor.disabled
 $('#privacy').textContent=pledge?(hide.checked?'Your pledge amount will appear publicly under Anonymous.':'Your name and pledge amount will appear publicly. Only confirmed payments count as received.'):hide.checked?'Your amount will appear under Anonymous. Your name won’t be sent.':'Your name and amount will appear on this memorial once confirmed.'
}
let fundTimer
function countdown(q){
 const box=$('#fundClock')
 if(!box||!q.deadline||!q.goals.length)return
 const end=Date.parse(q.deadline+'+03:00')
 function tick(){
 const left=Math.ceil((end-Date.now())/1000)
 if(q.closed||!(left>0)){
 clearInterval(fundTimer)
 box.innerHTML='<strong>New pledges have closed</strong>'

 return
 }
 const vals=[Math.floor(left/86400),Math.floor(left/3600)%24,Math.floor(left/60)%60,left%60]
 if(!box.firstChild)box.innerHTML=`<div>${icon(1)}<div><strong>Pledge deadline</strong><time datetime="${q.deadline}+03:00">${dateLabel(q.deadline)}</time></div></div><div role=timer aria-live=off>${['Days','Hours','Mins','Secs'].map(label=>`<span><b></b>${label}</span>`).join('')}</div>`
 box.querySelectorAll('b').forEach((el,i)=>{const s=String(vals[i]).padStart(2,'0');if(el.textContent!==s)el.textContent=s})
 }
 fundTimer=setInterval(tick,1000);tick()
}

function giveSection(q){
 const ready=!preview&&!q.archived&&(q.live||q.example)
 const events=(q.events||[]).filter(e=>q.goals.some(g=>g.id===e.goal))
 return `<h2>Give in their memory</h2>
 <div class=actions>${!preview?btn((q.example?'trial:':'give:')+q.goals[0].id,'Give directly','solid'):''}${btn('jump:playlist','♫ Song bidding','line')}${btn('jump:familyGoals','All goals & pledges','line')}</div>
 ${spotlight(q,link,ready)}
 <div class=spread><h2>Ways to give</h2>${!preview?btn('freshGifts','Refresh','line'):''}</div>
 <p class=fine>Choose a gift below. Every contribution goes towards one family goal.${q.example?' Demo totals reset at midnight in Kenya.':''}</p>
 ${gallery(q,link,ready)}
 ${songbook(q)}
 <h2 id=familyGoals>Family goals</h2>
 <div class=cards>${q.goals.map((g,i)=>goal(g).replace('<article>','<article id="fund-'+i+'">')).join('')}</div>
 ${events.length?'<h2>Give at a gathering</h2><div class=cards>'+events.map(e=>`<article class=tint><small>${dateLabel(e.when)}</small><h3>${esc(e.title)}</h3><p>${esc(e.venue)}</p>${!preview?btn('eventGive:'+e.id,'Support a gathering','solid'):''}</article>`).join('')+'</div>':''}
 ${payments(q)}`
}
function publicPage(){
 const q=preview?{...p,deadline:p.effective,goals:p.open?p.goals:[],tributes:p.tributes.filter(t=>['Approved','Featured'].includes(t.state))}:p
 if(preview)for(const k of p.hidden)delete q[k]
 document.title=q.name+' · Sendoff'
 tools.innerHTML=preview?btn('back','← Back to dashboard','solid'):(p.example?note:committee)+btn('share','Share ↗','solid')
 const schedule=block('Memorial service',q.service)+block('Burial',[q.burialAt&&!(preview&&p.hidden.includes('burial'))?dateLabel(q.burialAt):'',q.burial].filter(Boolean).join('\n'))+block('Order of service',q.programme)+block('Directions',q.directions)+(q.stream?`<a class="pill line" href="${esc(q.stream)}" target=_blank rel=noopener>Watch livestream ↗</a>`:'')
 const tabs=['Overview',q.goals.length&&'Give',(schedule||q.events?.length)&&'Programme',q.tributes&&'Tributes',q.updates&&'Updates']
 const tribute=t=>`<article class=memory>${t.letter?'<small>Letter to Heaven</small>':''}<div class=byline><strong>${esc(t.author)}</strong>${t.state==='Featured'?'<small>Featured</small>':''}</div>${memoryText(t.text)}</article>`
 const write=preview||p.example||p.archived?'':btn('write',icon(3)+' Leave a tribute','solid')
 const about=`<div>${q.goals.slice(0,1).map(g=>goal(g)).join('')}${q.goals.length?btn('list','Contributions & pledges →','line'):''}${q.story?`<article><small>${sprig} In remembrance</small><h2>Life story</h2><p class=story>${esc(q.story)}</p></article>`:''}${q.goals.length?spotlight(q,link,!preview&&(q.live||q.example)):gallery(q,link,false)}${q.goals.length?btn('Give','Explore all ways to give →','solid'):''}${songbook(q)}${q.tributes?.filter(t=>t.state==='Featured').slice(0,2).map(tribute).join('')||''}${q.updates?`<article><h3>Family updates</h3><p>${esc(q.updates)}</p></article>`:''}</div>`
 const side=`<div>${eventsView(q)}${q.goals.length>1?btn('Give','See all family goals →','line'):''}${schedule?`<article class=tint><small>Funeral programme</small>${block('Memorial service',q.service)}${block('Burial',[q.burialAt&&!(preview&&p.hidden.includes('burial'))?dateLabel(q.burialAt):'',q.burial].filter(Boolean).join('\n'))}${btn('Programme','View programme →','line')}</article>`:''}</div>`
 const body={Overview:`<section>${about}${side}</section>${payments(q)}`,Programme:`${eventsView(q)}<article><h2>Funeral programme</h2>${schedule}</article>`,Give:tab==='Give'?giveSection(q):'',Tributes:`<h2>Tributes</h2>${write}${!preview?btn("letter","Write a letter","line")+btn("book","Remembrance book · PDF","line"):""}<p>Free to post · Reviewed by the family</p>${paged('tributes',q.tributes||[],tribute,20)}`,Updates:`<article><h2>Family updates</h2><p>${esc(q.updates)}</p></article>`}
 main.innerHTML=`<div class="hero ${q.theme||'lake'}">${doves}<div>${q.photo?`<img alt="${esc(q.name)}" src="${q.photo}">`:sprig}<small>In loving memory of</small><h1>${esc(q.name)}</h1><div class=dates>${esc(q.years)}</div>${esc(q.location)}<div class=actions>${q.example?btn('start','Create a memorial →','light'):''}${write}${!preview&&(q.live||q.example)?btn('bid','♫ Bid on a song','solid'):''}${q.goals.length?btn('Give',icon(2)+' Give in their memory','light'):''}</div>${q.music&&q.music!=='off'?btn('music',musicLabel()):''}</div></div>${nav(tabs,tab)}<div id=fundClock></div><div class="wrap ${q.example?'showcase':''}"><div class=flag>${preview?'Family preview · Visitor submissions disabled':q.example?'<span class=pill>Sample memorial</span>'+btn('start','Create your own memorial →','solid createFloat'):q.archived?'Archived fictional preview':q.goals.length&&!q.live?'Pledges only · Treasurer verification pending':''}</div>${body[tab]}</div>`
 main.insertAdjacentHTML('beforeend',footer(q))
 clearInterval(fundTimer);countdown(q)
 clearInterval(viewTimer)
 if(!preview&&q.ways)viewTimer=setInterval(()=>{
 if(dialog.open||document.hidden||preview||p!==q)return
 const day=new Date(Date.now()+10800000).toISOString().slice(0,10)
 if(day!==q.ways.date||q.example||q.ways.cards.some(c=>c.id==='harambee'&&Math.abs(Date.parse(c.when+'+03:00')-Date.now())<7200000)){
  const current=$('details.ritual[open]')?.id,scroll=window.scrollY
  api('read',{offset:(pages.payments||0)*12}).then(data=>{
   if(p!==q||dialog.open||preview)return
   if(day===q.ways.date&&JSON.stringify(data.ways)===JSON.stringify(q.ways)&&data.contributionCount===q.contributionCount)return
   p=data;demoPersonal();publicPage()
   if(current&&document.getElementById(current))document.getElementById(current).open=true
   window.scrollTo(0,scroll)
  }).catch(()=>{})
 }
 },30000)
}
const fields={name:'Full name',years:'Life dates',location:'Town or county',story:'Life story',service:'Service date, time and venue',burial:'Burial venue and directions',programme:'Funeral programme',directions:'Directions',stream:'Livestream URL',updates:'Family updates'}
const hide=k=>`<label class=check><input type=checkbox name=hidden value="${k}" ${p.hidden.includes(k)?'checked':''}> Hide ${k==='stream'?'livestream':k} from visitors</label>`
function editPage(group){
 const groups={Story:['name','years','location','story'],Programme:['service','burial','programme','directions','stream'],Updates:['updates'],Appearance:[],Tributes:[]}
 const keys=groups[group]
 const select=(k,l,choices)=>`<label>${l}<select name="${k}">${Object.entries(choices).map(([value,title])=>`<option value="${value}" ${p[k]===value?'selected':''}>${title}</option>`).join('')}</select></label>`
 const body=keys.map(k=>`<div class=field>${['name','years','location','stream'].includes(k)?input(k,fields[k],p[k],k==='stream'?'url':'text',k==='name'?'required maxlength=90':''):area(k,fields[k],p[k])}${k==='name'?'':hide(k)}</div>`).join('')
 const style=group==='Appearance'?input('picture','Upload a photo of your loved one','','file','accept="image/jpeg,image/png,image/webp"')+'<p class=fine>Optional · JPG, PNG or WebP, up to 15 MB. Sendoff resizes the photo for the web. You can replace or remove it later.</p>'+(p.photo?'<label class=check><input type=checkbox name=removePhoto>Remove current portrait</label>':'')+hide('photo')+select('theme','Cover theme',{lake:'Sunset clouds',dawn:'Warm dawn',grove:'Evergreen'})+select('music','Optional music · plays on request',{off:'No music',lake:'Quiet evening',bells:'Morning bells'}):''
 modal(group,form('save',body+style+(group==='Programme'?input('burialAt','Burial date and time (Kenya)',p.burialAt,'datetime-local')+'<p class=fine>Unless you set a separate deadline, pledges close 24 hours before burial. You can extend the deadline under Fundraising.</p>':'')+(group==='Tributes'?hide('tributes'):'')+btn('close','Cancel','line'),'Save page'))
}
function editGoal(id,kit){
 const g=p.goals.find(x=>x.id===id)||(kit?{name:kit[0],unitName:kit[1],unit:kit[2],target:kit[3],description:kit[4]}:{})
 modal(id?'Edit goal':'Add a goal',form('goal',`<input type=hidden name=id value="${g.id||''}">`+input('title','Goal name',g.name,'text','required maxlength=80 placeholder="Transport, flowers or a family fund"')+amount('target','Target (KSh)',g.target)+area('description','How will it help?',g.description,'maxlength=300')+input('unitName','Optional sponsorship unit',g.unitName,'text','maxlength=32 placeholder="Meal, seat or friend"')+amount('unit','Amount per unit (optional)',g.unit,false)+`<label class=check><input type=checkbox name=legacy ${g.legacy?'checked':''}> Legacy gift in their memory</label>`+btn('close','Cancel','line'),id?'Save goal':'Approve goal'))
}
const available=()=>!p.open?'Off':p.effective&&Date.parse(p.effective+'+03:00')<=Date.now()?'Pledges closed':'On'
const draftLimit=()=>new Date(Date.now()+90*86400000+3*3600000).toISOString().slice(0,16)
function deadlineControl(){
 const limit=p.pledgeLimit||draftLimit()
 const expired=Date.parse(limit+'+03:00')<=Date.now()
 return '<article class=tint><small>Pledge deadline</small><h3>'+(p.effective?dateLabel(p.effective):'No deadline yet')+'</h3><p>'+(expired?'The 90 days for pledges have ended. ': 'You can extend or reopen pledges after burial, up to 90 days from publication. ')+'People can still pay while fundraising is open.</p>'+(expired?'':btn('deadline',p.effective?'Edit deadline':'Set deadline','line'))+'</article>'
}
async function portraitFile(file){
 const b={picture:file}
 if(!['image/jpeg','image/png','image/webp'].includes(b.picture.type))throw Error('Choose a JPG, PNG or WebP photo.')
 if(b.picture.size>15*1024*1024)throw Error('That photo is over 15 MB. Choose a smaller image.')
 const img=await createImageBitmap(b.picture).catch(()=>{throw Error('This photo could not be opened. Try another JPG, PNG or WebP photo.')})
 const canvas=document.createElement('canvas')
 try{
 for(const size of [1400,1050,800,560]){
 const scale=Math.min(1,size/Math.max(img.width,img.height))
 canvas.width=Math.max(1,img.width*scale);canvas.height=Math.max(1,img.height*scale)
 const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)
 ctx.drawImage(img,0,0,canvas.width,canvas.height)
 for(const quality of [.88,.76,.64]){
 const src=canvas.toDataURL('image/jpeg',quality)
 if(src.length<=640000)return src
 }
 }
 throw Error('Choose a smaller photo.')
 }finally{img.close()}
}
document.addEventListener('change',async({target:t})=>{
 if(t.name!=='picture')return
 t.parentElement.querySelector('img')?.remove()
 const file=t.files[0]
 if(!file)return
 try{const img=new Image();img.src=await portraitFile(file);img.alt='Portrait preview';img.style='max-width:100%;max-height:180px;border-radius:16px';if(file===t.files[0])t.after(img)}
 catch(e){t.value='';notice(e.message)}
})
function keepsakeHtml(q){
 const hidden=new Set(q.hidden||[])
 const shown=k=>hidden.has(k)?'':q[k]
 const field=(label,value)=>value?'<section><h2>'+label+'</h2><p>'+esc(value)+'</p></section>':''
 const photo=shown('photo')
 const portrait=q.example&&photo==='/daniel.jpg'?'<img alt="Memorial portrait" src="/daniel.jpg">':typeof photo==='string'&&photo.startsWith('data:image/jpeg;base64,')&&/^[A-Za-z0-9+/=]+$/.test(photo.slice(23))?'<img alt="Memorial portrait" src="'+esc(photo)+'">':''
 const tributes=hidden.has('tributes')?[]:(q.tributes||[]).filter(t=>!t.private&&['Featured','Approved'].includes(t.state))
 const memories=tributes.length?'<section><h2>Tributes &amp; letters</h2>'+tributes.map(t=>'<article><h3>'+(t.letter?'Letter · ':'')+esc(t.author)+'</h3><p>'+esc(t.text)+'</p></article>').join('')+'</section>':''
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(q.name)+' · Memorial keepsake</title><style>@page{margin:16mm}body{margin:2rem auto;padding:0 1rem;max-width:46rem;color:#242d28;background:#fff;font:16px/1.55 Georgia,serif}header{text-align:center}img{display:block;max-width:min(16rem,100%);max-height:19rem;margin:0 auto 1rem}p{white-space:pre-wrap;overflow-wrap:anywhere}h2,h3{break-after:avoid}article{break-inside:avoid}@media print{body{padding:0;margin:0;max-width:none;font-size:11pt}.screen{display:none}}header{border:1px solid #ac9166;padding:9mm;color:#184f47;break-inside:avoid}header p{letter-spacing:.15em}h1{font-size:29pt;line-height:1.15;overflow-wrap:anywhere}img{border-radius:50% 50% 3mm 3mm;border:4px double #ac9166}h2{color:#184f47;border-bottom:1px solid #ac9166;padding-bottom:.4em}article{border-left:2px solid #ac9166;padding-left:1em}button{background:#184f47;color:white;border:none;border-radius:2em;padding:1em 2em}</style><div class="screen"><button type="button" id="print">Print / Save as PDF</button><p>Choose Save as PDF in your browser’s print dialog.</p></div><header>'+portrait+'<p>In loving memory of</p><h1>'+esc(q.name)+'</h1><p>'+esc(shown('years'))+'</p></header>'+field('Life story',shown('story'))+field('Memorial service',shown('service'))+field('Burial',shown('burial'))+field('Funeral programme',shown('programme'))+memories+'</html>'
}
function openKeepsake(){
 if(preview||p.archived)return
 const w=window.open('','_blank')
 if(!w){notice('Allow pop-ups to open your memorial keepsake.');return}
 w.opener=null;w.document.open();w.document.write(keepsakeHtml(p));w.document.close()
 w.document.querySelector('#print').addEventListener('click',()=>w.print())
}
function manage(){clearInterval(fundTimer);
 preview=false

 document.title=p.name+' · Committee'
 tools.innerHTML=btn('home','My pages')+btn('preview','Preview ↗','line')
 if(savedDraft().name)tools.innerHTML+=btn('start','Resume draft','line')
 const total=p.goals.reduce((n,g)=>n+g.raised,0),pending=p.tributes.filter(t=>t.state==='Pending').length
 const publish=p.life?.private?'':p.published?btn('share','Share memorial ↗','solid'):btn('publish','Approve & publish','solid')
 const tasks=[['Story','Name & life story',p.story],['Appearance','Upload a photo, choose a theme or add music',p.photo],['Programme','Funeral programme',p.service||p.programme],['Updates','Family updates',p.updates],['Tributes','Tribute visibility',!p.hidden.includes('tributes')]]
 const overview=`<section><div><article><h3>Memorial details</h3><p>Choose what visitors see. You can add more after publishing.</p>${tasks.map(([k,l,v])=>btn('edit:'+k,`<span>${v?'✓':'＋'}</span> ${l}<b>Edit →</b>`,'row')).join('')}</article>${eventsView(p,true)}</div>
 <div><article class=tint><small>${p.published&&!p.life?.private?'Shared link':'Proposed address'}</small><h3>${p.published&&!p.life?.private?link:slug+'.sendoff.site'}</h3><p>Anyone with the published link can view it. Search indexing is off.</p>${p.published&&!p.life?.private?`<a target=_blank class="pill line" href="${link}">Open shared link ↗</a> ${btn('copy','Copy link')}`:btn('preview','Review draft →','line')}</article>
 <article><h3>Website Manager</h3><p>Sign in with <b>${esc(slug)}</b> and your password. Keep the password private.</p>${!p.archived?btn('keepsake','Print / Save memorial as PDF','line'):''}${btn('exit','Sign out','line')}${p.published?btn('unpublish','Unpublish'):''}</article></div></section>`
 const team=teamView()
 const fund=`<article><div class=spread><h3>Fundraising · ${available()}</h3>${btn('toggle',p.open?'Stop fundraising':'Enable fundraising','line')}</div><p>Closing fundraising keeps the memorial open.</p>${btn('editGoal','Add goal','solid')} ${p.goals.some(g=>g.medical)?'':btn('medicalGoal','＋ Medical bills','line')}</article>${managerTools(p)}${deadlineControl()}${songbook(p,true)}${releasePanel()}${kitButtons()}<div class=cards>${paged('editGoals',p.goals,g=>goal(g,true),4)}</div>`
 const memories=reviews()
 const programme=eventsView(p,true)+'<article><h3>Travel & service</h3>'+btn('edit:Programme','Edit programme','line')+btn('edit:Updates','Edit notices','line')+block('Service',p.service)+block('Burial',p.burialAt?dateLabel(p.burialAt):p.burial)+block('Programme',p.programme)+block('Directions',p.directions)+'</article>'
 const activity='<article><h3>Committee activity</h3>'+(!p.activity?.length?'No changes yet.':paged('activity',p.activity,x=>`<div class=payment><div><strong>${esc(x.action)}</strong><div class=fine>${esc(x.actor)} · ${esc(x.role)} · ${dateLabel(x.at)}</div></div></div>`))+'</article>'
 const summary=numbers([['Confirmed',cash(total),'dash:Ledger'],['Pledged',cash(p.goals.reduce((s,g)=>s+g.pledged,0)),'dash:Fundraising'],['Awaiting review',pending,'dash:Tributes'],['Gatherings',p.events?.length||0,'dash:Programme']])
 const life=p.life,day=s=>new Date(s).toLocaleString('en-GB',{timeZone:'Africa/Nairobi',dateStyle:'long',timeStyle:'short'})
 const timeline=life?(life.private?'<p>This link retired on '+day(life.end)+' EAT. It can no longer be renewed.</p>':'<p>Renew or save a PDF before <strong>'+day(life.end)+' EAT</strong>. Without a confirmed renewal, the link retires then and the address may be reused.</p>'):'<p>Your free 90 days start when you first publish. Renew or save a PDF before the link retires.</p>'
 const reminder=life&&life.days<=30?'<article class=tint><h3>'+(life.private?'Your link has retired':'Your link is due for renewal')+'</h3>'+timeline+btn('dash:Preservation','See options','solid')+'</article>':''
 const preservation='<article><small>Keep the memories</small><h2>Your memorial link</h2>'+timeline+btn('keepsake','Print / Save memorial as PDF','line')+'</article>'+(life&&!life.private?'<article><h3>Extend your link</h3><p>One payment to Aster Azure Ltd. No automatic charges. Extra time starts at the end of your term.</p><div class=actions>'+Object.entries(p.plans).map(([n,price])=>btn('extend:'+n,n+(n==='1'?' year':' years')+' · '+cash(price),'line')).join('')+'</div></article>':'')+(p.receipts||[]).slice().reverse().map(r=>block(day(r.at)+' · '+cash(r.amount),r.years+' yr · '+r.payment)).join('')
 const content={Preservation:preservation,Overview:reminder+summary+overview,Programme:programme,Recipient:team,Fundraising:fund,Tributes:memories,Activity:activity}
 panel(p.name,'Website Manager',managerTabs,section,content[section],`<span class=state>${life?.private?'Retired':p.published?'Published':'Private draft'}</span>`+publish)
}
let rows
const pages={}
function paged(group,items,render,count=6){
 const total=Math.ceil(items.length/count)
 const index=pages[group]=Math.min(pages[group]||0,Math.max(total-1,0))
 return `<div class="paged ${group}" id="page-${group}">${items.slice(index*count,(index+1)*count).map(render).join('')}${total>1?`<div class=paging>${index?btn('page:'+group+':-1','← Previous','line'):'<span></span>'}<span>${index+1} / ${total}</span>${index+1<total?btn('page:'+group+':1','Next →','line'):'<span></span>'}</div>`:''}</div>`
}
const percent=bps=>Number(bps/100).toFixed(2).replace(/\.00$/,'')+'%'
const pledgeClosed=()=>p.closed||!!p.deadline&&Date.now()>=Date.parse(p.deadline+'+03:00')
const labels={Admin:'View memorial status and refresh treasurer payout status',SuperAdmin:'Review platform finances and fee policy, and manage Admins'}
const managerTabs=['Overview','Programme','Recipient','Fundraising','Tributes','Ledger','Activity','Preservation']
const symbols={Overview:0,Programme:1,Recipient:3,Fundraising:2,Tributes:3,Ledger:4,Activity:1,Memorials:4,Finance:2,Staff:3,Fees:4,Audit:1,Updates:3,Events:1,Reports:4,Recipients:1}
function panel(title,role,tabs,current,body,action='',prefix='dash'){
 main.innerHTML=`<div class=control><aside><small>Sendoff · Kenya</small><h3>${role}</h3><div class=rail>${tabs.map(t=>btn(prefix+':'+t,icon(symbols[t]??4)+t,t===current?'selected':'')).join('')}</div></aside><div class=desk><div class=spread><div><small>${role} · ${current}</small><h1>${esc(title)}</h1></div><div class=actions>${action}</div></div>${body}<div class=flag>${p.archived?'Archived example · Read only':''}</div></div></div>`
 $('.rail .selected')?.scrollIntoView({block:'nearest',inline:'nearest'})
}
const numbers=entries=>`<div class=metricsGrid>${entries.map(([label,value,action])=>action?btn(action,`${label}<strong>${value}</strong>`,'metric'):`<div class=metric>${label}<strong>${value}</strong></div>`).join('')}</div>`
function people(team,platform=false){
 const roles=p.role==='Owner'?['Admin','SuperAdmin']:['Admin']
 return `<article><div class=spread><h3>${platform?'Platform access':'Committee access'}</h3>${btn('grant','Add member','solid')}</div>${roles.map(role=>`<p><b>${role}</b> · ${labels[role]}</p>`).join('')}${paged('members',team,m=>`<div class=payment><div>${esc(m.name)}<div class=fine>${m.role} · ${dateLabel(m.at)}</div></div>${roles.includes(m.role)?btn('revokeAsk:'+m.id,'Revoke','line'):''}</div>`)}</article>`
}
function grantForm(){
 const roles=p.role==='Owner'?['Admin','SuperAdmin']:['Admin']
 modal('Add member',form('staffAdd',input('label','Full name','','text','required maxlength=70')+`<label>Access<select name=role>${roles.map(role=>`<option>${role}</option>`).join('')}</select></label>${roles.map(role=>`<p class=fine>${role} · ${labels[role]}</p>`).join('')}<p>Keep the private link with the named person. You can revoke it at any time.</p>`,'Create private link'))
}
let office='Overview',idx=0,filterBy='All',sequence=0
async function reloadPlatform(){
 const version=++sequence
 const data=await api('owner',{section:office,index:idx,filter:filterBy})
 if(version!==sequence)return
 p=data;ownerView()
}
const kes=n=>cash((n||0)/100)
function previewReport(){
 const source=p.liveSnapshot||p.register,rows=[]
 const m={gross:0,collected:0,fees:0,sent:0,payouts:0,held:0,cost:0,reserved:0,withdrawn:0}
 for(const x of source){
 for(const c of x.collections||[]){
 m.gross+=c.amount*100;m.fees+=c.feeMinor;m.collected++
 if(office==='Contributions')rows.push({name:x.name,minor:100*c.amount,fee:c.feeMinor,bps:c.bps,state:c.status,occurred:c.confirmed,reference:c.checkout})
 }
 for(const t of x.transfers||[]){
 if(t.status==='Paid'){m.sent+=t.amount_minor;m.payouts++;m.cost+=t.costMinor||0}else m.held++
 if(office==='Payouts')rows.push({name:x.name,minor:t.amount_minor,recipient:t.recipient,automatic:t.automatic,cost:t.costMinor,state:t.status,occurred:t.completed||t.at,reference:t.receipt||t.id})
 }
 }
 const items=p.register.filter(x=>!x.testCompleted)
 Object.assign(m,{memorials:items.length,published:items.filter(x=>x.published).length,raising:items.filter(x=>x.open&&x.published).length})
 const filtered=office==='Memorials'?items:rows.filter(x=>filterBy==='All'||filterBy===x.state).sort((x,y)=>y.occurred.localeCompare(x.occurred))
 return {metrics:m,records:filtered.slice(idx*20,idx*20+20),total:filtered.length}
}
function pager(total){
 return total>20||idx?`<div class=spread>${idx?btn('browse:-1','← Previous','line'):''}<span>${idx*20+1}–${Math.min(total,idx*20+20)} of ${total}</span>${(idx+1)*20<total?btn('browse:1','Next →','line'):''}</div>`:''
}
function graph(m){
 if(!m.week)return ''
 const max=Math.max(1,...m.week.map(x=>x.gross))
 return `<article><small>Last 7 days · Kenya</small><h3>Confirmed contributions</h3><div class=weekly>${m.week.map(x=>`<div title="${kes(x.gross)}"><b>${x.gross?cash(x.gross/100).slice(4):'0'}</b><i style="height:${Math.max(2,90*x.gross/max)}px"></i>${x.day.slice(8)}/${x.day.slice(5,7)}</div>`).join('')}</div><div class=fine>Amounts in KSh · ${m.todayCount} confirmed today</div></article>`
}
function shortDate(iso){return iso?new Date(iso).toLocaleString('en-GB',{timeZone:'Africa/Nairobi',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):''}
function activityPage(records,total,payout){
 const tabs=payout?['All','Pending','Sending','Review','Paid','Declined']:['All','Confirmed','Pending','Failed','Pledged']
 return `<article><div class=spread><h3>${total} ${payout?'treasurer payouts':'contributions'}</h3>${btn(payout&&p.metrics?'refreshPayouts':'refreshOffice',payout?'Refresh payouts':'Refresh contributions','line')}</div>
 <div class=filters>${tabs.map(x=>btn('state:'+x,x===filterBy?'✓ '+x:x,x===filterBy?'solid':'line')).join('')}</div>
 ${payout?'<p class=fine>Refresh checks recorded status and restarts eligible automatic payouts. Pending and uncertain transfers stay reserved.</p>':''}
 ${records.map(x=>`<details class="compact activityRow"><summary><span>${esc(x.name)}</span><time>${shortDate(x.occurred)}</time><small>${esc(x.state)}</small><b>${x.minor?kes(x.minor):''}</b></summary><div><strong>${esc(x.name)}</strong> · ${dateLabel(x.occurred)}
 ${payout?transferMessage(x):''}${payout&&x.recipient?`<div>${x.automatic?'Automatic':'Manual'} ${esc(x.recipient)}</div>`:''}
 ${x.reference?`<div class=receipt>${payout&&x.state==='Paid'?'M-Pesa receipt':payout?'Conversation ID':'STK checkout ID'} <code>${esc(x.reference)}</code></div>`:''}
 ${x.id&&((payout&&!['Paid','Declined'].includes(x.state))||(!payout&&x.state==='Pending'))?btn('recheck:'+x.id,payout?'Refresh status':'Check with M-Pesa','line'):''}
 ${x.minor?`<div class=fine>${payout?'M-Pesa cost '+kes(x.state==='Declined'?0:x.cost):x.state==='Confirmed'?percent(x.bps)+' fee · '+kes(x.fee)+'<br>Family balance '+kes(x.minor-x.fee):'No fee'}</div>`:''}</div></details>`).join('')||'<p>No matching transactions.</p>'}
 ${pager(total)}</article>`
}
function controlHistory(kind){
 const list=(p.controlLog||[]).filter(x=>x.kind===kind)
 return !list.length?'':'<details><summary>Recent changes</summary>'+list.map(r=>'<p>'+dateLabel(r.at)+' · '+esc(r.evidence)+'</p>'+(kind==='Rates'?rateList(r.after_value):'•••• '+esc(r.before_value)+' → •••• '+esc(r.after_value))).join('')+'</details>'
}
function rateList(rates){
 return rates.map(([top,cost],i)=>'<div class=payment><span>'+cash((rates[i-1]?.[0]||0)+1)+' – '+cash(top)+'</span><b>'+cash(cost)+'</b></div>').join('')
}
function bandRow([limit='',cost='']){
 return '<div class=rateRow>'+input('limit','Up to (KSh)',limit,'number','required min=1 max=250000')+input('cost','Fee (KSh)',cost,'number','required min=0 max=10000')+btn('dropRate','×','line')+'</div>'
}
function transferMessage(x){
 const state=x.status||x.state
 if(!['Review','Cancelled','Declined'].includes(state))return ''
 const reason=x.review_reason||'Check the M-Pesa statement before retrying.'
 return '<p>'+esc(reason)+(x.provider_code!=null?' · M-Pesa code '+esc(x.provider_code):'')+'</p>'
}
function wallet(m,records,total){
 const available=m.fees-m.reserved,max=maxTransfer(available,10)
 let control='<p>Read-only snapshot. Use the hosted Owner dashboard to withdraw.</p>'
 if(p.metrics){
 control='<p>Saved M-Pesa number · '+esc(p.destination)+'</p>'
 if(!m.blocked)control+=btn('walletChange','Change number','line')+controlHistory('Number')
 if(m.blocked)control+='<p>Withdrawal awaiting confirmation. Funds are reserved.</p>'
 else if(available<1000)control+='<p>Minimum withdrawal is KSh 10. Your balance carries forward.</p>'
 else if(!max||!p.destination)control+='<p>No withdrawal available yet.</p>'
 else control+=form('quoteWithdrawal',input('amount','Amount to receive (KSh)',max,'number','min=10 step=1 required max='+max)+'<p class=fine>The M-Pesa charge comes from the available fee balance.</p>','Review withdrawal')
 }
 return `<article class=tint><small>Available to withdraw</small><h2>${kes(available)}</h2>${control}</article>
 ${numbers([['Fees earned',kes(m.fees)],['Owner withdrawals',kes(m.withdrawn)],['Referral rewards',kes(m.rewardPaid||0)],['Transfer costs',kes(m.withdrawalCost)],['Final payout rounding',kes(m.rounding||0)],['On hold',kes(m.reserved-(m.rounding||0)-m.withdrawn-(m.rewardPaid||0)-(m.withdrawalCost||0))]])}
 <article><h3>Withdrawals and rewards</h3>${records.map(x=>`<details class=compact><summary><span>${x.referral?"Referral "+esc(x.referral)+" · ":""}${shortDate(x.completed||x.at)}</span><small>${esc(x.status)}</small><b>${kes(x.amount_minor)}</b></summary><div>${transferMessage(x)}${dateLabel(x.completed||x.at)} · Cost ${kes(['Cancelled','Declined'].includes(x.status)?0:x.cost)}<br>${esc(x.receipt||x.conversation_id||x.id)}</div></details>`).join('')||'No withdrawals yet.'}${pager(total)}</article>`
}
function ownerView(){
 const {bps,changes,role}=p,admin=role==='Admin',owner=role==='Owner'
 const {metrics:m,records,total}=p.metrics?p:previewReport()
 const items=p.metrics?p.register:records
 document.title='Sendoff · '+office
 tools.innerHTML=(owner&&access?'<button data-security=security>Security</button>':'')+btn('refreshOffice','Refresh','line')+btn('logout','Sign out')
 const stats=numbers([['Memorials',m.memorials,'office:Memorials'],['Published',m.published,'office:Memorials'],['Raising funds',m.raising,'office:Memorials'],['Unsettled payouts',m.held,'office:Payouts']])
 const summary=admin?'':`<div class=earnings><div><small>${p.metrics?'M-Pesa · All time':'Read-only snapshot'}</small><h2>Platform fees earned</h2><strong>${kes(m.fees)}</strong>${owner?btn('office:Withdrawals','Withdrawals →','light'):''}</div><div><div>Contributions (${m.collected}) <b>${kes(m.gross)}</b></div><div>Treasurer payouts (${m.payouts}) <b>${kes(m.sent)}</b></div><div>M-Pesa payout costs <b>${kes(m.cost)}</b></div><div>Awaiting settlement <b>${kes(m.gross-m.fees-m.sent-m.cost)}</b></div></div></div>`+numbers([['Today',p.metrics?kes(m.today):'—','office:Contributions'],['Pledges',p.metrics?kes(m.pledged):'—','office:Contributions'],['Platform fee',percent(bps),'office:Fees'],owner?['Fees available',kes(m.fees-m.reserved),'office:Withdrawals']:['Paid payouts',m.payouts,'office:Payouts']])+graph(m)
 const alert=owner&&p.metrics&&(!p.tariffs||p.tariffs.audit?.exceptions||p.tariffs.audit?.error||Date.now()-Date.parse(p.tariffs.at)>36*3600000||p.tariffs.states.some(s=>s!=='Unchanged'&&s!=='First observation'))?btn('office:Fees','Tariff check needs attention →','line'):''
 const views={Overview:alert+summary+stats,Memorials:''}
 if(office==='Memorials')views.Memorials=`<article><h3>Memorial register</h3>${items.map(x=>`<div class=payment><div><strong>${esc(x.name)}</strong><div class=fine>${x.published?'Published':'Draft'} · Fundraising ${x.open?'on':'off'}</div>${owner?settlement(x):''}</div>${x.published?`<a class="line pill" href="/m/${esc(x.slug)}" target=_blank rel=noopener>View ↗</a>`:''}</div>`).join('')||'No memorials yet.'}${pager(total)}</article>`
 if(!admin)views.Contributions=office==='Contributions'?activityPage(records,total,false):''
 views.Payouts=office==='Payouts'?activityPage(records,total,true):''
 if(owner)views.Withdrawals=office==='Withdrawals'?wallet(m,records,total):''
 if(owner&&p.referralTerms){
  const {reward,target}=p.referralTerms
  views.Referrals=office==='Referrals'?`<article><small>One reward per new memorial</small><h2>Referral rewards</h2>${form('setReferrals',input('reward','Reward (KSh, minimum 10)',reward,'number','required min=10 max=250000 step=1')+input('target','Confirmed contributions needed (KSh)',target,'number','required min=11 max=100000000 step=1')+'<p id=refCost></p><p class=fine>Changes apply to new memorials. Pledges and link renewals don’t count. Sendoff covers the reward and M-Pesa charge.</p>','Save settings')}</article>
  <article><h3>Qualified referrals</h3><p class=fine>Queued rewards wait for available fee income. Rewards awaiting confirmation stay reserved. You can withdraw the remaining fees. Check transfers marked Review with M-Pesa before trying again.</p>${records.map(r=>`<details class=compact><summary><span>${esc(r.code)} · •••• ${esc(r.ending)}</span><small>${esc(r.status)}</small><b>${cash(r.reward)}</b></summary><div>${esc(r.slug)} · ${dateLabel(r.qualified)}<br>Threshold ${cash(r.target)} · Charge ${r.cost==null?'—':kes(['Cancelled','Declined'].includes(r.status)?0:r.cost)}<br>${esc(r.receipt||r.conversation_id||r.id||'')}${transferMessage(r)}</div></details>`).join('')||'No referrals have qualified.'}${pager(total)}</article>`:''
 }
 if(!admin){
 views.Staff=people(p.staff,true)
 views.Fees=`<article><small>Kenya · M-Pesa</small><h2>Platform fee · ${percent(bps)}</h2><p>Sendoff takes this share of confirmed contributions.</p>${owner?form('setFee',input('percent','Platform fee (%)',bps/100,'number','min=0 max=100 required step=0.01')+'<p id=quote></p>','Save fee'):'Read only'}</article>`
 if(owner&&p.plans)views.Fees+='<article><h3>Memorial extensions</h3>'+form('setPlans',Object.entries(p.plans).map(([n,v])=>input(n,n+(n==='1'?' year':' years')+' (KSh)',v,'number','required min=1 max=250000')).join(''),'Save prices')+'</article>'
 if(owner&&p.metrics)views.Fees+='<article><h3>Safaricom tariff watch</h3><p>Daily document comparison · 05:00 EAT. Changes require review before rates are updated.</p>'+(p.tariffs?(p.tariffs.audit&&!p.tariffs.audit.error?block('Recorded fee check',p.tariffs.audit.collections+' collections · '+p.tariffs.audit.payouts+' payouts · '+p.tariffs.audit.exceptions+' differences'):'<p>Recorded charge check pending</p>')+block('Last check',dateLabel(p.tariffs.at))+block('B2C tariff',p.tariffs.states[0])+block('Paybill tariff',p.tariffs.states[1]):'<p>First comparison pending.</p>')+btn('checkTariffs','Check now','line')+'</article>'
 if(owner&&p.metrics)views.Fees+='<article><h3>M-Pesa payout fees</h3>'+rateList(p.bands)+btn('editRates','Update M-Pesa fees','solid')+controlHistory('Rates')+'</article>'
 views.Audit=`<article><h3>Fee changes</h3>${changes.length?paged('history',changes,x=>`<p>${percent(x.from)} → ${percent(x.to)} · ${dateLabel(x.at)}</p>`):'No changes'}</article><article><h3>Staff access history</h3>${p.accessLog.length?paged('access',p.accessLog,x=>`<p>${esc(x.label)} · ${x.action} ${x.role} · ${dateLabel(x.at)}</p>`):'No changes'}</article>`
 }
 if(!views[office])office='Overview'
 panel(office==='Overview'?'Platform dashboard':office,role,Object.keys(views),office,views[office],'','office')
 if($('#setFee'))feeExample()
 const settings=$('#setReferrals')
 if(settings){
  settings.oninput=()=>{
   const amount=Number(settings.elements.reward.value),goal=Number(settings.elements.target.value)
   if(!settings.checkValidity())return $('#refCost').textContent=''
   const cost=b2cFee(amount),net=goal*bps/10000-amount-cost
   $('#refCost').textContent='M-Pesa charge '+cash(cost)+'. At this threshold, '+(net<0?'Sendoff covers a shortfall of '+cash(-net):'estimated fees left are '+cash(net))+'.'
  }
  settings.oninput()
 }
}

let ledgerFilter='All'
function ledgerPanel(paid,fees){
 const all=rows.slice(1).reverse(), filtered=all.filter(r=>ledgerFilter==='All'||r[0]===ledgerFilter)
 const totals=numbers([['Confirmed',cash(paid)],['Pledged',cash(p.goals.reduce((s,g)=>s+g.pledged,0))],['Charges',cash(fees)],['Family net',cash(paid-fees)]])
 const report=`<article><h3>Treasurer transfers</h3>${p.automatic?'<p>Automatic payouts on</p>':''}Available ${cash(p.balance/100)}${transferList(p)}</article><article><h3>Goal reconciliation</h3>${p.goals.map(g=>`<div class=payment><div>${esc(g.name)}<div class=fine>${cash(g.raised)} confirmed · ${cash(g.pledged)} pledged</div></div><b>${cash(g.target)} goal</b></div>`).join('')}</article>`
 const recipients=`<article><h3>Recipient history</h3>${paged('audit',p.audit.slice().reverse(),x=>`<p>${dateLabel(x.at)} · ${esc(x.actor)} · ${esc(x.from)} → ${esc(x.to)}</p>`)}</article>`
 const entries=`<article><div class=spread><h3>Transactions</h3>${btn('csv','Export CSV','solid')}</div><p class=fine>Charges of ${percent(p.bps)} on confirmed contributions. Earlier payments may have used a different rate.</p><div class=filters>${['All','Confirmed','Pledged'].map(t=>btn('filter:'+t,t,ledgerFilter===t?'solid':'line')).join('')}</div>${filtered.length?filtered.map(r=>`<details class=compact><summary><span>${esc(r[9]||'Anonymous')}</span><time>${shortDate(r[4])}</time><small>${esc(r[0])}</small><b>${cash(r[1])}</b></summary><div><p>${esc(r[9]||'Anonymous')} · ${esc(r[2])} · ${dateLabel(r[4])}</p>${block('Song',r[15])}${block('Artist',r[16])}${block('Dedication',r[17])}${block('Gathering',r[12])}${block('Private note',r[3])}<p>${esc(r[5])}</p>${r[0]==='Confirmed'?'Charge '+cash(r[10])+' · Net '+cash(r[11]):'No charge yet'}${r[14]==='Pending'?btn('ledgerCheck:'+r[6],'Verify payment','line'):''}</div></details>`).join('')+pageControls('entries',p.ledgerCount):'<p>No matching transactions.</p>'}</article>`

 panel(p.name,'Website Manager',managerTabs,'Ledger',totals+entries+report+recipients)
}
function memoryText(value){
 const text=String(value)
 if(text.length<=185)return '<p>'+esc(text)+'</p>'
 const start=text.slice(0,165).replace(/\s+\S*$/,'')
 return '<details class=moreMemory><summary><span>'+esc(start)+'… </span></summary><p>'+esc(text)+'</p></details>'
}
function reviews(){
 return `<div class=spread><h2>Family review</h2>${btn('refresh','Refresh tributes','line')}</div>${p.tributes.length?paged('reviews',p.tributes.slice().reverse(),t=>`<article class=memory><div class=byline><strong>${esc(t.author)}</strong><small>${t.private?"Private letter":t.letter?"Letter · "+esc(t.state):esc(t.state)}</small></div>${memoryText(t.text)}<div class=reviewTools>${(t.private?[]:['Approved','Featured','Hidden']).map((s,i)=>btn(s+':'+t.id,['Approve','Feature','Hide'][i],'line')).join('')}</div></article>`,20):'<p>New tributes will appear here for approval before visitors can see them.</p>'}`

}
function feeExample(){
 const x=Number($('#setFee input').value)
 $('#quote').textContent=x>=0&&x<=100?`On a KSh 1,000 gift, Sendoff would retain ${cash(Math.round(x*100)/10)} and the family would receive ${cash(1000-Math.round(x*100)/10)}.`:'Enter 0 to 100.'
}
function treasurerFields(c={}){
 return `<fieldset><legend>Committee treasurer</legend>${input('treasurerName','Treasurer’s full names',c.name,'text','required maxlength=100 placeholder="e.g. Mary Akinyi Otieno"')}${input('phone','M-Pesa number',c.number,'tel','required maxlength=25 placeholder="07XX XXX XXX or +254…"')}<div class=fine>We check the name and number with Safaricom before taking payments. If the check is unavailable, enter the number twice. If the name or number doesn’t match, correct it to continue.</div><label class=check><input type=checkbox name=approve required>The family agrees to automatic payouts to this number.</label></fieldset>`
}
function teamView(){
 const c=p.contact
 return `<article><small>Treasurer</small><h3>${esc(c?.name)}</h3><p>${esc(c?.number)}</p><p>Changes require your manager password and appear in the ledger. M-Pesa ${p.approved===p.recipient?p.verification==='provider'?'verified':'self-confirmed':'verification pending'}. ${p.automatic?'Money is sent automatically at your chosen amount.':''}</p>${btn('changeTreasurer','Change treasurer','line')}</article>`
}
function dateLabel(iso){
 return new Date(iso.length===16?iso+'+03:00':iso).toLocaleString('en-KE',{timeZone:'Africa/Nairobi',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'})+' EAT'
}
function editEvent(id){
 const e=p.events?.find(x=>x.id===id)||{}
 modal(id?'Edit gathering':'Add a gathering',form('event',`<input type=hidden name=id value="${id||''}">`+input('title','Event name',e.title,'text','required placeholder="Harambee, vigil or family meeting"')+input('when','Date and time in Kenya',e.when,'datetime-local','required')+input('venue','Venue or meeting point',e.venue,'text','required')+area('details','Message to guests',e.details,'maxlength=400')+`<label>Collect contributions for<select name=goal><option value="">No fundraising for this event</option>${p.goals.map(g=>`<option value="${g.id}" ${e.goal===g.id?'selected':''}>${esc(g.name)}</option>`).join('')}</select></label>`+btn('close','Cancel','line'),'Save gathering'))
}
function eventsView(q,edit=false){
 if(!edit&&!q.events?.length)return ''
 return `<article class=tint><small>Before the funeral</small><h3>Family gatherings</h3>${paged('gatherings',q.events||[],e=>`<div class=gathering><b>${esc(e.title)}</b><p>${dateLabel(e.when)}<br>${esc(e.venue)}</p><p>${esc(e.details)}</p>${edit?btn('event:'+e.id,'Edit','line')+btn('removeEvent:'+e.id,'Remove'):!preview&&q.goals.some(g=>g.id===e.goal)?btn('eventGive:'+e.id,'Support this gathering','solid'):''}</div>`,3)}${edit?btn('event','Add gathering','solid'):''}</article>`
}
const kits={
 lanterns:['A light for every year','candle',250,17500,'Give for a year of their life and help meet the family’s funeral expenses.'],
 mile:['Nairobi to Kisumu','kilometre',100,35000,'Sponsor a kilometre of the journey home. Invite your friends to cover the next stretch.'],
 friends:['100 friends challenge','friend',500,50000,'Invite 100 friends to give KSh 500 each towards funeral costs.'],
 food:['Share a meal','meal',300,30000,'Help serve lunch to family and friends after the burial.'],
 bus:['Bring the family home','seat',1000,40000,'Help cover bus fare for relatives travelling to the funeral.'],
 flowers:['Flowers of remembrance','bouquet',1500,15000,'Help the family arrange flowers for the service.'],
 hearse:['Hearse','',0,35000,'Help with transport to the burial.'],tents:['Tents and chairs','',0,30000,'Shelter and seating for mourners.'],programmes:['Funeral programmes','copy',50,12000,'Help print the order of service.'],coffin:['Coffin','',0,45000,'Support the family’s choice of coffin.'],mortuary:['Mortuary charges','',0,25000,'Help settle the mortuary bill.'],sound:['Public address system','',0,8000,'Sound for the service.'],grave:['Grave preparation','',0,12000,'Help prepare the burial site.']
}
function kitButtons(){
 return `<article class=tint><small>Ways to raise funds</small><h3>Give people a specific way to help</h3><p>Choose a starting idea and edit the amount or target before approval.</p>${Object.entries(kits).map(([k,v])=>btn('kit:'+k,`${v[0]} · ${cash(v[2])}`,'line')).join('')}</article>`
}
function units(g){
 if(!g.unit)return ''
 return `<div class=units>${cash(g.unit)} per ${esc(g.unitName)} · ${Math.floor(g.raised/g.unit)} of ${Math.ceil(g.target/g.unit)} fully funded</div>`
}
function ledger(){
 tools.innerHTML=btn('back','Dashboard')+btn('ledger','Refresh','line')


 rows=[['Status','KES','Goal','Private note','Created UTC','Recipient','Checkout','Event','Confirmed UTC','Contributor','Fee KES','Net KES','Gathering','Rate %','Provider state','Song','Artist','Dedication','Activity','Choice'],...p.ledger.map(ledgerRow)]
 ledgerPanel(p.goals.reduce((n,g)=>n+g.raised,0),p.fees/100)
}
function ledgerRow(r){return [r.status,r.amount,p.goals.find(g=>g.id===r.goal)?.name,r.note,r.at,r.recipient,r.checkout||r.id,r.event,r.confirmed,r.publicName||r.pledger,(r.feeMinor||0)/100,r.status==='Confirmed'?(r.netMinor??r.amount*100)/100:0,r.gathering,(r.bps||0)/100,r.payment,r.song,r.artist,r.dedication,titleFor(r.way),r.label]

}

 async function load(a=['manager','chair'].includes(mode)?'manage':'read'){
 p=await api(a,a==='ledger'?{offset:(pages.entries||0)*12,filter:ledgerFilter}:a==='read'?{offset:(pages.payments||0)*12}:{})
 if(a==='read'){
  demoPersonal()
  if(!p.goals.length&&tab==='Give')tab='Overview'
 }
 ;({manage,ledger,read:publicPage})[a]()
 if(a==='read'&&!openedWay&&mode==='give'&&p.goals.length){
  openedWay=true
  const [,id,i]=location.hash.slice(1).split('/')
  if(id==='songs'&&i)return openWay(id,p.songs.findIndex(s=>songKey(s)===i))
  if(wayById(id))return openWay(id,i!=null&&/^\d+$/.test(i)?Number(i):undefined)
 }
 if(a==='read'&&p.example&&!openedDemo&&['song','meal','nets'].includes(mode)){openedDemo=true;if(mode==='song')return bid();return trial(mode)}
}
function switchTo(name){
 section=name
 if(name==='Ledger')return load('ledger')
 return load('manage')
}
let demoPending,openedWay=false,viewTimer
function songKey(s){return 's'+Array.from(s.title+'|'+s.artist).reduce((n,c)=>(Math.imul(n,31)+c.codePointAt(0))>>>0,0).toString(36)}
function wayById(id){return p.ways?.cards.find(c=>c.id===id)}
function openWay(id,index){
 if(!p.goals.length)return
 tab='Give';publicPage()
 const details=$('#way-'+id)
 if(details)details.open=true
 ;(details||$('#playlist')||$('nav'))?.scrollIntoView({block:'start'})
 if(id==='songs'&&index!=null&&p.songs[index])return bid(index)
 if(index!=null&&wayById(id)?.choices[index])choose(id,index)
}
function giftPic(c){
 return c?`<div class=giftPic style="${tone(c.id)}">${art(c,c.id==='mosaic'?esc(p.photo):'')}</div>`:''
}
function choose(id,i){
 if(preview||(!p.live&&!p.example))return
 const c=wayById(id),[label,n,,goal]=c.choices[i]
 const g=p.goals.find(x=>x.id===(goal||c.goal))
 const value=id==='match'&&!i?Math.min(n,c.remaining):n
 const text=id==='match'&&!i?'Matching is limited to the prepaid amount still available at confirmation. Your gift goes to the family in full even if the match ends.':id==='match'?'This contribution pays the family now. It creates a match for future gifts.':''
 const message=p.tributes&&['candle','garden','tree','doves','years'].includes(id)?input('message','Dedication for family review (optional)','','text','maxlength=180'):''
 modal(titleFor(id),giftPic(c)+`<p>${label==='Give'?'':esc(label)+' · '}Supports ${esc(g.name)}</p>${text?'<p>'+text+'</p>':''}`+
 form(p.example?'tryGoal':'give',input('goal','',g.id,'hidden')+input('way','',id,'hidden')+input('choice','',i,'hidden')+
 (c.flex?amount('amount','Amount (KSh)',value):'<h3>'+cash(value)+'</h3>'+input('amount','',value,'hidden'))+
 (p.example?'<p class=fine>Demo · Only the amount and chosen activity are shared. No real payment.</p>':payFields()+input('donor','Your name','','text','required maxlength=60')+'<label class=check><input type=checkbox name=hide> Hide my name</label><p class=fine>Your name and amount are public after confirmation unless you hide your name.</p>')+message,p.example?'Try M-Pesa':'Request M-Pesa prompt'))
}
function letter(){
 if(preview||!p.tributes)return
 modal('Letters to Heaven',form('sendLetter','<p>Write freely. Giving is optional.</p>'+area('text','Your letter','','required maxlength=900')+input('author','Your name','','text','required maxlength=60')+'<label class=check><input name=private type=checkbox checked> Only the family may read this</label><p class=fine>'+(p.example?'Sample letters stay in this tab only.':'The family reviews public letters before sharing.')+'</p>','Send letter · Free'))
}
function demoPrompt(data){
 const n=number(data.amount)
 if(!Number.isSafeInteger(n)||n<1||n>250000)throw Error('Enter KSh 1 to 250,000')
 if(data.song&&(!data.song.trim()||!data.artist.trim()))throw Error('Enter the song and artist')
 demoPending={...data,amount:n,day:p.ways.date,request:crypto.randomUUID()}
 modal('M-Pesa · Demo',`<div class=simScreen><small>SIMULATED PROMPT</small><strong>${cash(n)}</strong><p>Pay Aster Azure Ltd for Jasper’s memorial?</p><p>${esc(data.song||p.goals.find(g=>g.id===data.goal)?.name)}</p>
 <div class=actions>${btn('approveDemo','Approve · Demo','solid')}${btn('close','Cancel','line')}</div></div><p class=fine>No PIN or phone needed. Demo totals are shared until midnight in Kenya.</p>`)
}
function demoPersonal(){
 if(!p.example)return
 const key='jasperNotes',saved=JSON.parse(sessionStorage.getItem(key)||'{}')
 if(saved.day!==p.ways.date){sessionStorage.removeItem(key);return}
 if(saved.letters)p.tributes.unshift(...saved.letters.filter(t=>!t.private))
 if(saved.songs){
  const group=p.songs.find(s=>s.title==='Guest request')
  for(const song of saved.songs){
   if(group&&group.amount>=song.amount){group.amount-=song.amount;group.bids--}
   p.songs.push(song)
  }
  p.songs=p.songs.filter(s=>s.amount>0).sort((a,b)=>b.amount-a.amount)
 }
}
function rememberSample(entry,kind){
 const saved=JSON.parse(sessionStorage.jasperNotes||'{}')
 saved.day=p.ways.date
 ;(saved[kind]??=[]).unshift(entry)
 sessionStorage.jasperNotes=JSON.stringify(saved)
}
async function approveDemo(){
 const x=demoPending
 if(!x||!p.example)return
 const result=await api('demoGift',{request:x.request,day:x.day,goal:x.goal,way:x.way,choice:x.choice,amount:x.amount,gathering:x.gathering,song:x.song,artist:x.artist})
 demoPending=null
 if(result.track===-1)rememberSample({title:x.song,artist:x.artist,bids:1,amount:x.amount,dedication:x.dedication,by:'You'},'songs')
 if(x.message)rememberSample({author:'You · Demo',text:x.message,state:'Approved'},'letters')
 dialog.close();pages.payments=0;await load('read')
 const id=x.way||(x.song?'songs':'expenses')
 if(x.song)pages.playlist=Math.max(0,Math.floor(p.songs.findIndex(s=>s.title===x.song&&s.artist===x.artist)/5))
 openWay(id)
 modal('Thank you',giftPic(wayById(id))+'<p>Demo · '+cash(x.amount)+' added to '+esc(p.goals.find(g=>g.id===x.goal)?.name)+'.</p>'+shareWay(p,link,id,id==='circles'?x.choice:null,id==='chain'?'I joined the 100 bob chain. Will you invite three friends?':undefined)+btn('close','See progress','solid'))
}
function savePortrait(){
 const img=new Image()
 img.onload=()=>{
  const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#163e36';ctx.fillRect(0,0,1080,1350);ctx.strokeStyle='#e6c88c';ctx.lineWidth=4
  ctx.strokeRect(32,32,1016,1286)
  const side=Math.min(img.width,img.height)
  ctx.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,80,80,920,920)
  ctx.fillStyle='#ffe0a9';ctx.textAlign='center';ctx.font='32px Georgia';ctx.fillText('IN LOVING MEMORY',540,1085)
  ctx.font='64px Georgia';ctx.fillText(p.name,540,1180,950)
  ctx.font='36px Georgia';ctx.fillText(p.years||'',540,1250,920)
  const a=document.createElement('a');a.download='remembrance.png';a.href=canvas.toDataURL();a.click()
 }
 img.src=p.photo
}
async function act(a){
 const [cmd,id,extra]=a.split(':')
 if(cmd==='freshGifts')return load('read')
 if(cmd==='openWay')return openWay(id)
 if(cmd==='choose')return choose(id,Number(extra))
 if(cmd==='letter')return letter()
 if(cmd==='book')return openKeepsake()
 if(cmd==='portrait')return savePortrait()
 if(cmd==='approveDemo')return approveDemo()
 if(cmd==='refer'){
  const {reward,target}=await api('referralInfo')
  return modal('Share Sendoff',form('referPhone','<p>Earn <strong>'+cash(reward)+'</strong> when a new memorial created through your link receives '+cash(target)+' in confirmed M-Pesa contributions. One reward per memorial. You can’t refer yourself as treasurer.</p>'+input('phone','Your M-Pesa number','','tel','required maxlength=25 autocomplete=tel placeholder="0712 345 678"')+'<p class=fine>Check your number. Rewards go directly to it. Enter the same number to get your link again. '+legal+'</p>','Get my link'))
 }
 if(cmd==='copyReferral'){await navigator.clipboard.writeText($('#refLink').textContent);return notice('Link copied')}
 if(cmd==='extend')return modal('Extend for '+id+(id==='1'?' year':' years'),form('preserve','<p>This payment goes to Aster Azure Ltd. It does not count towards the family’s collection.</p><input type=hidden name=years value="'+id+'">'+input('phone','M-Pesa number','','tel','required'),'Pay '+cash(p.plans[id])+' once'))
 if(cmd==='top')return window.scrollTo(0,0)
 if(cmd==='jump')return document.getElementById(id)?.scrollIntoView({block:'start'})
 if(cmd==='discard'){sessionStorage.removeItem('sendoffDraft');dialog.close();return setup()}
 if(cmd==='batch'){pages[id]=Math.max(0,(pages[id]||0)+Number(extra));await load(id==='entries'?'ledger':'read');$(id==='entries'?'.filters':'.payment')?.scrollIntoView({block:'center'});return}
 if(cmd==='bid')return bid(id)
 if(cmd==='trial')return trial(id)
 if(cmd==='hideSong'){await api('songVisibility',{id,hide:extra==='hide'});return load('manage')}
 if(cmd==='editRates')return modal('Update M-Pesa fees',form('rateEdit','<p>Enter Safaricom’s new payout fees in order. The first range starts at KSh 1.</p><div id=bands>'+p.bands.map(bandRow).join('')+'</div>'+btn('addRate','＋ Add range','line')+input('source','Safaricom notice or reference','','text','required minlength=3 maxlength=180'),'Review fees'))
 if(cmd==='addRate')return $('#bands').insertAdjacentHTML('beforeend',bandRow([]))
 if(cmd==='walletChange')return modal('Change withdrawal number',form('walletEdit','<p>Use an M-Pesa number registered in your name. This only changes where your platform fees go.</p>'+input('current','Current number','','tel','required placeholder="07… or 01…"')+input('phoneFirst','New number with +254','','tel','required placeholder="+254…"')+input('phoneSecond','Repeat the new number starting with 0','','tel','required placeholder="07… or 01…"'),'Review number'))
 if(cmd==='applyControl'||cmd==='acceptFallback'){
 const req=dialog.pendingControl
 if(!req)return
 const result=await api(req.action,{...req,confirm:true,riskAccepted:cmd==='acceptFallback'})
 if(result.fallback)return modal('Name check unavailable','<p>Safaricom could not check your name. Both entries match '+esc(req.phoneFirst)+'. If the number is wrong your money could go to someone else.</p>'+btn('close','Cancel','line')+btn('acceptFallback','I accept the risk. Save number','solid'))
 delete dialog.pendingControl;dialog.close();await reloadPlatform();return notice('Saved')
 }
 if(cmd==='checkTariffs'){await api('checkTariffs');await reloadPlatform();return}
 if(cmd==='refreshPayouts'){
 const result=await api('refreshPayouts')
 await reloadPlatform()
 return notice('Payouts refreshed · '+result.checked+' eligible queues checked')
 }
 if(cmd==='pickMilestone'){
 const field=dialog.querySelector('[name=milestone]')
 field.value=id;field.dispatchEvent(new Event('input',{bubbles:true}));return
 }
 if(cmd==='editMilestone')return modal('Payout timing',form('milestone',milestoneFields(p.milestone||10)+'<p>Saving a milestone at or below the available balance can trigger an immediate automatic transfer.</p>','Save milestone'))
 if(cmd==='early'){
 const amount=maxTransfer(p.availableMinor)
 return modal('Release balance now?',block('Approved treasurer',p.recipient)+'<p>Send '+cash(amount)+' with an M-Pesa charge of '+cash(b2cFee(amount))+'. Your milestone stays the same.</p>'+btn('close','Cancel')+btn('earlyConfirm','Send '+cash(amount),'solid'))
 }
 if(cmd==='earlyConfirm'){
 const r=await api('releaseBalance',{recipient:p.recipient,amount:maxTransfer(p.availableMinor),transferCount:p.transferCount})
 dialog.close();await load();return notice('Transfer · '+r.status)
 }
 if(cmd==='ledgerCheck'){await api('checkPayment',{ref:p.ledger.find(r=>r.checkout===id).id});return load('ledger')}
 if(cmd==='check')return checkPayment(id,localStorage['mpesa:'+slug+':'+id])
 if(cmd==='promise'||cmd==='pay')return give(id,p.events?.find(e=>e.id===extra),cmd==='pay')
 if(cmd==='fulfil'){
 const r=p.contributions.find(x=>x.ticket===id)
 return modal('Pay pledged '+cash(r.amount),form('fulfil',input('ticket','',id,'hidden')+payFields(),'Request M-Pesa prompt'))
 }
 if(ownerRoute&&['query','transfer','recipientReview','release','authorize','auto','manual','disableAuto'].includes(cmd)){
 const x=p.register.find(y=>y.slug===id),amount=maxTransfer(x.balance)
 if(cmd==='manual')return modal('Switch to manual payouts?',block(esc(x.name),x.recipient)+'<p>Collections stay open. Transfers already submitted may still complete.</p>'+btn('close','Cancel')+btn('disableAuto:'+id,'Switch to manual','solid'))
 if(cmd==='transfer')return modal('Send '+cash(amount)+' by M-Pesa?',block(esc(x.name),x.recipient)+'<p>M-Pesa cost '+cash(b2cFee(amount))+' · Total debit '+cash(amount+b2cFee(amount))+'</p>'+btn('close','Cancel')+btn('release:'+id,'Send '+cash(amount),'solid'))
 if(cmd==='recipientReview'&&x.live)return modal('Pause M-Pesa?',block(esc(x.name),x.recipient)+'<p>This stops new prompts and payouts. Transfers already submitted may still complete.</p>'+btn('close','Cancel')+btn('authorize:'+id,'Pause','solid'))
 if(cmd==='recipientReview'||cmd==='auto')return modal('Enable automatic payouts?',block(esc(x.name),x.recipient)+'<p>Send the available balance at the family’s chosen milestone after the '+percent(p.bps)+' platform fee. '+(amount?'The current balance of '+cash(x.balance/100)+' will also be queued. ':'')+'No further approval is needed unless the recipient changes or a transfer needs review.</p>'+btn('close','Cancel')+btn('authorize:'+id+':auto','Enable automatic payouts','solid'))
 const r=await api(cmd==='query'?'retryCheck':cmd==='release'?'payout':cmd==='disableAuto'?'manualOnly':extra==='auto'?'approveAccount':'pauseAccount',{slug:id,recipient:x.recipient,transferCount:x.transferCount??x.transfers.length,amount,ref:extra,automatic:extra==='auto',balance:x.balance})
 if(r.fallback){
 const snapshot={slug:id,recipient:x.recipient,transferCount:x.transferCount??x.transfers.length,amount,automatic:extra==='auto',balance:x.balance}
 modal('Safaricom lookup unavailable',block('Saved recipient',x.recipient)+form('fallback',input('phoneFirst','International number (+254…)','','tel','required autocomplete=off')+input('phoneSecond','Local number (07… or 01…)','','tel','required autocomplete=off')+'<label class=check><input name=risk type=checkbox required>I confirm this number belongs to the treasurer. A mistake could send funds to the wrong person.</label>',cmd==='release'?'Send '+cash(amount):'Confirm number and enable automatic payouts'))
 $('#fallback').snapshot=snapshot
 $('#fallback').operation=cmd==='release'?'payout':'approveAccount'
 return
 }
 dialog.close();await reloadPlatform();notice(r.status||r.payment||'Updated');return
 }
 if(cmd==='exit'){await api('logout');return location.replace('/')}
 if(cmd==='office'||cmd==='state'||cmd==='browse'||cmd==='refreshOffice'){
 if(cmd==='office'){office=id;idx=0;filterBy='All'}
 if(cmd==='state'){filterBy=id;idx=0}
 if(cmd==='browse')idx=Math.max(0,idx+Number(id))
 await reloadPlatform()
 if(cmd==='refreshOffice')notice('Updated '+new Date().toLocaleTimeString('en-KE'))
 return
 }
 if(cmd==='recheck'){
 const row=p.records.find(x=>x.id===id)
 const r=await api('refreshSettlement',{memorial:row.slug,ref:id,collection:office==='Contributions'})
 await reloadPlatform();notice(r.status||r.payment||'Updated');return
 }
 if(cmd==='sendFees'){
 const quote=dialog.withdrawal
 if(!quote)return
 const r=await api('withdrawFees',quote)
 dialog.withdrawal=null;dialog.close();await reloadPlatform()
 notice(r.status==='Pending'?'Submitted. Refresh for confirmation.':'Held for review. Do not resend.');return
 }
 if(cmd==='filter'){ledgerFilter=id;pages.entries=0;return load('ledger')}
 if(cmd==='grant')return grantForm()
 if(cmd==='accessCopy'){await navigator.clipboard.writeText($('#accessLink').value);return notice('Private link copied')}
 if(cmd==='revokeAsk')return modal('Revoke private access?',`<p>This member will lose access immediately.</p>${btn('close','Cancel')}${btn('revoke:'+id,'Revoke access','solid')}`)
 if(cmd==='revoke'){
 await api(ownerRoute?'staffRemove':'revoke',{id,revision:p.revision})
 dialog.close()
 return ownerRoute?reloadPlatform():load()
 }
 if(cmd==='logout'){if(access)await access.logout();sessionStorage.removeItem('sendoffOwner');location.replace('/');return}
 if(cmd==='page'){
 pages[id]+=Number(a.split(':')[2])
 if(location.pathname==='/owner')ownerView()
 else if(['entries','audit','transfers'].includes(id))ledger()
 else if(['chair','manager'].includes(mode)&&!preview)manage()
 else publicPage()
 $('#page-'+id)?.scrollIntoView({block:'start'})
 return
 }
 if(cmd==='deadline'){
 const limit=p.pledgeLimit||draftLimit()
 return modal('Pledge deadline',form('deadline',input('deadline','Date and time in Kenya',p.effective||'','datetime-local','max="'+limit+'"')+'<p>Choose a date before or after burial. The latest is '+dateLabel(limit)+'. A future date reopens pledges while fundraising is open.</p>'+btn('lastDay','Use all 90 days','line')+btn('clearDate','Use default','line')+'<p class=fine>Leave blank for 24 hours before burial, or day 90 if no burial date is set.</p>','Save deadline'))
 }
 if(cmd==='lastDay'){const field=$('#deadline input');field.value=field.max;return}
 if(cmd==='clearDate'){$('#deadline input').value='';return}
 if(cmd==='changeTreasurer')return modal('Approve treasurer',form('treasurer',treasurerFields(p.contact)+input('password','Confirm manager password','','password','required autocomplete=current-password')+btn('close','Cancel','line'),'Check and save'))
 if(cmd==='event')return editEvent(id)
 if(cmd==='removeEvent')return modal('Remove gathering?',`<p>Previous contributions remain in the ledger.</p>${btn('close','Cancel')}${btn('deleteEvent:'+id,'Remove gathering','solid')}`)
 if(cmd==='deleteEvent'){await api('removeEvent',{id});dialog.close();return load()}
 if(cmd==='eventGive'){const e=p.events.find(x=>x.id===id);return give(e.goal,e)}
 if(cmd==='medicalGoal'){editGoal('', ['Medical bills','',0,0,'Help the family settle outstanding hospital and treatment costs.']);$('#goal').insertAdjacentHTML('afterbegin','<input type=hidden name=medical value=yes><p class=fine>Only share the amount needed. Keep health details and records private.</p>');return}
 if(cmd==='kit')return editGoal('',kits[id])
 if(cmd==='close')return dialog.close()
 if(cmd==='keepsake')return openKeepsake()
 if(cmd==='home')return account()
 if(cmd==='menu')return modal('Sendoff',`<a class=row href="${showcase}">Example memorial ↗</a><a class=row href="#how">How it works</a><a class=row href="/blog">Blog</a><a class=row href="#faq">FAQs</a>${committee}${start}`)
 if(cmd==='start')return setup()
 if(cmd==='music')return music()
 if(cmd==='share')return modal('Share memorial',shareBody())
 if(cmd==='edit')return editPage(id)
 if(cmd==='editGoal')return editGoal(id)
 if(cmd==='dash'){dialog.close();await switchTo(id);window.scrollTo(0,0);return}
 if(cmd==='preview'){
 preview=true;tab='Overview';publicPage();window.scrollTo(0,0);return
 }
 if(cmd==='back'){if(timer)await music();section='Overview';await load();window.scrollTo(0,0);return}
 if(cmd==='publish'){
 if(!p.contact)return switchTo('Recipient')
 return publishPage()
 }
 if(cmd==='authorizePublish')return publishPage(true)
 async function publishPage(authorize=false){
 await api('publish',{authorize});await load()
 modal('Your memorial is live',shareBody()+`<a class=row href="${link}" target=_blank>Open shared link ↗</a><p>Track contributions under Ledger.</p>${btn('close','Done')}`)
 return
 }
 if(cmd==='unpublish')return modal('Unpublish this memorial?',`<p>The shared link will stop working until you publish again. The draft and ledger stay available.</p>${btn('close','Cancel')}${btn('withdraw','Unpublish page','solid')}`)
 if(cmd==='withdraw'){await api('unpublish');dialog.close();return load()}

 if(cmd==='preset'){dialog.querySelector('[name=amount]').value=Number(id).toLocaleString('en-KE');return}
 if(cmd==='give')return give(id)
 if(cmd==='list'){tab='Give';publicPage();($('#supportList')||$('nav')).scrollIntoView();return}

 if(cmd==='copy'){await navigator.clipboard.writeText(link);dialog.close();return notice('Link copied')}
 if(cmd==='write')return modal('Leave a tribute',form('tribute',`<p>Free to post. The family reviews every entry.</p><select aria-label="Memory prompt">${prompt.map(t=>`<option>${t}</option>`).join('')}</select>`+area('text','Your memory','','required maxlength=900')+input('author','Display name','','text','required maxlength=60'),'Submit tribute'))

if(cmd==='csv'){
 const data=[rows[0]]
 for(let offset=0;;offset+=250){const batch=await api('ledger',{offset,export:true});if(batch.revision!==p.revision)throw Error('Ledger changed. Refresh before exporting.');data.push(...batch.ledger.map(ledgerRow));if(data.length>batch.ledgerCount)break}
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data.map(r=>r.map(x=>'"'+String(x??'').replace(/^(?=\s*[=+@-])/,"'").replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv'}))
 a.download=slug+'.csv';a.click();return
 }
 if(cmd==='refresh')return load()
 if(cmd==='ledger')return load('ledger')

if(['toggle'].includes(cmd)||id){
 await api(id?'moderate':cmd,{state:cmd,id});await load();notice('Saved');return
 }
 if(!['Overview','Programme','Give','Tributes','Updates'].includes(cmd))return
 tab=cmd;publicPage();$('nav').scrollIntoView()
}
async function submit(f){
 const d=new FormData(f),b=Object.fromEntries(d)
 if(f.id==='setReferrals'){
  Object.assign(p,await api('setReferrals',{revision:p.revision,reward:Number(b.reward),target:Number(b.target)}))
  ownerView();return notice('Referral settings saved')
 }
 if(f.id==='referPhone'){
  const {code,reward,target}=await api('registerReferral',{phone:b.phone})
  const url='https://sendoff.site/?r='+code
  const message='Here’s a way to share funeral plans, collect M-Pesa contributions and receive tributes in one place. I may earn a referral reward from Sendoff. '+url
  return modal('Your referral link','<p id=refLink>'+esc(url)+'</p><div class=actions>'+btn('copyReferral','Copy link','line')+'<a class="solid pill" href="https://wa.me/?text='+encodeURIComponent(message)+'" target="_blank" rel="noopener">Share on WhatsApp</a></div><p>Earn '+cash(reward)+' at '+cash(target)+' confirmed. Check that your number ends in '+esc(b.phone.replace(/\D/g,'').slice(-4))+'.</p>')
 }
 if(f.id==='setPlans'){Object.assign(p,await api('setPlans',{revision:p.revision,plans:Object.fromEntries(Object.entries(b).map(([k,v])=>[k,Number(v)]))}));ownerView();notice('Prices saved');return}
 if(f.id==='preserve'){b.years=Number(b.years);b.amount=p.plans[b.years];b.end=p.life.end;b.request=f.dataset.request??=crypto.randomUUID()}
 if(b.picture?.size)b.photo=await portraitFile(b.picture)
 delete b.picture
 if(f.id==='rateEdit'||f.id==='walletEdit'){
 const rates=f.id==='rateEdit',bands=d.getAll('limit').map((x,i)=>[Number(x),Number(d.getAll('cost')[i])])
 if(rates&&!validRates(bands))throw Error('Use increasing limits, ending at KSh 250,000.')
 dialog.pendingControl={...b,bands,version:p.version,action:rates?'updateRates':'changeWallet'}
 return modal(rates?'Confirm new fees':'Confirm new number',(rates?rateList(bands)+'<p>This changes future treasurer payouts and fee withdrawals. Earlier payments stay the same.</p>':'<p>Send future fee withdrawals to <b>'+esc(b.phoneFirst)+'</b> ('+esc(b.phoneSecond)+')? No funds will be sent now.</p>')+btn('close','Cancel','line')+btn('applyControl',rates?'Apply fees':'Verify and save','solid'))
 }
 if(f.id==='ways'){
 for(const k of ['age','distance','plate','seat','km'])b[k]=Number(b[k])
 b.match=!!b.match
 await api('ways',b);await load('manage');return notice('Giving activities saved')
 }
 if(f.id==='sendLetter'){
 if(p.example){
  rememberSample({letter:true,text:b.text,author:b.author,state:'Approved',private:!!b.private},'letters')
 }else await api('tribute',{letter:true,private:!!b.private,text:b.text,author:b.author})
 dialog.close();await load('read')
 return modal(p.example?'Sample letter saved':'Thank you for writing','<p>'+(p.example?'Saved in this tab only.':b.private?'Only the family can read your letter.':'The family will review your letter.')+'</p>'+btn('close','Done','line')+(wayById('letters')&&(p.live||p.example)?btn('openWay:letters','Give in their memory','solid'):''))
 }
 if(b.way)b.choice=Number(b.choice)
 if(p?.example&&['trySong','tryGoal'].includes(f.id))return demoPrompt(b)
 if(f.id==='fallback'){
 const r=await api(f.operation,{...f.snapshot,phoneFirst:b.phoneFirst,phoneSecond:b.phoneSecond,riskAccepted:!!b.risk})
 dialog.close();await reloadPlatform();notice(r.status||'Number confirmed');return
 }
 if(f.id==='login'){const name=b.address.trim().toLowerCase().replace(/^https?:\/\//,'').split('.')[0];await api('login',{slug:name,password:b.password});if(location.pathname==='/m/'+name&&mode==='manager')location.reload();else location.assign('/m/'+name+'#manager');return}
 if(f.id==='staffAdd'){
 const {token}=await api(f.id,{...b,revision:p.revision})
 const address=location.origin+'/owner#staff/'+token
 modal('Private access ready',`<p>Share only with ${esc(b.label)}. This link is shown once.</p><input id=accessLink readonly value="${address}">${btn('accessCopy','Copy private link','solid')}`)
 if(ownerRoute)await reloadPlatform();else await load()
 return
 }
 if(f.id==='create'||f.id==='milestone')b.milestone=number(b.milestone)
 if(f.id==='quoteWithdrawal'){
 if(Number(b.amount)<10)throw Error('Minimum withdrawal is KSh 10.')
 const amount=Number(b.amount),fee=b2cFee(amount)
 const remaining=(p.metrics.fees-p.metrics.reserved)/100-amount-fee
 if(remaining<0)throw Error('Amount and M-Pesa fee exceed the available balance.')
 dialog.withdrawal={version:p.version,amount,fee,request:crypto.randomUUID(),destination:p.destination,confirm:true}
 modal('Confirm withdrawal',block('Saved M-Pesa number',p.destination)+'<p>You receive '+cash(amount)+'<br>M-Pesa fee '+cash(fee)+'<br>Total debit '+cash(amount+fee)+'<br>Balance after withdrawal '+cash(remaining)+'</p>'+btn('close','Cancel','line')+btn('sendFees','Send '+cash(amount),'solid'))
 return
 }
 if(f.id==='setFee'){p=await api('setFee',{bps:Math.round(Number(b.percent)*100),revision:p.revision});ownerView();notice('Fee saved');return}
 if(['create','treasurer'].includes(f.id)){b.approve=!!b.approve;b.riskAccepted=!!b.riskAccepted}
 if(f.getAttribute('id')==='create'){
 await attribution
 const r=await api('create',{...b,referral:sessionStorage.sendoffReferral,medicalTarget:b.medicalTarget?number(b.medicalTarget):null,target:number(b.target),slug:b.address})
 if(r.fallback)return confirmPhone(f)
 sessionStorage.removeItem('sendoffReferral')
 sessionStorage.removeItem('sendoffDraft')

 location.assign('/m/'+b.address+'#manager');return
 }
 if(f.getAttribute('id')==='save'){
 const visibleControls=[...f.querySelectorAll('[name=hidden]')].map(x=>x.value)
 b.hidden=[...p.hidden.filter(k=>!visibleControls.includes(k)),...d.getAll('hidden')]
 for(const k of Object.keys(fields))if(!(k in b))b[k]=p[k]||''












 }
 if(f.getAttribute('id')==='goal'){b.unit=number(b.unit);b.target=number(b.target);b.legacy=!!b.legacy;b.medical=b.medical==='yes'}
 if(f.getAttribute('id')==='give'){b.amount=number(b.amount);b.pay=!!b.phone;b.hide=!!b.hide}
 if(f.id==='fulfil')b.token=localStorage[pledgeKey(b.ticket)]
 if(b.pay||f.id==='fulfil'){
 b.request=f.dataset.request??=crypto.randomUUID()
 b.quote=p.quote||''
 }
 const result=await api(f.getAttribute('id'),b)
 if(result.fallback)return confirmPhone(f)
 if(result.ticket)localStorage[pledgeKey(result.ticket)]=result.token
 if(result.payment){localStorage['mpesa:'+slug+':'+result.reference]=b.request;return track(result.reference,b.request,f)}

 pages.payments=0;dialog.close();await load()
 if(f.id==='give')modal('Pledge recorded','<p>'+cash(b.amount)+' pledged. No money has been collected.</p>'+btn('close','Done','solid'))
 else notice(f.getAttribute('id')==='tribute'?'Sent for family review':'Saved')
}

async function run(fn,button){
 if(button)button.disabled=true
 try{await fn()}catch(e){if(dialog.open){dialog.querySelector('.error')?.remove();const msg=document.createElement('p');msg.className='error';msg.textContent=e.message;dialog.append(msg)}else notice(e.message)}
 finally{if(button)button.disabled=false}
}
document.onclick=e=>{if(e.target.closest("dialog a"))dialog.close();const b=e.target.closest('[data-a]');if(b?.dataset.a==='dropRate')return b.closest('.rateRow').remove();if(b)run(()=>act(b.dataset.a),b)}
document.onsubmit=e=>{e.preventDefault();run(()=>submit(e.target),e.submitter)}

if(ownerRoute){
 if(location.hostname==='sendoff.site')location.replace('https://www.sendoff.site/owner')
 else (async()=>{
  if(location.hostname==='www.sendoff.site'){
   access=await import('/owner-login.mjs')
   access.init()
  }
  try{p=await api('owner');ownerView()}
  catch{if(access)access.signIn();else main.innerHTML='<div class=wrap><h2>Page unavailable</h2></div>'}
 })()
}
else if(location.pathname==='/'&&!label){home();if(mode==='create')setup();window.onhashchange=()=>{if(dialog.open)dialog.close()}}
else {window.onhashchange=()=>location.reload();load().catch(e=>{if(mode==='manager')account();main.innerHTML='<div class=wrap><h2>This memorial isn’t available yet.</h2><p>'+esc(e.message)+'</p><a href="/">Return to Sendoff</a></div>'})}






