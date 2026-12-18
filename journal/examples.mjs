const clock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
const scenarios=[
 ['Volunteer shifts for a busy welcome desk','Committee',seed=>{
  const teams=3+seed%2,people=teams*2,start=480,step=45,finish=start+teams*step
  const slots=Array.from({length:teams},(_,i)=>`Pair ${i+1} from ${clock(start+i*step)} to ${clock(start+(i+1)*step)}`)
  return {
   summary:`A sample rota for ${people} volunteers, with time for each person to attend the service.`,
   sections:[
    ['Begin with the time everyone wants to be seated',`Imagine a family expecting visitors from ${clock(start)} for a service beginning at ${clock(finish+15)}. The people greeting guests are also friends and relatives who want to be inside when the first song begins. Set a firm finish at ${clock(finish)}. That leaves a quarter of an hour to put away the register, find a seat and take a breath.`],
    [`Split ${finish-start} minutes between ${teams} pairs`,`With ${people} volunteers, each pair can cover ${step} minutes. Here is a rota to copy into the committee WhatsApp group. ${slots.join('. ')}. Ask one person in each pair to stay by the register while the other walks guests to their seats or helps them find the family. Swap roles halfway through if standing becomes tiring.`],
    ['Practise the changeover',`The first handover comes at ${clock(start+step)}. Ask the next pair to come over at ${clock(start+step-5)} so they can see where spare programmes are kept and who is waiting for assistance. A useful handover might be “The next van is coming through the side gate. Two seats near the aisle are still free.” At ${clock(finish)}, leave a sign pointing late arrivals towards the entrance rather than asking the final pair to miss the service.`]
   ]}
 }],
 ['Making room for several speakers in a short tribute session','Remembrance',seed=>{
  const speakers=4+seed%3,minutes=3,block=speakers*(minutes+1)+5
  return {summary:`A worked ${block}-minute order of tributes that gives each speaker a little breathing room.`,sections:[
   ['Agree on the space first',`Imagine that the family has set aside ${block} minutes for spoken memories. Before inviting people to take the microphone, reserve five minutes for the introduction and a quiet pause at the end. That leaves ${block-5} minutes. Ask the person guiding the service to keep that space open even if an earlier item takes longer than expected.`],
   ['Count the walk to the front',`In this example ${speakers} people would like to speak. Allow one minute per person for walking up, settling in and passing the microphone. That leaves ${speakers*minutes} minutes of speaking time, or ${minutes} minutes each. A speaker might choose one vivid memory and close with something the person taught them. Share the timing privately the day before so nobody learns about it from a signal across the room.`],
   ['Make a kind alternative available',`Ask each person whether they would prefer to read, have a friend speak for them or share their words in writing. If two speakers decide on the morning to have their memories read together, keep the spare ${2*(minutes+1)} minutes available for that reading. A reader may need to pause. Let the person who wrote the piece decide whether to include it on the memorial later.`]
  ]}
 }],
 ['Editing a family photo display for a small hall','Remembrance',seed=>{
  const boards=3+seed%2,per=6,spaces=boards*per
  return {summary:`How to choose ${spaces} photographs for a display while keeping the rest of the collection together.`,sections:[
   ['Measure the space with paper',`Lay out six blank sheets where one display board will stand. Leave room underneath each sheet for a place, an approximate year and a short caption. Walk back to the doorway to check the spacing. In this example there are ${boards} boards with space for ${per} photographs each, giving the family ${spaces} places to fill. Use copies and keep the originals with one relative.`],
   ['Leave space for late arrivals',`Keep one place on each board free until the evening before the gathering. That gives you ${spaces-boards} photographs to choose now and ${boards} places for pictures that relatives may bring from home. Start with different parts of the person’s life. A photograph taken at work might bring back a story that nobody in the immediate family has heard before.`],
   ['Check the captions together',`Invite one person from each side of the family to read the captions and check the names. If there is a disagreement about a year, use the location alone. Keep a folder for the photographs that did not fit. At the end of the gathering, count the ${spaces} display copies back into the folder and make sure any borrowed photographs go home with the right people.`]
  ]}
 }]
]
function workedGuide(titles,today){
 const item=scenarios.find(([title])=>!titles.includes(title))
 if(!item)return null
 const [title,category,generate]=item
 return {title,category,slug:title.toLowerCase().replaceAll(' ','-'),...generate(Math.floor(Date.parse(today)/86400000))}
}

export {workedGuide}
