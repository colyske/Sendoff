import assert from 'node:assert/strict'
import {verifyProviderPayment as verify} from './daraja.mjs'
import {slugFromHost} from './routing.mjs'
const query=(data={},environment='simulation')=>verify('abc','id',70000,'KES',{environment,merchantRequestId:'merchant'},()=>({ok:true,result:{CheckoutRequestID:'abc',MerchantRequestID:'merchant',ResponseCode:'0',ResultCode:0,...data}}))
assert.equal(query().eventId,'stk-query:abc')
assert.equal(query().amountMinor,70000)
assert.throws(()=>query({},'live'))
assert.throws(()=>query({CheckoutRequestID:'xyz'}))
assert.throws(()=>query({MerchantRequestID:'other'}))
assert.equal(query({ResultCode:1032}).terminal,true)
assert.equal(query({ResultCode:4999}).verified,false)
assert.equal(query({ResponseCode:1}).verified,false)
assert.equal(slugFromHost('someone.sendoff.site'),'someone')
assert.equal(slugFromHost('admin.sendoff.site'),'')
assert.equal(slugFromHost('abc.joinourwedding.site'),'')
console.log('11 assertions passed')
