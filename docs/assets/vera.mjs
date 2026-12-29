import {cards,route,sensitive} from './desk.mjs?v=786233ccb72e'
const root=document.createElement('div')
document.body.append(root)
const ui=root.attachShadow({mode:'open'})
ui.innerHTML='<link rel="stylesheet" href="/assets/vera.css">'+
'<button id="launch" aria-haspopup="dialog">◉ Ask VERA · AI</button>'+
'<dialog aria-label="VERA sales and support"><header><svg width="50" height="50" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="29" fill="#d7f75e"/><rect x="9" y="11" width="42" height="38" rx="17" fill="#192016"/><g fill="#d7f75e"><ellipse cx="22" cy="26" rx="3" ry="5"/><ellipse cx="38" cy="26" rx="3" ry="5"/><rect id="mouth" x="24" y="37" width="12" height="2" rx="2"/></g></svg><strong>VERA<br><small>BlvkWare AI assistant</small></strong><button id="close" aria-label="Close">×</button></header>'+
'<section><div id="log" role="log"></div><div id="quick"><button>Stripe upgrade</button><button>Feed</button><button>Support</button><button>Meeting</button></div>'+
'<form id="chat"><input aria-label="Question" placeholder="Ask about a product" required maxlength="300"><button>Ask</button></form>'+
'<div><button id="mic">Speak</button> <label><input type="checkbox" id="voice"> Read aloud</label></div>'+
'<small>Chat stays in this tab. Voice may use your browser provider. Leave out secrets and personal data.</small>'+
'<details><summary>Contact the team</summary><form id="ticket"><select name="kind" aria-label="Request type"><option>Assessment</option><option>Support</option><option>Meeting</option><option>Invoice</option><option>Sales</option></select><input name="email" type="email" placeholder="Work email" aria-label="Reply email" maxlength="200" required><textarea name="note" aria-label="Request" required minlength="8" maxlength="600" rows="4"></textarea><input name="website" hidden><label><input name="consent" type="checkbox" required> Send only this form to BlvkWare for a reply. Requests are queued for up to 30 days. No charge or booking.</label><button>Submit request</button></form><p role="status"></p><a href="mailto:russ@blvkware.dev">russ@blvkware.dev</a> · <a href="/privacy/">Privacy</a></details></section></dialog>'
const $=s=>ui.querySelector(s),dialog=$('dialog'),ticket=$('#ticket'),voice=$('#voice'),log=$('#log'),field=$('#chat input')
let prior,recognition
function say(message,user=false,url){
 const p=document.createElement('p')
 p.textContent=message
 if(user)p.className='user'
 if(url){
 const a=document.createElement('a')
 a.textContent=url==='#request'?'Contact team':'View details'
 a.href=url.startsWith('#')&&url!=='#request'?'/stripe-upgrade-assessment/':url
 if(url==='#request')a.onclick=e=>{e.preventDefault();contact()}
 p.append(' ',a)
 }
 log.append(p)
 while(log.children.length>20)log.firstChild.remove()
 log.scrollTop=log.scrollHeight
 if(!user&&voice.checked&&window.speechSynthesis){
 speechSynthesis.cancel()
 const u=new SpeechSynthesisUtterance(message)
 u.onstart=()=>dialog.classList.add('talk')
 u.onend=u.onerror=()=>dialog.classList.remove('talk')
 speechSynthesis.speak(u)
 }
}
say('I’m VERA. I can explain pricing, walk through a Stripe upgrade or help troubleshoot an API error. What are you working on?')
function hint(){
 ticket.note.placeholder=({Assessment:'Current and target Stripe versions, plus one billing workflow',Invoice:'Product, scope and billing contact role',Meeting:'Topic, time zone and two available times',Support:'Product, error code and time. No keys or logs.',Sales:'Product, expected volume and timeline'})[ticket.kind.value]
}
ticket.kind.onchange=hint
hint()
function contact(kind){
 if(kind)ticket.kind.value=kind
 hint()
 $('details').open=true
 ticket.email.focus()
 $('details').scrollIntoView({block:'nearest'})
}
function ask(q){
 if(!q.trim())return
 if(sensitive(q))return say('Please remove email addresses, credentials and payment details.')
 say(q,true)
 let k=route(q,prior)||(/demo|example|show me/i.test(q)?'evidence':'human')
 prior=k
 let [,answer,url]=cards[k]
 if(k==='evidence')answer+=' For example, when two items renew on different dates, reading only the first item can schedule a reminder for the wrong day.'
 say(answer,false,url)
 const kind=({book:'Meeting',support:'Support',invoice:'Invoice',human:'Sales',refund:'Support',stripe:'Assessment',scope:'Assessment',feed:'Sales',catalog:'Sales'})[k]
 if(kind){ticket.kind.value=kind;hint()}
 if(['invoice','book','human'].includes(k))contact()
}
$('#chat').onsubmit=e=>{e.preventDefault();ask(field.value);field.value=''}
$('#quick').onclick=e=>{if(e.target.tagName==='BUTTON')ask(e.target.textContent)}
$('#launch').onclick=()=>dialog.showModal()
$('#close').onclick=()=>dialog.close()
function stop(){recognition?.abort();if(voice.checked)window.speechSynthesis?.cancel();dialog.classList.remove('talk')}
dialog.onclose=stop
voice.onchange=()=>{if(!voice.checked){window.speechSynthesis?.cancel();dialog.classList.remove('talk')}}
if(!window.speechSynthesis)voice.parentElement.hidden=true
const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
$('#mic').hidden=!Speech
$('#mic').onclick=()=>{
 if(recognition){recognition.stop();return}
 stop()
 recognition=new Speech()
 recognition.lang='en-US'
 recognition.onresult=e=>{if(dialog.open)ask(e.results[0][0].transcript)}
 recognition.onerror=()=>say('Voice unavailable. Type your question instead.')
 recognition.onend=()=>{recognition=null;$('#mic').textContent='Speak'}
 $('#mic').textContent='Stop listening'
 recognition.start()
}
ticket.onsubmit=async e=>{
 e.preventDefault()
 const status=$('[role=status]'),submit=$('#ticket button')
 if(submit.disabled)return
 if(sensitive(ticket.note.value)){status.textContent='Remove personal data or credentials.';return}
 submit.disabled=true
 status.textContent='Sending…'
 try{
 const r=await fetch('/vera/intake',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...Object.fromEntries(new FormData(ticket)),consent:true}),signal:AbortSignal.timeout(9000)})
 if(r.status===422){status.textContent='Check your email format and remove sensitive details.';return}
 const {ref}=await r.json()
 if(!r.ok||!/^[0-9a-f]{20}$/.test(ref))throw Error()
 status.textContent='Received • '+ref+'. Keep this reference. We will review your request by email.'
 ticket.reset();hint()
 }catch{status.textContent='Receipt unconfirmed. Email Russ below and mention the attempted submission.'}
 finally{submit.disabled=false;status.scrollIntoView({block:'nearest'})}
}
function openAssessment(){if(location.hash==='#assessment'){dialog.showModal();contact('Assessment')}}
window.addEventListener('hashchange',openAssessment)
document.querySelectorAll('a[href="#assessment"]').forEach(a=>a.onclick=e=>{e.preventDefault();dialog.showModal();contact('Assessment')})
openAssessment()
