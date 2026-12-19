import {descriptions} from './activities.mjs'
import {art,tone} from './vignettes.mjs'
export const titleFor=id=>descriptions[id]?.[0]||''
const e=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const kes=n=>'KSh '+n.toLocaleString('en-KE')
const button=(key,t,style='line')=>`<button type=button data-a="${key}" class="${style}">${t}</button>`
const bar=(n,d)=>`<progress max="${Math.max(1,d)}" value="${Math.min(n,d)}" aria-label="${kes(n)} of ${kes(d)}"></progress>`
const localDate=iso=>new Date(iso+'+03:00').toLocaleString('en-KE',{timeZone:'Africa/Nairobi',dateStyle:'medium',timeStyle:'short'})
function figures(c){
 const units=n=>Math.floor(c.total/n)
 return ({
 candle:c.gifts===1?'1 candle lit':c.gifts+' candles lit',garden:c.gifts+' floral gifts',doves:c.count+' doves released',
 years:Math.min(c.age,Math.floor(c.age*c.total/c.target))+' of '+c.age+' lanterns lit',
 medical:kes(Math.max(0,c.target-c.total))+' remaining',mosaic:Math.min(100,units(100))+' of 100 tiles',
 route:units(c.unit)+' km sponsored',plates:units(c.unit)+' plates covered',seats:units(c.unit)+' seats covered',
 chain:c.gifts+' links',match:kes(c.remaining||0)+' still to match',circles:kes(c.total)+' together',
 tree:c.gifts+' gifts',harambee:kes(c.total)+' raised',expenses:kes(c.total)+' across all funds'
 })[c.id]||kes(c.total)+' raised'
}
export function shareWay(q,link,id,i,text){
 const url=link+'#give/'+id+(i==null?'':'/'+i)
 const msg=(q.example?'Demo · ':'')+(text||titleFor(id))+' · '+q.name+' '+url
 return `<a class="whisper" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">Share on WhatsApp ↗</a>`
}
function picture(c,q){
 return art(c,c.id==='mosaic'?e(q.photo):'')
}
function option(q,c,i,link){
 const [label,n,,goal]=c.choices[i]
 const g=q.goals.find(x=>x.id===goal)
 const group=c.id==='circles'
 if(c.id==='match'&&i===0&&!c.remaining)return ''
 if(g&&g.raised>=g.target)return `<p>✓ ${e(g.name)} · Fully funded</p>`
 const value=c.id==='match'&&!i?Math.min(c.remaining,n):n
 const title=label==='Give'?'Give':e(label)
 const hint=group?kes(c.groups[i])+' raised':g?kes(g.target-g.raised)+' needed':kes(value)
 return `<div>${button('choose:'+c.id+':'+i,'<span>'+title+'</span><strong>'+hint+'</strong>','pick')}${group?shareWay(q,link,c.id,i,label):''}</div>`
}
function gatheringTime(c){
 const minutes=Math.ceil((Date.parse(c.when+'+03:00')-Date.now())/60000)
 if(minutes<=0)return 'Started'
 if(minutes<60)return 'Starts in '+minutes+' min'
 if(minutes<1440)return 'Starts in '+Math.floor(minutes/60)+'h '+minutes%60+' min'
 return 'Coming up'
}
function extras(q,c){
 if(c.id==='route')return '<p class=stops>'+e(c.path)+'</p>'
 if(c.id==='steps')return c.notes.map((s,i)=>`<p class=stops>${s?'✦ '+e(s):'At '+kes(Math.ceil(c.target*(i+1)/c.notes.length))+' · A message from the family'}</p>`).join('')
 if(c.id==='harambee')return `<p class=stops><strong>${gatheringTime(c)}</strong><br>${e(c.title)} · ${e(localDate(c.when))}<br>${e(c.venue)}</p>`
 if(c.id==='match')return `<p class=stops>${kes(c.backing)} prepaid · ${kes(c.matched)} matched<br>Matching applies in payment order, up to the remaining amount. All gifts go to the family even if the match fills up.</p>`
 if(c.id==='medical')return '<p>Each block represents 1% of the bill.</p>'
 if(c.id==='mosaic'&&c.total>=c.target)return button('portrait','Save framed portrait')
 return ''
}
function card(q,c,link,ready){
 const id=c.id,goal=q.goals.find(g=>g.id===c.goal)
 const choices=c.choices.map((_,i)=>option(q,c,i,link)).join('')
 return `<details class=ritual id="way-${id}" style="${tone(id)}" name="ways"><summary>
 <span class=painting>${picture(c,q)}</span><span class=caption><strong>${titleFor(id)}</strong><span>${figures(c)}</span>${bar(c.total,c.target)}</span><span class=fold>+</span></summary>
 <div class=inside><p>${descriptions[id][1]}</p>${extras(q,c)}
 <div class=pair><strong>${kes(c.total)}</strong><span>of ${kes(c.target)}</span></div>
 <p class=fine>${id==='expenses'?'Select a goal below to give any amount.':'Supports '+e(goal?.name)+' · Counts once towards the family total.'}</p>
 ${id==='letters'?button('letter','Write a letter · Free','solid'):''}
 ${ready?'<div class=picks>'+choices+'</div>':''}
 ${shareWay(q,link,id)}</div></details>`
}
export function spotlight(q,link,ready){
 const c=q.goals.length&&q.ways?.cards.find(x=>x.id===q.ways.focus)
 if(!c||!ready)return ''
 const first=c.id==='match'&&!c.remaining?1:c.id==='candle'?1:0
 const amount=c.choices[first]?.[1]
 const headline=c.id==='medical'?'Help clear the medical bill':c.id==='chain'?'Pass the KSh 100 on':titleFor(c.id)
 const action=c.id==='songs'?'bid':c.id==='letters'?'letter':['circles','expenses','match'].includes(c.id)?'openWay:'+c.id:'choose:'+c.id+':'+first
 const text=action==='bid'?'Choose a song':action==='letter'?'Write for free':action.startsWith('open')?'Choose how to give':'Give '+kes(amount)
 return `<article class=beacon style="${tone(c.id)}"><div class=sky>${picture(c,q)}</div>
 <div class=beam><small>✦ &nbsp; Today’s challenge</small><h2>${headline}</h2><p>${descriptions[c.id][1]}</p>
 ${bar(c.today,c.daily)}<div class=pair><b>${kes(c.today)} today</b><span>Goal ${kes(c.daily)}</span></div>
 <div class=actions>${button(action,text,'light')}${shareWay(q,link,c.id,null,'Today’s challenge · '+headline+' · '+kes(c.daily))}</div></div></article>`
}
export function gallery(q,link,ready){
 if(!q.ways?.cards?.length)return ''
 if(!q.goals.length)return `<article><h2>In their memory</h2><div class=rituals>${q.ways.cards.map(c=>`<div class=painting style="${tone(c.id)}">${picture(c,q)}<p>${titleFor(c.id)}</p></div>`).join('')}</div></article>`
 return `<div class=rituals>${q.ways.cards.filter(c=>c.id!=='songs').map(c=>card(q,c,link,ready)).join('')}</div>`
}
export function managerTools(p){
 const s=p.givingOptions||{},field=(k,l,v,max=250000)=>`<label>${l}<input type=number name="${k}" min=0 max="${max}" value="${s[k]??v}"></label>`
 const focus=p.ways?.focus
 return `<article class=tint><small>Today’s challenge</small><h3>${titleFor(focus)||'Automatic rotation'}</h3>
 <p>We rotate activities at midnight in Kenya. Each payment counts once, towards a family goal.</p>
 <details><summary>Choose activities and prices</summary><form id="ways">
 <label>Spotlight for today<select name=focus><option value="">Choose automatically</option>${(p.ways?.cards||[]).filter(c=>!c.complete).map(c=>`<option value="${c.id}" ${s.focusDay===p.ways.date&&s.focus===c.id?'selected':''}>${titleFor(c.id)}</option>`).join('')}</select></label>
 <p class=fine>Leave optional fields blank or at zero to skip. An existing goal priced by meal, seat or kilometre sets its own price.</p>
 ${field('age','Years lived (optional)',0,130)}${field('plate','Lunch per person (KSh)',250)}${field('seat','Bus fare per passenger (KSh)',0)}
 <label>Journey stops<input name=route maxlength=140 placeholder="Town → next stop → home" value="${e(s.route)}"></label>
 ${field('distance','Distance in kilometres',0,5000)}${field('km','Price per kilometre (KSh)',100)}
 <label>Community circles, separated by commas<input name=circles maxlength=300 placeholder="Family, Friends, Chama" value="${e(s.circles)}"></label>
 <label>Milestone messages (up to three lines)<textarea name=notes maxlength=720 placeholder="One family update per line">${e(s.notes)}</textarea></label>
 <label class=check><input type=checkbox name=match ${s.match?'checked':''}> Allow prepaid matching gifts</label>
 <p class=fine>To add a harambee, schedule a gathering with “harambee” in its title and select its goal.</p>
 <button class=solid>Save activities</button></form></details></article>`
}
