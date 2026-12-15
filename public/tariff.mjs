// Wedding's registered-user BusinessPayment bands. Inputs in whole KES.
export function b2cFee(amount){
 if(!Number.isInteger(amount)||amount<1||amount>250000)throw Error('Invalid M-Pesa amount')
 return amount<=100?0:amount<=1500?5:amount<=5000?9:amount<=20000?11:13
}
// Use the automatic queue's KSh 10 threshold for treasurers.
// Explicit fee withdrawals may use the registered-user KSh 1–49 band.
export function maxTransfer(minor,minimum=10){
 let amount=Math.min(250000,Math.floor(minor/100))
 while(amount>=minimum){
 if((amount+b2cFee(amount))*100<=minor)return amount
 amount--
 }
 return 0
}
