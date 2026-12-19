import {chromium} from 'playwright'
import assert from 'node:assert/strict'
delete process.env.SENDOFF_KEY
process.env.SENDOFF_PORT='4237'
await import('./local.mjs')
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 page.setDefaultTimeout(4000)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 const click=s=>page.locator(s).first().click()
 await page.goto('http://127.0.0.1:4237/m/jasper#give/candle')
 const pick='#way-candle [data-a="choose:candle:0"]'
 await page.waitForSelector(pick)
 await page.screenshot({path:'private/candle.png'})
 assert(await page.evaluate(()=>document.body.scrollWidth<=390))
 for(const approve of [false,true]){
 await click(pick)
 await click('#tryGoal button[type=submit],#tryGoal button.solid')
 await click('.simScreen [data-a="'+(approve?'approveDemo':'close')+'"]')
 }
 await page.waitForSelector('dialog[open]:not(:has(.simScreen))')
 assert.match(await page.locator('dialog').innerText(),/KSh 50 added/)
 await page.reload()
 await page.waitForSelector(pick)
 assert.match(await page.locator('#way-candle').innerText(),/19 candles lit/)
 console.log('PASS mobile cancellation, approval and shared count after reload')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
