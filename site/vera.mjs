import {cards,route,sensitive} from './desk.mjs'
const root=document.createElement('div')
document.body.append(root)
const ui=root.attachShadow({mode:'open'})
ui.innerHTML='<link rel="stylesheet" href="/assets/vera.css">'+
'<button id="launch" aria-haspopup="dialog">◉ Ask VERA · AI</button>'+
'<dialog aria-label="VERA sales and support"><header><svg width="50" height="50" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="29" fill="#d7f75e"/><rect x="9" y="11" width="42" height="38" rx="17" fill="#192016"/><g fill="#d7f75e"><ellipse cx="22" cy="26" rx="3" ry="5"/><ellipse cx="38" cy="26" rx="3" ry="5"/><rect id="mouth" x="24" y="37" width="12" height="2" rx="2"/></g></svg><strong>VERA<br><small>BlvkWare AI assistant</small></strong><button id="close" aria-label="Close">×</button></header>'+
'<section><div id="log" role="log"></div><div id="quick"><button>Stripe upgrade</button><button>Feed</button><button>Support</button><button>Meeting</button></div>'+
'<small id="thinking" aria-live="polite"></small><form id="chat"><input aria-label="Question" placeholder="Ask about a product" required maxlength="300"><button>Ask</button></form>'+
'<div><button id="mic">Speak</button> <div id="listen"><label><input type="checkbox" id="voice"> Read aloud</label><div id="controls" hidden><button id="replay">Replay</button> <small id="audioNote" aria-live="polite"></small></div></div></div>'+
'<small>Cloudflare AI uses your question and previous topic to select answers from our product guide. Microphone input may use your browser provider. Leave out secrets and personal data.</small>'+
'<details><summary>Contact the team</summary><form id="ticket"><select name="kind" aria-label="Request type"><option>Assessment</option><option>Support</option><option>Meeting</option><option>Invoice</option><option>Sales</option></select><input name="email" type="email" placeholder="Work email" aria-label="Reply email" maxlength="200" required><textarea name="note" aria-label="Request" required minlength="8" maxlength="600" rows="4"></textarea><input name="website" hidden><label><input name="consent" type="checkbox" required> Send only this form to BlvkWare for a reply. Requests are queued for up to 30 days. No charge or booking.</label><button>Submit request</button></form><p role="status"></p><a href="mailto:russ@blvkware.dev">russ@blvkware.dev</a> · <a href="/privacy/">Privacy</a></details></section></dialog>'
const $=s=>ui.querySelector(s),dialog=$('dialog'),ticket=$('#ticket'),voice=$('#voice'),log=$('#log'),field=$('#chat input')
let prior,recognition
import clips from './vera-clips.mjs'
let lastReply='', active
const replay=$('#replay'),note=$('#audioNote')
function silence(){
 const player=active
 active=null
 if(player){
  player.pause()
  player.removeAttribute('src')
  player.load()
 }
 replay.textContent='Replay'
 dialog.classList.remove('talk')
 note.textContent=''
}
function read(){
 silence()
 if(!lastReply||!dialog.open||!voice.checked||recognition)return
 const files=lastReply.split(/(?<=[.?]) /).map(s=>clips[s])
 if(clips[lastReply])files.splice(0,files.length,clips[lastReply])
 const file=files.every(Boolean)&&files.shift()
 if(!file){note.textContent='Audio unavailable for this reply.';return}
 const player=active=new Audio('/assets/vera/'+file)
 replay.textContent='Stop'
 player.onplaying=()=>{if(active===player)dialog.classList.add('talk')}
 player.onended=()=>{
  if(active!==player)return
  if(!files.length)return silence()
  player.src='/assets/vera/'+files.shift()
  player.play().catch(player.onerror)
 }
 player.onerror=()=>{
  if(active!==player)return
  silence()
  note.textContent='Audio unavailable. Tap Replay to try again.'
 }
 player.play().catch(player.onerror)
}
voice.onchange=()=>{$('#controls').hidden=!voice.checked;voice.checked?read():silence()}
replay.onclick=()=>active?silence():read()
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
 if(!user){lastReply=message;if(voice.checked)read()}
}
say("Hi, I'm Vera. I can help with pricing, a Stripe upgrade, or an API error. What are you working on?")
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
const intro={cordon:'For web pages, use Cordon.',hallux:'For package verification, use Hallux.',watchpin:'For M C P tools, use Watch Pin.',file:'For release files, use File Hunter.'}
let pending
function cancelQuestion(){
 pending?.abort()
 pending=null
 $('#thinking').textContent=''
}
async function ask(q){
 if(!q.trim())return
 cancelQuestion()
 silence()
 if(sensitive(q)||q.length>300)return say('Please remove email addresses, credentials and payment details.')
 say(q,true)
 const turn=pending=new AbortController()
 $('#thinking').textContent='Checking the product guide…'
 const timeout=setTimeout(()=>turn.abort(),5000)
 let parts=[]
 try{
  const r=await fetch('/vera/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q,prior}),signal:turn.signal})
  if(r.ok){
   const data=await r.json()
   if(Array.isArray(data.parts)&&data.parts.length<=4&&data.parts.every(p=>Object.hasOwn(cards,p.key)&&cards[p.key][1].split(/(?<=[.?]) /).includes(p.sentence)&&clips[p.sentence]))parts=data.parts
  }
 }catch{}finally{clearTimeout(timeout)}
 if(pending!==turn||!dialog.open)return
 cancelQuestion()
 const k=parts[0]?.key||route(q,prior)||(/demo|example|show me/i.test(q)?'evidence':'human')
 let [,answer,url]=cards[k]
 if(parts.length){
  const seen=new Set()
  const lines=[]
  for(const {key,sentence} of parts){
   if(!seen.has(key)&&intro[key]&&(prior!==key||parts.some(p=>p.key!==key)))lines.push(intro[key])
   seen.add(key)
   lines.push(sentence)
  }
  answer=lines.join(' ')
 }else if(k==='evidence')answer+=' For example, when two items renew on different dates, reading only the first item can schedule a reminder for the wrong day.'
 prior=k
 say(answer,false,url)
 const kind=({book:'Meeting',support:'Support',invoice:'Invoice',human:'Sales',refund:'Support',stripe:'Assessment',scope:'Assessment',feed:'Sales',catalog:'Sales'})[k]
 if(kind){ticket.kind.value=kind;hint()}
 if(['invoice','book','human'].includes(k))contact()
}
$('#chat').onsubmit=e=>{e.preventDefault();ask(field.value);field.value=''}
$('#quick').onclick=e=>{if(e.target.tagName==='BUTTON')ask(e.target.textContent)}
$('#launch').onclick=()=>dialog.showModal()
$('#close').onclick=()=>dialog.close()
function stop(){cancelQuestion();recognition?.abort();silence()}
dialog.onclose=stop
const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
$('#mic').hidden=!Speech
$('#mic').onclick=()=>{
 if(recognition){recognition.stop();return}
 stop()
 voice.checked=true
 $('#controls').hidden=false
 recognition=new Speech()
 recognition.lang='en-US'
 let transcript,failed
 recognition.onresult=e=>{transcript=e.results[0][0].transcript}
 recognition.onerror=e=>{failed=e.error!=='aborted'}
 recognition.onend=()=>{recognition=null;$('#mic').textContent='Speak';if(dialog.open){if(transcript)ask(transcript);else if(failed)say('Voice input is unavailable. Please type your question instead.')}}
 $('#mic').textContent='Stop listening'
 try{recognition.start()}catch{recognition=null;$('#mic').textContent='Speak';say('Voice input is unavailable. Please type your question instead.')}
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
function openAssessment(){if(location.hash==='#vera'){dialog.showModal();return}if(location.hash==='#assessment'){dialog.showModal();contact('Assessment')}}
window.addEventListener('hashchange',openAssessment)
document.querySelectorAll('a[href="#assessment"]').forEach(a=>a.onclick=e=>{e.preventDefault();dialog.showModal();contact('Assessment')})
openAssessment()
