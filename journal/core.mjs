import {createHash} from 'node:crypto'
export const origin='https://www.sendoff.site'
export const categories=['Committee','Fundraising','Travel','Remembrance']
export const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export function validate(articles){
 const seen=new Set()
 const unique=k=>{if(seen.has(k))throw Error('Duplicate journal entry');seen.add(k)}
 articles.forEach((a,i)=>{
  const body=a.sections.flat().join(' ')
  if(!categories.includes(a.category)||!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(a.slug)||
    a.day!==Math.max(0,i-3)||a.title.length<12||a.summary.length<40||a.sections.length<2||
    a.sections.some(s=>s.length!==2||!s[0].trim()||s[1].length<100)||body.split(/\s+/).length<80||
    /<|https?:|\bTODO\b|\b07\d{8}\b|\b01\d{8}\b/i.test(body+a.title+a.summary))throw Error('Review '+a.slug)
  unique(a.slug);unique(a.title.trim().toLowerCase());unique(createHash('sha256').update(body.toLowerCase().replace(/\W/g,'')).digest('hex'))
 })
}
export async function journalDb(publish=false,draft){
 const key=process.env.SENDOFF_KEY?.trim()
 if(!key)throw Error('Storage unavailable')
 const path=publish==='queue'?'sendoff_journal?select=title:article->>title,published,generated:article->>generatedOn&order=position.desc&limit=180':publish==='append'?'rpc/sendoff_append_guide':publish?'rpc/sendoff_publish':'sendoff_journal?select=article,published&published=not.is.null&order=published.desc,position.asc'
 const r=await fetch('https://dwxupaacuirfilcvugao.supabase.co/rest/v1/'+(publish==='daily'?'rpc/sendoff_daily_edition':publish==='ai'?'rpc/sendoff_publish_ai':publish==='release'?'rpc/sendoff_release_generated':path),{
  method:publish&&publish!=='queue'?'POST':'GET',headers:{apikey:key,...(key.startsWith('ey')?{Authorization:'Bearer '+key}:{}),'Content-Type':'application/json'},
  body:publish&&publish!=='queue'?JSON.stringify({draft}):undefined,signal:AbortSignal.timeout(6000),cache:'no-store'})
 if(!r.ok)throw Error('Journal unavailable')
 const data=await r.json()
 return publish?data:data.map(({article,published})=>({...article,published}))
}
export const address=a=>origin+'/blog/'+a.slug
export function xml(list,rss){
 const head='<?xml version="1.0" encoding="UTF-8"?>'
 if(rss)return head+'<rss version="2.0"><channel><title>Sendoff Journal</title><link>'+origin+'/blog</link><description>Practical guides for families in Kenya</description><language>en-KE</language>'+list.slice(0,30).map(a=>'<item><title>'+esc(a.title)+'</title><description>'+esc(a.summary)+'</description><link>'+address(a)+'</link><guid>'+address(a)+'</guid><pubDate>'+new Date(a.published).toUTCString()+'</pubDate></item>').join('')+'</channel></rss>'
 return head+'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+origin+'/blog</loc></url>'+list.map(a=>'<url><loc>'+address(a)+'</loc><lastmod>'+new Date(a.published).toISOString()+'</lastmod></url>').join('')+'</urlset>'
}
export function parseNews(body){
 const seen=new Set(),out=[]
 for(const [,item] of body.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)){
  const field=k=>(item.match(new RegExp('<'+k+'[^>]*>([\\s\\S]*?)</'+k+'>','i'))?.[1]||'').replace(/<!\[CDATA\[|\]\]>/g,'').replaceAll('&amp;','&').replaceAll('&#39;',"'").replaceAll('&quot;','"').trim()
  const link=field('link'),source=field('source'),title=field('title').replace(' - '+source,''),date=Date.parse(field('pubDate'))
  const key=title.toLowerCase().replace(/\W/g,'')
  if(!/^https:\/\/news\.google\.com\/rss\/articles\//.test(link)||!source||!key||seen.has(key)||!Number.isFinite(date)||date<Date.now()-45*86400000||!/funeral|bereavement|memorial|grief|burial|mourning/i.test(title)||/graphic|murder|crash|exhum|corpse|suicide|kill|fight|chaos|attack/i.test(title))continue
  seen.add(key);out.push({link,source,title,date})
 }
 return out.sort((a,b)=>b.date-a.date).slice(0,8)
}
export async function fresh(){
 const q='Kenya ("funeral planning" OR "bereavement support" OR "grief support" OR "memorial service" OR "funeral costs") when:45d'
 const r=await fetch('https://news.google.com/rss/search?hl=en-KE&gl=KE&ceid=KE:en&q='+encodeURIComponent(q),{signal:AbortSignal.timeout(4800)})
 return r.ok?parseNews(await r.text()):[]
}
