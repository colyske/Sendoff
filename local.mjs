import {createServer} from 'node:http'
import {readFileSync,existsSync,writeFileSync,renameSync} from 'node:fs'
import handler from './api/page.mjs'
import {render} from './journal/render.mjs'
import {xml} from './journal/core.mjs'
const disk=process.argv[1]?.endsWith('local.mjs')?'preview.db':null
const memory=new Map(disk&&existsSync(disk)?JSON.parse(readFileSync(disk,'utf8')):[])
if(!process.env.SENDOFF_KEY)global.fetch=async(url,options)=>{
 const params=new URL(url).searchParams
 if((options.method||'GET')==='GET'&&params.get('slug')==='not.in.(owner,daniel)'){
 const offset=Number(params.get('offset'))
 return Response.json([...memory.values()].filter(r=>!['owner','daniel'].includes(r.slug)).slice(offset,offset+50).map(({slug,payload})=>({slug,...payload})))
 }
 const row=memory.get(params.get('slug')?.slice(3))
 if(options.method==='GET')return Response.json(row?[row]:[])
 const data=JSON.parse(options.body)
 if(options.method==='POST'&&memory.has(data.slug))return Response.json([],{status:409})
 if(options.method==='PATCH'&&row.revision+1!==data.revision)return Response.json([])
 memory.set(data.slug,data)
 if(disk){writeFileSync(disk+'.tmp',JSON.stringify([...memory]));renameSync(disk+'.tmp',disk)}
 return Response.json([data])
}
const server=createServer(async(req,res)=>{
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('X-Robots-Tag','noindex, nofollow')
 res.setHeader('Cache-Control','no-store')
 if(!/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host)){res.writeHead(403);return res.end()}
 const url=new URL(req.url,'http://localhost')
 if(['/rituals.css','/password-field.mjs','/activities.mjs','/vignettes.mjs','/rituals.mjs'].includes(url.pathname)){
 res.setHeader('Content-Type',url.pathname.endsWith('.css')?'text/css':'text/javascript')
 return res.end(readFileSync('public'+url.pathname))
 }
 if(['/journal.css','/sunset.jpg','/sendoff-logo.webp','/robots.txt'].includes(url.pathname)){
 res.setHeader('Content-Type',{'/journal.css':'text/css','/sunset.jpg':'image/jpeg','/sendoff-logo.webp':'image/webp','/robots.txt':'text/plain'}[url.pathname])
 return res.end(readFileSync('public'+url.pathname))
 }
 if(/^\/(blog(\/[^/]+)?|blog-feed\.xml|blog-sitemap\.xml|sitemap\.xml)$/.test(url.pathname)){
 const list=JSON.parse(readFileSync('journal/articles.json')).filter(a=>!a.day).map(a=>({...a,published:new Date().toISOString()}))
 const feed=url.pathname.endsWith('.xml')
 const body=feed?xml(list,url.pathname==='/blog-feed.xml'):render(list,{...Object.fromEntries(url.searchParams),slug:url.pathname.split('/')[2]})
 res.setHeader('Content-Type',(feed?'application/xml':'text/html')+'; charset=utf-8')
 if(!body)res.statusCode=404
 return res.end(body||'Guide unavailable')
 }
 if(req.url==='/api/page'){
 try{
 let s='';req.setEncoding('utf8');for await(const chunk of req){s+=chunk;if(s.length>900000)throw Error()}
 req.body=JSON.parse(s)
 }catch{res.writeHead(400);return res.end()}
 res.status=n=>{res.statusCode=n;return res}
 res.json=o=>{
 if(disk&&!process.env.SENDOFF_KEY&&o?.role==='Owner'&&Array.isArray(o.register)&&existsSync('private/settled.json')){
 o.liveSnapshot=JSON.parse(readFileSync('private/settled.json','utf8'))
 }
 res.setHeader('Content-Type','application/json');res.end(JSON.stringify(o))}
 return handler(req,res)
 }
 const type={'/doves.svg':'image/svg+xml','/tariff.mjs':'text/javascript','/app.js':'text/javascript','/style.css':'text/css','/lake.svg':'image/svg+xml','/sunset.jpg':'image/jpeg','/daniel.jpg':'image/jpeg'}[req.url]
 if(type&&!existsSync('public'+req.url)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',type||'text/html')
 const legal=['/terms','/privacy'].includes(req.url)
 res.end(readFileSync('public'+(type?req.url:legal?req.url+'.html':'/index.html')))
})
const port=Number(process.env.SENDOFF_PORT)||4195
server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port)).unref()


if(process.argv[1]?.endsWith('local.mjs'))server.ref()

