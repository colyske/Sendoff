// Original vector illustrations. Colour and motion stay local to each vignette.
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const dot=(x,y,r,color)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`
const petals=(x,y,color,size)=>`<g transform="translate(${x} ${y}) scale(${size})">${repeat(9,i=>`<ellipse cy="-9" rx="4.7" ry="9.6" fill="${color}" stroke="#71303633" transform="rotate(${i*40})"/>`)}${dot(0,0,6,'#e6a047')}${dot(-1,-1,3,'#75483b')}</g>`
const bird=`<path fill="#fffdf1" stroke="#66727a55" d="M-27 9L-18 3Q-39-19-27-31Q-12-16 0-12L12-26Q14-12 8-5Q19-12 22-5L29-3L21 0Q9 16-6 10L-26 19L-22 12Z"/><path fill="#d9e6ed" d="M-22-13Q-5-3 6-4Q0 8-22-13"/>`+dot(18,-5,1.25,'#3c5950')
const leaf=`<path d="M0 0Q-20-14-18-30Q3-23 0 0" fill="currentColor"/>`
const light=(x,y,s,i)=>`<g transform="translate(${x} ${y}) scale(${s})"><ellipse cy="36" rx="20" ry="5" fill="#090b2480"/><rect x="-13" width="26" height="36" rx="4" fill="#e1b982"/><rect x="-12" width="18" height="35" rx="4" fill="#fff4cd"/><ellipse rx="13" ry="4" fill="#ffe8a1"/><g class="flicker" style="animation-delay:-${i*.31}s">${dot(0,-10,24,'#ffa73818')}${dot(0,-10,16,'#ffc44625')}<path fill="#ffb739" d="M0-3Q-12-5 0-26Q13-5 0-3"/><ellipse cy="-9" ry="6" rx="3" fill="white"/></g></g>`
const palettes={
 candle:['#192140','#ffe3a5'],years:['#423055','#ffe0a3'],garden:['#f8dedb','#762149'],doves:['#c8e6f0','#194966'],tree:['#cde5ca','#184e36'],route:['#fce3b3','#634123'],medical:['#c9edeb','#16504e'],mosaic:['#e9daa9','#644127'],plates:['#fee2c2','#824020'],harambee:['#e5d7fa','#5c3880'],match:['#d9e8ff','#33437b'],letters:['#ffe3df','#8b394b'],songs:['#362844','#ffd89b'],chain:['#fee8a7','#664320'],circles:['#dbeade','#2b5044'],seats:['#ccdfea','#38486b'],steps:['#304b40','#ffecbd'],expenses:['#e2e9d4','#365743']}
export const tone=id=>`--paper:${palettes[id][0]};--ink:${palettes[id][1]}`
const stars=repeat(27,i=>dot((i*71+3)%240,(i*i*37+12)%105,i%3*.55+.7,'#ffefa496'))
let vigilNumber=0
function vigil(n){
 const key='vigil'+(++vigilNumber)
 const fill=name=>`url(#${key}${name})`
 const pillar=(x,y,size,i)=>`<g transform="translate(${x} ${y}) scale(${size})">
 <ellipse cy="38" rx="22" ry="4" fill="#090c24" opacity=".6"/>
 <ellipse cy="36" rx="17" ry="3" fill="#c59358"/>
 <rect x="-13" width="26" height="36" rx="3" fill="${fill('wax')}"/>
 <path fill="#fff9e1" d="M-12 0H12V8Q9 11 8 7V4Q5 3 4 7V15Q2 19 0 15V8Q-1 4-5 6Q-10 9-12 4Z"/>
 <ellipse rx="13" ry="3.6" fill="#ffdf98"/><ellipse rx="8" ry="2" fill="#f2ad58"/>
 <path d="M0 0Q1-4-1-7" stroke="#54343a" stroke-width="1.6"/>
 ${n?`<g class="flicker" style="animation-delay:-${i*.39}s">
 ${dot(0,-12,40,fill('halo'))}
 <path fill="#ffab35" d="M0-3C-14-6-3-19 2-29C2-17 16-7 0-3"/>
 <path fill="#fffce5" d="M0-3Q-8-5 0-19Q9-5 0-3"/></g>`:''}</g>`
 let scene=`<defs>
 <linearGradient id="${key}wax"><stop stop-color="#d78d4f"/><stop offset=".18" stop-color="#ffe8ae"/><stop offset=".38" stop-color="#fffce8"/><stop offset=".77" stop-color="#ffe3ac"/><stop offset="1" stop-color="#c28449"/></linearGradient>
 <radialGradient id="${key}halo"><stop stop-color="#ffdb73" stop-opacity=".92"/><stop offset=".36" stop-color="#ffab32" stop-opacity=".42"/><stop offset="1" stop-color="#f59959" stop-opacity="0"/></radialGradient>
 </defs>`+stars+`<path transform="translate(31 -8)" fill="#ffedbf" d="M195 10a14 14 0 1 1-17 21A16 16 0 1 0 195 10Z"/>`
 scene+=repeat(2,i=>`<g transform="translate(${i?236:4} 119) scale(${i?-1:1} 1)">
 <path d="M0 0Q36-2 64-32" stroke="#dfbc83" fill="none" stroke-width="2"/>
 ${repeat(5,j=>`<g transform="translate(${8+j*11} ${-j*j*1.3-2}) rotate(${j%2?112:10}) scale(.72)" style="color:${j%2?'#709484':'#aabfa3'}">${leaf}</g>`)}
 ${petals(29,-9,'#fff5d5',.48)}${petals(45,-21,'#ffcd89',.29)}</g>`)
 if(n<=5){
  const count=n||1
  return scene+repeat(count,i=>{
   const dx=i-(count-1)/2,s=1.46-Math.abs(dx)*.27
   return pillar(120+dx*(count<=3?54:41),115-38*s,s,i)
  })
 }
 // Keep large vigils compact with one wax path and one flame path for the distant lights.
 const front=Math.min(5,Math.floor(n/2)),back=n-front
 const cols=Math.min(back,Math.ceil(Math.sqrt(back*5))),rows=Math.ceil(back/cols)
 const unit=Math.min(23,180/cols,40/rows)
 let wax='',flames=''
 for(let i=0;i<back;i++){
  const row=Math.floor(i/cols),width=Math.min(cols,back-row*cols)
  const x=120+(i%cols-(width-1)/2)*Math.min(178/cols,unit*1.5),y=46-(rows-row-1)*unit
  const point=(a,b)=>`${(x+a*unit).toFixed(2)} ${(y+b*unit).toFixed(2)}`
  wax+='M'+point(-.2,0)+'L'+point(.2,0)+' '+point(.2,.44)+' '+point(-.2,.44)+'Z'
  flames+='M'+point(0,-.04)+'Q'+point(-.32,-.08)+' '+point(0,-.46)+'Q'+point(.32,-.08)+' '+point(0,-.04)+'Z'
 }
 return scene+`<path fill="#edb675" d="${wax}"/><path class="distantLights" fill="#fff3be" d="${flames}"/>`+
 repeat(front,i=>pillar(120+(i-(front-1)/2)*34,84,1-Math.abs(i-(front-1)/2)*.08,i))
}
export function art(c,photo){
 const {id,total,target,count}=c,f=Math.min(1,total/target)
 let body=''
 if(id==='candle')body=vigil(c.gifts)
 else if(id==='years'){
  body=stars+dot(189,25,17,'#ffe9b5')+dot(182,21,16,palettes[id][0])
  body+=repeat(9,i=>light(8+i*28,80+Math.sin(i)*9,.6,i))
  body+=light(66,74,1.25,2)+light(174,72,1.3,3)+light(119,55,1.9,0)
  body+=repeat(6,i=>`<g style="color:#839888" transform="translate(${i<3?18:223} 124) rotate(${i*36-80})">${leaf}</g>`)
 }else if(id==='garden'){
  const flowers=c.colors?.length?c.colors.slice(-18):[0,1,2,3,0]
  body=flowers.map((n,i)=>{
   const x=27+((i*73+91)%184),y=25+(i*37)%65
   return `<path d="M120 138Q${x} 103 ${x} ${y}" stroke="#629577" stroke-width="3" fill="none"/><g transform="translate(${x} ${y+40}) rotate(${i%2?60:-12})" color="#719468">${leaf}</g>`
  }).join('')+flowers.map((n,i)=>petals(27+((i*73+91)%184),25+(i*37)%65,['#fffef1','#f58499','#ffcd55','#c992d8','#dc5470','#fffcda'][n%6]||'#fff',.9+i%4*.12)).join('')
  body+='<path d="M87 110Q120 116 153 110L150 121H90Z" fill="#c05067"/>'
 }else if(id==='tree'){
  body=dot(117,59,54,'#fff1be')+'<path d="M95 125Q120 110 113 79L75 44L115 70L122 30L126 74L168 43L128 82Q125 118 144 125" fill="#805336"/>'
  body+=repeat(Math.min(70,12+count+Math.floor(f*42)),i=>`<g transform="translate(${120+Math.cos(i*2.4)*Math.sqrt(i%48)*10} ${56+Math.sin(i*2.4)*Math.sqrt(i%48)*6}) rotate(${i*38}) scale(.61)" color="${['#407451','#d4a64d','#7ba75f','#28543b'][i%4]}">${leaf}</g>`)
 }else if(id==='route'||id==='seats'){
  const x=20+200*f,y=92-45*f+14*Math.sin(f*6.28)
  body=dot(158,40,27,'#fff5c8')+'<path d="M0 75L63 26L118 70L186 35L240 61V130H0" fill="#739483"/><path d="M0 77Q79 23 240 84V130H0" fill="#376350"/><path d="M0 113Q117 77 240 100V130H0" fill="#9eb76c"/>'
  const route='M20 92 C85 122 148 14 220 47'
  body+=`<path d="${route}" fill="none" stroke="#fff5dc" stroke-width="9" stroke-linecap="round"/><path d="${route}" fill="none" stroke="#cb6937" stroke-width="5" pathLength="100" stroke-dasharray="${f*100} 100"/><g transform="translate(${x} ${y})"><rect x="-20" y="-20" width="40" height="19" rx="5" fill="#ffc65b"/><path d="M-15-15H15" stroke="#334859" stroke-width="6" stroke-dasharray="8 3"/>${dot(-12,0,5,'#283537')}${dot(12,0,5,'#283537')}</g>`
 }else if(id==='doves'){
  body=dot(168,40,32,'#fff0cd')+repeat(9,i=>dot(i*31,115+12*Math.sin(i),35,'#ffffff70'))+repeat(5,i=>`<g class="soar" style="animation-delay:-${i}s"><g transform="translate(${[39,89,128,173,204][i]} ${[88,36,70,94,36][i]}) scale(${i===2?1.35:.55})">${bird}</g></g>`)
 }else if(id==='mosaic'||id==='medical'){
  body=id==='mosaic'&&photo?`<image href="${photo}" x="60" y="2" width="120" height="120" preserveAspectRatio="xMidYMid slice"/>`:''
  body+=repeat(100,i=>`<rect x="${60+i%10*12}" y="${2+Math.floor(i/10)*12}" width="11.5" height="11.5" rx="1.7" fill="${(i*37)%100<Math.floor(f*100)?id==='medical'?'#27786f':'transparent':i%2?'#fff7e8':'#f4eee0'}"/>`)
 }else if(id==='letters'){
  body='<rect x="52" y="27" width="136" height="87" rx="8" fill="#c57664"/><path d="M52 27L120 2L188 27L120 93Z" fill="#a8544c"/><rect x="64" y="16" width="110" height="82" rx="4" fill="#fff9ef"/><path d="M80 32H160 M80 44H146" stroke="#d3aa88" stroke-width="3"/><path d="M52 35L120 80L188 35V113H52Z" fill="#eeab92"/>'+petals(120,78,'#b03c5b',1)
 }else if(id==='plates'){
  body=dot(120,64,58,'#fffdf3')+dot(120,64,47,'#e8d9c6')+dot(105,60,33,'#fff9df')+repeat(25,i=>dot(140+Math.sin(i*47)*16,63+Math.cos(i*8)*26,7,['#629359','#bd692e','#704136'][i%3]))+'<path d="M48 105V22M41 22V51H55V22M192 53V105" stroke="#8d7861" stroke-width="5" fill="none"/><ellipse cx="192" cy="40" rx="10" ry="19" fill="#8d7861"/>'
 }else if(id==='songs'){
  body=stars+dot(120,62,54,'#1c172a')+repeat(7,i=>`<circle cx="120" cy="62" r="${24+i*4}" fill="none" stroke="#ffcba531"/>`)+dot(120,62,20,'#e0a553')+dot(120,62,4,'#fff')
 }else if(id==='steps'||id==='expenses'){
  body=stars+repeat(5,i=>`<rect x="${35+i*36}" y="${91-i*18}" width="29" height="${31+i*18}" rx="5" fill="${i/5<f?'#d3a04d':'#fffcdf'}"/>`)+petals(190,17,'#e09873',.75)
 }else{
  body=repeat(id==='match'?2:6,i=>{
   const x=id==='match'?89+60*i:35+i*34,y=60+Math.sin(i*3)*27
   return `<circle cx="${x}" cy="${y}" r="${id==='match'?41:24}" stroke="${['#427d70','#d29442','#ba6062'][i%3]}" stroke-width="8" fill="none"/>`+dot(x,y-4,6,'currentColor')+`<path d="M${x-11} ${y+12}q11 -18 22 0" fill="currentColor"/>`
  })
 }
 return `<svg aria-hidden="true" class="vista" viewBox="0 0 240 126">${body}</svg>`
}
