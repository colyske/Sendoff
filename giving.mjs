// One contribution always belongs to one existing goal. Ways are labels on that contribution.
export const dayKey=(time=Date.now())=>new Date(time+10800000).toISOString().slice(0,10)
const sets={
 candle:[['Tea light',50],['Remembrance',100],['Gratitude',250],['Eternal flame',500],['Family candle',1000]],
 garden:[['White rose',100],['Lily',200],['Sunflower',250],['Orchid',500],['Bouquet',1000],['Wreath',2500]],
 doves:[['One dove',100,1],['A pair',200,2],['Five doves',500,5],['A flock',1000,10]],
 tree:[['A leaf',50],['A blossom',100],['A branch',500],['A tree',1000]],
}
import {descriptions} from './public/activities.mjs'
export const defaults={plate:250,age:0,route:'',distance:0,km:100,seat:0,circles:'',focus:'',match:false,notes:''}
export function preferences(body,day=dayKey()){
 const out={}
 for(const [name,d] of Object.entries(defaults)){
  const v=body[name]??d
  const max={age:130,distance:5000,notes:720,circles:300,route:140,focus:24}[name]||250000
  if(typeof v!==typeof d||typeof d==='number'&&(!Number.isInteger(v)||v<0||v>max)||typeof d==='string'&&v.length>max)
   throw {status:400,message:'Check the giving settings.'}
  out[name]=typeof v==='string'?v.trim():v
 }
 if(out.focus&&!Object.hasOwn(descriptions,out.focus)||out.distance&&(!out.route||!out.km)||out.circles.split(',').length>12)
  throw {status:400,message:'Give a route, distance and price for travel, and up to 12 circles.'}
 out.focusDay=day
 return out
}
const simple=values=>values.map(n=>['Give',n])
const packs=(unit,noun,qty)=>qty.filter(n=>unit*n<=250000).map(n=>[n+' '+noun+(n>1&&noun!=='km'?'s':''),unit*n,n])
export function buildWays(p,time=Date.now()){
 const date=dayKey(time),opt={...defaults,...p.givingOptions}
 const paid=p.ledger.filter(r=>r.status==='Confirmed'&&r.event)
 const goals=p.goals.map(g=>({...g,paid:paid.reduce((a,r)=>a+(r.goal===g.id?r.amount:0),0)}))
 if(!goals.length)return {date,cards:[]}
 const main=goals[0],unit=re=>goals.find(g=>re.test(g.unitName||''))
 const years=p.hidden.includes('years')?[]:p.years?.match(/\b(?:18|19|20)\d{2}\b/g)||[]
 const age=opt.age||(+years[1]-years[0])
 const cards=[]
 function add(id,goal,choices,target,extra={}){
  const g=goal||main
  const rows=paid.filter(r=>r.way===id&&id!=='harambee'||id==='songs'&&r.song||id==='harambee'&&r.gathering===extra.title&&r.goal===g.id||extra.whole&&r.goal===g.id)
  const sum=list=>list.reduce((a,r)=>a+r.amount,0)
  const total=sum(rows),today=sum(rows.filter(r=>r.confirmed&&dayKey(Date.parse(r.confirmed))===date))
  const need=extra.whole?g.target:target
  const pace=Math.max(1,Math.min(need,Math.ceil(need/5/100)*100))
  const daily=Math.min(pace,Math.max(0,need-total+today),Math.max(0,g.target-g.paid+today))
  cards.push({id,goal:g.id,choices,total,today,daily,target:need,gifts:rows.length,
   count:rows.reduce((a,r)=>a+(r.units||1),0),complete:g.paid>=g.target||total>=need,...extra})
  return rows
 }
 add('candle',main,sets.candle,50000)
 const garden=add('garden',unit(/bouquet|flower/i),sets.garden,15000)
 cards.at(-1).colors=garden.slice(-24).map(r=>r.choice)
 add('doves',main,sets.doves,25000)
 const road=unit(/kilomet|^km$/i)
 if(road||opt.distance){
  const km=road?.unit||opt.km
  add('route',road,packs(km,'km',[1,5,10,50]),opt.distance*km,{whole:!!road,path:opt.route||road.name,unit:km})
 }
 const food=unit(/plate|meal|lunch/i),plate=food?.unit||opt.plate
 if(plate)add('plates',food,[['Tea',30],['Breakfast',100],...packs(plate,'plate',[1,5,10,50])],plate*100,{whole:!!food,unit:plate})
 const medical=goals.find(g=>g.medical)
 if(medical)add('medical',medical,simple([100,500,1000,5000]),medical.target,{whole:true})
 add('chain',unit(/^friend/i),[['Join the chain',100]],100000)
 const yr=unit(/^year|lantern/i)
 if(age>0&&age<=130)add('years',yr,[[1,age],[5,age*5],[10,age*10],[50,age*50]].map(([k,v])=>['KSh '+k+' × '+age,v]),yr?.target||age*250,{whole:!!yr,age})
 if(p.photo&&!p.hidden.includes('photo'))add('mosaic',main,packs(100,'tile',[1,5,10]),10000)
 add('tree',main,sets.tree,30000)
 const groups=opt.circles.split(',').map(s=>s.trim()).filter(Boolean)
 if(groups.length){
  const rows=add('circles',main,groups.map(g=>[g,500]),50000,{flex:true})
  cards.at(-1).groups=groups.map(g=>rows.reduce((a,r)=>a+(r.label===g?r.amount:0),0))
 }
 const bus=unit(/seat|passenger/i)
 if(bus||opt.seat)add('seats',bus,packs(bus?.unit||opt.seat,'seat',[1,2,5,14]),(bus?.unit||opt.seat)*40,{whole:!!bus,unit:bus?.unit||opt.seat})
 const start=e=>Date.parse(e.when+'+03:00')
 const gatherings=(p.events||[]).filter(e=>e.goal&&/harambee|fundrais/i.test(e.title)).sort((a,b)=>start(a)-start(b))
 for(const event of [gatherings.find(e=>start(e)>=time||e.when.slice(0,10)===date)||gatherings.at(-1)].filter(Boolean)){
  const goal=goals.find(g=>g.id===event.goal)
  if(goal)add('harambee',goal,simple([100,200,500,1000,5000]),goal.target,{event:event.id,title:event.title,when:event.when,venue:event.venue})
  break
 }
 if(opt.match){
  const rows=add('match',main,[['Join the match',500],['Sponsor a match',5000]],main.target,{flex:true})
  let backing=0,matched=0
  for(const x of rows.slice().sort((a,b)=>a.confirmed.localeCompare(b.confirmed))){
   if(x.choice===1)backing+=x.amount
   else matched+=Math.min(x.amount,backing-matched)
  }
  Object.assign(cards.at(-1),{backing,matched,remaining:backing-matched})
 }
 if(!p.hidden.includes('tributes'))add('letters',main,simple([100,500,1000]),20000)
 const notes=opt.notes.split('\n').filter(Boolean).slice(0,3)
 if(notes.length)add('steps',main,simple([100,500,1000]),main.target,{whole:true,notes:notes.map((s,i)=>main.paid*notes.length>=main.target*(i+1)?s:null)})
 add('expenses',main,goals.map(g=>[g.name,Math.min(250000,Math.max(1,g.target-g.paid)),1,g.id]),goals.reduce((n,g)=>n+g.target,0),{flex:true})
 Object.assign(cards.at(-1),{total:goals.reduce((n,g)=>n+g.paid,0),complete:goals.every(g=>g.paid>=g.target)})
 add('songs',main,[],main.target)
 const pool=cards.filter(c=>!c.complete&&c.daily&&c.today<c.daily&&!['letters','steps','expenses','songs'].includes(c.id)&&(c.id!=='match'||c.remaining))
 const day=Math.floor(Date.parse(date)/86400000)
 const override=opt.focusDay===date&&cards.find(c=>c.id===opt.focus&&!c.complete)
 const urgent=pool.find(c=>c.id==='medical'&&c.total<c.target*.5)
 const rotated=pool.filter(c=>c!==urgent)
 const focus=override||pool.find(c=>c.id==='harambee'&&c.when.slice(0,10)===date)||(urgent&&day%4===0?urgent:rotated[day%rotated.length]||urgent)||cards.find(c=>!c.complete)
 return {date,cards,focus:focus?.id}
}
export function categorize(p,b,row){
 const c=buildWays(p).cards.find(x=>x.id===b.way)
 const option=c?.choices[b.choice]
 if(!c||!Number.isInteger(b.choice)||!option||(option[3]||c.goal)!==row.goal||!c.flex&&row.amount!==option[1]||
  c.id==='match'&&b.choice===0&&row.amount>c.remaining)throw {status:409,message:'Refresh the page and check the gift amount.'}
 Object.assign(row,{way:c.id,choice:b.choice,label:option[0],units:option[2]||1})
 if(c.event)row.gathering=c.title
}

