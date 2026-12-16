import {categories,esc,address,origin} from './core.mjs'

const date=d=>new Date(d).toLocaleDateString('en-GB',{dateStyle:'medium',timeZone:'Africa/Nairobi'})
const tag=a=>`<small>${a.category} &nbsp;·&nbsp; ${date(a.published)}</small>`
const link=(topic='',page=1)=>'/blog'+(topic||page>1?'?'+new URLSearchParams({...topic?{topic}:{},...page>1?{page}:{}}).toString().replaceAll('&','&amp;'):'')
const card=(a,lead=false)=>`<a class="${lead?'feature':'story'} c${categories.indexOf(a.category)}" href="/blog/${a.slug}">${lead?'<div class="art"><img src="/doves.svg" alt=""></div>':''}<div>${tag(a)}<h2>${esc(a.title)}</h2><p>${esc(a.summary)}</p><b>Read guide &nbsp; →</b></div></a>`
const grid=rows=>`<div class="grid">${rows.map(a=>card(a)).join('')}</div>`
export function render(list,{slug,topic,page},news=[]){
 const a=slug&&list.find(x=>x.slug===slug)
 if(slug&&!a||topic&&!categories.includes(topic)||!list.length)return null
 const selected=topic?list.filter(x=>x.category===topic):list
 const n=Number(page||1),pages=Math.ceil(selected.length/7)
 if(!Number.isSafeInteger(n)||n<1||n>pages)return null
 const [lead,...rows]=selected.slice((n-1)*7,n*7)
 const title=a?a.title:topic||'The Sendoff Journal'
 const desc=a?a.summary:'Practical guides for Kenyan families arranging a funeral, raising funds and remembering a loved one.'
 const canonical=a?address(a):origin+link(topic,n)
 const related=a&&list.filter(x=>x!==a).sort((x,y)=>Number(y.category===a.category)-Number(x.category===a.category)).slice(0,3)
 return `<!doctype html><html lang="en-KE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · Sendoff Kenya</title>
 <meta name="description" content="${esc(desc)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${origin}/sunset.jpg"><meta property="og:url" content="${canonical}"><meta property="og:type" content="${a?'article':'website'}">
 <link rel="canonical" href="${canonical}"><link rel="alternate" type="application/rss+xml" title="Sendoff Journal" href="/blog-feed.xml"><link rel="stylesheet" href="/journal.css"><link rel="icon" href="/favicon.ico"></head>
 <body><header><a href="/" aria-label="Sendoff home"><img width="144" src="/sendoff-logo.webp" alt="Sendoff"></a><a class="pill" href="/#create">Create a memorial</a></header><main>
 ${a?`<article itemscope itemtype="https://schema.org/Article"><a href="/blog">← All guides</a><div class="cover"><small>${a.category}</small><h1 itemprop="headline">${esc(title)}</h1><p>${esc(desc)}</p><time itemprop="datePublished" datetime="${a.published}">${date(a.published)}</time> &nbsp;·&nbsp; Sendoff Editorial</div>
 <div class="copy" itemprop="articleBody">${a.sections.map(([h,p])=>`<h2>${esc(h)}</h2><p>${esc(p)}</p>`).join('')}</div>
 <a class="pill" href="https://wa.me/?text=${encodeURIComponent(title+'\n'+address(a))}" rel="noopener">Share on WhatsApp ↗</a></article><h2>More for your family</h2>${grid(related)}`:
 `<section class="hero"><small>Family guides &nbsp; / &nbsp; Kenya</small><h1>The Sendoff <i>Journal</i></h1><p>${desc}</p></section>
 <nav aria-label="Topics">${['',...categories].map(c=>`<a ${c===(topic||'')?'aria-current="page"':''} href="${link(c)}">${c||'All guides'}</a>`).join('')}</nav>
 ${card(lead,true)}${grid(rows)}
 ${pages>1?`<nav aria-label="Pages">${n>1?`<a href="${link(topic,n-1)}">← Newer</a>`:''}<span>${n} of ${pages}</span>${n<pages?`<a href="${link(topic,n+1)}">Older →</a>`:''}</nav>`:''}
 ${news.length&&!topic&&n===1?`<aside><small>From other publications</small><h2>Fresh reads from Kenya</h2><p>Selected automatically from Google News. Links open the original publications.</p>${news.map(x=>`<a href="${esc(x.link)}" rel="noopener noreferrer nofollow" target="_blank"><span>${esc(x.source)} · ${date(x.date)}</span>${esc(x.title)} ↗</a>`).join('')}</aside>`:''}`}
 </main><footer><div><b>Sendoff &nbsp; · &nbsp; Kenya</b><a href="/blog">All guides</a><a href="/blog-feed.xml">RSS feed</a><a href="/terms">Terms</a><a href="/privacy">Privacy</a></div></footer></body></html>`
}
