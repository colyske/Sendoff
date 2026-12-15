export const standard=[[100,0],[1500,5],[5000,9],[20000,11],[250000,13]]
export function validRates(bands){
 return Array.isArray(bands)&&bands.length>0&&bands.length<=20&&bands.every((pair,i)=>Array.isArray(pair)&&pair.length===2&&pair.every(Number.isSafeInteger)&&pair[0]>(bands[i-1]?.[0]||0)&&pair[1]>=0&&pair[1]<=10000)&&bands.at(-1)[0]===250000
}
export function b2cFee(amount,bands=standard){
 if(!Number.isInteger(amount)||amount<1||amount>250000)throw Error('Invalid M-Pesa amount')
 return bands.find(([limit])=>amount<=limit)[1]
}
export function maxTransfer(minor,minimum=10,bands=standard){
 const balance=Math.floor(minor/100)
 for(let i=bands.length-1;i>=0;i--){
 const amount=Math.min(bands[i][0],balance-bands[i][1])
 if(amount>=minimum&&amount>(bands[i-1]?.[0]||0))return amount
 }
 return 0
}
