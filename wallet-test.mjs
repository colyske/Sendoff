import assert from 'node:assert/strict'
import {maxTransfer,b2cFee} from './public/tariff.mjs'
assert.equal(maxTransfer(400,1),4)
assert.equal(maxTransfer(400),0)
assert.equal(maxTransfer(9800),98)
assert.equal(maxTransfer(500000)-5*maxTransfer(100000),16)
for(const [end,cost] of [[100,0],[1500,5],[5000,9],[20000,11],[250000,13]]){
 assert.equal(b2cFee(end),cost)
 assert.equal(maxTransfer((end+cost)*100),end)
 assert.equal(maxTransfer((end+cost)*100-1),end-1)
 if(end<250000)assert.ok(b2cFee(end+1)>cost)
}
assert.throws(()=>b2cFee(250001))
console.log('Withdrawal, batching and tariff boundaries passed')