export function showcase(p){
 p.givingOptions={route:'Nairobi → Naivasha → Nakuru → Kericho → Kisumu',match:true,
  circles:'Nairobi friends, Dunga neighbours, Classmates, Church, Diaspora, Chama',
  notes:'The hall is booked. Thank you for making room for everyone.\nThe bus is ready for the journey home.\nWith love from Jasper’s family, thank you for walking with us.'}
 for(const [id,name,target] of [['hearse','Hearse',35000],['tents','Tents and chairs',30000],['programmes','Printed programmes',12000],['chapel','Chapel and sound',8000]])p.goals.push({id,name,target,description:'Help cover all or part of this expense.'})
 const day=dayKey(),today=new Date(day+'T00:00:00+03:00').toISOString()
 const seed=(goal,amount,way,choice=0,units=1,label='',confirmed=today)=>{
  p.ledger.push({id:'sample-'+p.ledger.length,event:'sample',goal,amount,status:'Confirmed',publicName:'Family friends',way,choice,units,label,confirmed})
 }
 for(const [id,n] of [['hearse',29400],['tents',18000],['programmes',9000],['chapel',3000],['bus',16000],['meal',12900]])seed(id,n)
 for(let i=0;i<18;i++)seed('fund',100,'candle',1)
 for(let i=0;i<12;i++)seed('flowers',sets.garden[i%5][1],'garden',i%5)
 for(let i=0;i<15;i++)seed('circle',100,'chain')
 seed('fund',1000,'doves',3,10)
 seed('fund',200,'doves',1,2)
 seed('fund',3600,'mosaic',2,36)
 seed('fund',2150,'tree')
 seed('fund',500,'letters')
 const gathering=p.events.find(e=>e.goal&&/harambee|fundrais/i.test(e.title))
 if(gathering){seed(gathering.goal,4500,'harambee');p.ledger.at(-1).gathering=gathering.title}
 seed('fund',1500,'circles',0,1,'Nairobi friends')
 seed('fund',2300,'circles',1,1,'Dunga neighbours')
 seed('fund',10000,'match',1)
 seed('fund',3800,'match',0)
}
