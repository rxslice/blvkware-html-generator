import {cards,route,sensitive} from './desk.mjs?v=786233ccb72e'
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
const clips={
 "Please remove email addresses, credentials and payment details.": "privacy-alert-7e826260f3.mp3",
 "Voice input is unavailable. Please type your question instead.": "mic-error-eca7c761ba.mp3",
 "Hi, I'm Vera. I can help with pricing, a Stripe upgrade, or an API error. What are you working on?": "hello-570ad7d6bc.mp3",
 "For web pages, use Cordon.": "cordon-e3a7f1276d.mp3",
 "For package verification, use Hallux.": "hallux-91ce639c92.mp3",
 "For M C P tools, use Watch Pin.": "watchpin-6eca547a2a.mp3",
 "For release files, use File Hunter.": "file-3a2917182d.mp3",
 "$1,500 once for one version change and up to five billing workflows.": "stripe-0-13d0b2c018.mp3",
 "We replay redacted samples, rank breakage, supply regression tests and propose one repair if we reproduce a failure.": "stripe-1-b455229745.mp3",
 "Which versions and workflows are you considering?": "stripe-2-c300a6b530.mp3",
 "42 strict field reads failed across 15 resource types in six public Stripe versions.": "evidence-0-60a0f3331a.mp3",
 "These are sample-level results.": "evidence-1-025cae61ef.mp3",
 "We have no measured customer loss or production incident count.": "evidence-2-f721f6b53b.mp3",
 "For example, when two items renew on different dates, reading only the first item can schedule a reminder for the wrong day.": "evidence-3-30e6d20f50.mp3",
 "Send the two version names and workflow descriptions first.": "scope-0-e7393c45bf.mp3",
 "After scope and timing are agreed, use redacted mappings or samples.": "scope-1-d5868625f9.mp3",
 "Even with no failures you get coverage and regression tests.": "scope-2-d91b946357.mp3",
 "Deployment, production access and ongoing monitoring are excluded.": "scope-3-089ea384cc.mp3",
 "The assessment is fixed at $1,500.": "discount-0-2f5342f3f0.mp3",
 "We can prioritize your five highest-risk workflows or review a different scope separately.": "discount-1-21d344b940.mp3",
 "Which workflow would be most expensive to interrupt?": "discount-2-d9a1dfed96.mp3",
 "I cannot approve discounts or custom terms.": "discount-3-05fd5abf3a.mp3",
 "The $1,500 monthly Feed is for gateways and registries embedding observed MCP changes.": "feed-0-d5c0b43fae.mp3",
 "Observations can lag publication.": "feed-1-8c018727b1.mp3",
 "Check a sample of your catalog before committing.": "feed-2-c80cfa7eb5.mp3",
 "The $495 analyst review covers up to 25 public endpoints.": "catalog-0-0ae985d545.mp3",
 "Check sample coverage before invoicing.": "catalog-1-a2b052e527.mp3",
 "This covers MCP endpoints only.": "catalog-2-47aed1bb6e.mp3",
 "Inspect MCP tool definitions for hidden instructions and permission changes.": "watchpin-0-1715ae2f90.mp3",
 "Live inspections cost $0.008 each.": "watchpin-1-a586e511fe.mp3",
 "Monitoring costs $1 per server per 30 days unless included.": "watchpin-2-929e783d05.mp3",
 "A printable tool-list audit is $49.": "watchpin-3-4c33c6f9fa.mp3",
 "Inspect public pages and HTML for hidden content before giving them to an agent.": "cordon-0-fc7037b7d0.mp3",
 "A page read costs $0.0016.": "cordon-1-299856ee97.mp3",
 "Review suspicious verdicts before relying on the content.": "cordon-2-d4eb4ae477.mp3",
 "Check packages, modules or DOIs against registries for $0.0008 per identifier.": "hallux-0-1058f7b0ce.mp3",
 "An unreachable registry is inconclusive.": "hallux-1-3daf776de7.mp3",
 "ORIGIN verifies URLs at $0.0024 each.": "hallux-2-16a3e2d20b.mp3",
 "Find release files, compare revisions and check published digests.": "file-0-4922bb833b.mp3",
 "Preview is free without an API key, limited to 30 requests per minute per IP per edge location.": "file-1-0ab7c48561.mp3",
 "HALLUX, CORDON and Watchpin share prepaid credits at $0.0008 each.": "pricing-0-6e028141af.mp3",
 "Packs start at $5.": "pricing-1-9f81a2a1c7.mp3",
 "Tell me the product you use or open the calculator for volume pricing.": "pricing-2-329ce05f15.mp3",
 "Use the published policy and request a billing review with the product and approximate date.": "refund-0-0b037d7aeb.mp3",
 "I cannot see your account or issue refunds.": "refund-1-079c892447.mp3",
 "For access errors, verify the endpoint and authentication header locally.": "support-0-fc6a72e2d3.mp3",
 "For rate limits, respect Retry-After.": "support-1-3a78cb0a6c.mp3",
 "For uncertain payments, check status before retrying.": "support-2-76ec3d9a2c.mp3",
 "Include product, time zone and sanitized error code in a support request.": "support-3-7635f624bc.mp3",
 "Choose a time on the connected booking page if available.": "book-0-78f930a436.mp3",
 "Otherwise request a meeting with your time zone and two windows.": "book-1-a4013aabb3.mp3",
 "Only a calendar confirmation reserves a slot.": "book-2-9d38713aa2.mp3",
 "We use PayPal invoices for the $1,500 one-time assessment.": "payment-0-a654bf7bc6.mp3",
 "Stripe is the API we review.": "payment-1-0d335c13fd.mp3",
 "The separate WatchPin Feed subscription uses Paddle at $1,500 per month.": "payment-2-27e133a374.mp3",
 "Which product are you considering?": "payment-3-3d72457183.mp3",
 "For the Stripe API assessment, request a one-time $1,500 USD PayPal invoice.": "invoice-0-5c66c8c677.mp3",
 "We confirm scope, recipient and timing first.": "invoice-1-481b1e902c.mp3",
 "This form takes no payment.": "invoice-2-e176d57de9.mp3",
 "For other products, include the product name.": "invoice-3-635a91998a.mp3",
 "Keep secrets, card details, personal records and raw payloads out of chat.": "privacy-0-b380d90230.mp3",
 "Use fictional examples.": "privacy-1-7b6224e791.mp3",
 "Ask for a review before sharing customer data.": "privacy-2-55ee371df9.mp3",
 "I can explain the product catalog and scope an assessment.": "human-0-628bbbb186.mp3",
 "Account changes, contract terms, guarantees and custom licensing need review by Russ.": "human-1-8eab0c446b.mp3",
 "What outcome do you need?": "human-2-5532dc9665.mp3"
}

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
