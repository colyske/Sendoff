import {journalDb,fresh,xml} from '../journal/core.mjs'
import {render} from '../journal/render.mjs'
export default async function handler(req,res){
 res.setHeader('X-Content-Type-Options','nosniff')
 if(!['GET','HEAD'].includes(req.method))return res.status(405).end()
 const {slug,topic,page,format}=req.query
 try{
  const list=await journalDb()
  if(!list.length)throw Error()
  const feed=format==='rss'||format==='sitemap'
  const news=feed||slug||topic||page?[]:await fresh().catch(()=>[])
  const body=feed?xml(list,format==='rss'):render(list,{slug,topic,page},news)
  if(!body)return res.status(404).end('Guide unavailable')
  res.setHeader('Content-Type',(feed?format==='rss'?'application/rss+xml':'application/xml':'text/html')+'; charset=utf-8')
  res.setHeader('Cache-Control','public, max-age=0, s-maxage=300, stale-while-revalidate=60')
  res.end(req.method==='HEAD'?'':body)
 }catch{res.status(503).end('The journal is temporarily unavailable.')}
}
