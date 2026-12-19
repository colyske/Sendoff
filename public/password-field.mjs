let fieldNumber=0
export function passwordField(label,name,fresh=false,limits="minlength="+(fresh?15:14)+" maxlength=128"){
 const id='sendoff-pw-'+(++fieldNumber)
 return `<div class="passwordField"><label for="${id}">${label}</label><div><input id="${id}" name="${name}" type=password required ${limits} autocomplete="${fresh?'new':'current'}-password" autocapitalize=none spellcheck=false><button type=button class="revealPassword" aria-controls="${id}" aria-label="Show ${label.toLowerCase()}">Show</button></div></div>`
}

document.addEventListener('click',e=>{
  const toggle=e.target.closest('button.revealPassword')
  if(toggle){
   const input=toggle.previousElementSibling
   const visible=input.type==='password'
   input.type=visible?'text':'password'
   toggle.textContent=visible?'Hide':'Show'
   toggle.setAttribute('aria-label',toggle.textContent+' '+input.labels[0].textContent.toLowerCase())
   return
  }
})
