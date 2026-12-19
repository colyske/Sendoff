import {copyFile,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {validate} from './journal/core.mjs'
validate(JSON.parse(await readFile('journal/articles.json','utf8')))
await copyFile('node_modules/@simplewebauthn/browser/dist/bundle/index.umd.min.js','public/passkeys.js')
await copyFile('node_modules/@vercel/analytics/dist/index.mjs','public/analytics.mjs')
// Keep the local preview URL unchanged. Give each deployed checkout its own cache key.
if(process.env.VERCEL==='1'){
 const html=await readFile('public/index.html','utf8')
 const version=createHash('sha256').update(await readFile('public/app.js')).digest('hex').slice(0,16)
 await writeFile('public/index.html',html.replace(/src="\/app\.js(?:\?v=\w+)?"/,'src="/app.js?v='+version+'"'))
}
