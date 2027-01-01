import {cards,route,sensitive} from './desk.mjs?v=786233ccb72e'
const root=document.createElement('div')
document.body.append(root)
const ui=root.attachShadow({mode:'open'})
ui.innerHTML='<link rel="stylesheet" href="/assets/vera.css?v=portrait1">'+
'<button id="launch" aria-haspopup="dialog"><span aria-hidden="true"></span>Ask VERA &middot; AI</button>'+
'<dialog aria-label="VERA sales and support"><header><div id="face" aria-hidden="true"><i></i></div><div id="identity"><strong>VERA</strong><small>BlvkWare AI assistant</small><span id="presence">Ready</span></div><button id="close" aria-label="Close">×</button></header>'+
'<section><div id="log" role="log"></div><div id="quick"><button>Stripe upgrade</button><button>Feed</button><button>Support</button><button>Meeting</button></div>'+
'<small id="thinking" aria-live="polite"></small><form id="chat"><input aria-label="Question" placeholder="Ask about a product" required maxlength="300"><button>Ask</button></form>'+
'<div id="sound"><button id="mic">Speak</button> <div id="listen"><label><input type="checkbox" id="voice"> Read aloud</label><div id="controls" hidden><button id="replay">Replay</button> <small id="audioNote" aria-live="polite"></small></div></div></div>'+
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
// Speech energy sampled at 60 ms intervals from the local MP3 recordings.
const poses={
 "book-0-78f930a436.mp3": "011222111222111100222112210210211111111110012112221111000",
 "book-1-a4013aabb3.mp3": "0222222221111121112222211101111122211111100001211212211001100",
 "book-2-9d38713aa2.mp3": "022222211122211011111111111000012122111111111000",
 "catalog-0-0ae985d545.mp3": "011022211221111000012222220222112111110122221111111121110000001212222011111221022210121111111011101210",
 "catalog-1-a2b052e527.mp3": "01121112212211211211111021222211111100",
 "catalog-2-47aed1bb6e.mp3": "012112222112222111111221112211221111000",
 "cordon-0-fc7037b7d0.mp3": "02221221101212101111111110000022122111112221222122211112221122111100000021221212222211211121110100",
 "cordon-1-299856ee97.mp3": "010122211111100022101112222210221112222211221221111110102111101100",
 "cordon-2-d4eb4ae477.mp3": "02212221111021111011111111000120222122222121111121111000",
 "cordon-e3a7f1276d.mp3": "001222201221111111012111221111000",
 "discount-0-2f5342f3f0.mp3": "012211211221121002111111011022221112221111100",
 "discount-1-21d344b940.mp3": "022222122222211111111100122221122211111122001111110000002222122222111111210112101111000",
 "discount-2-d9a1dfed96.mp3": "02211122002222122211101112212201121112100100",
 "discount-3-05fd5abf3a.mp3": "01212222211211221111111101211211221111111100",
 "evidence-0-60a0f3331a.mp3": "001222112221111210102221111111000222221221102102222112211111111000001221121110121101121111111111100",
 "evidence-1-025cae61ef.mp3": "01222221122212122111111211011000",
 "evidence-2-f721f6b53b.mp3": "012222222222111011111111111111100002201122112221111101110100",
 "evidence-3-30e6d20f50.mp3": "00121122202110000222122222122211222211211101111110110000000122221222221100211112111111111121121111222221110111111111111000",
 "feed-0-d5c0b43fae.mp3": "01112022222212221111222111101211100000002112112211222211212211111111100000221222221211222110122221111111111111111100",
 "feed-1-8c018727b1.mp3": "0221221221111111000222222101111011111100",
 "feed-2-c80cfa7eb5.mp3": "01221221221121111121111110000212112222111000",
 "file-0-4922bb833b.mp3": "0012222222211111111100000221222212212221111120012111101111211111100",
 "file-1-0ab7c48561.mp3": "0022222222210222111122210221112221111111000000022222120022222211221111222211100001212221011201212211211111111000",
 "file-3a2917182d.mp3": "002222221112111111001211122211211110000",
 "hallux-0-1058f7b0ce.mp3": "0122011212112111000001222212222111221122122212111111111111211111111110000002211222220022111122222112222112222212101211111110001211122111111000",
 "hallux-1-3daf776de7.mp3": "02212221211121212211111111000222221211211110000",
 "hallux-2-16a3e2d20b.mp3": "0222212222222102111122122112111110000002111222220022111222221121221112110000221211111111001100",
 "hallux-91ce639c92.mp3": "0012122121122111121111110012212211011100",
 "hello-570ad7d6bc.mp3": "00122221022212211110000000221222211200122222221122122111001111102221121112221111111100000022222220121111100",
 "human-0-628bbbb186.mp3": "01212221102222012210111111111000002211122022112211110100",
 "human-1-8eab0c446b.mp3": "011122112221111110000012211211122111100222211212211111111212111111111000012222121122121121111100",
 "human-2-5532dc9665.mp3": "001212221122112221111000",
 "invoice-0-5c66c8c677.mp3": "00222212221012201221111111111110000000121221112122211222202102212221122211111222112111111101111111122111011100",
 "invoice-1-481b1e902c.mp3": "011221222111211000001212112211211122110121111100",
 "invoice-2-e176d57de9.mp3": "0121102221111122111111101000",
 "invoice-3-635a91998a.mp3": "00122222012111011101221222211222111111100",
 "mic-error-eca7c761ba.mp3": "0112221221121021122212211111000000022211122110221112111112111000",
 "payment-0-a654bf7bc6.mp3": "022222111220112222111111111000022202202212221222111110122211111111211110000",
 "payment-1-0d335c13fd.mp3": "01112221121212211222211122210111000",
 "payment-2-27e133a374.mp3": "0111211211221110121012211111010111110000012212101122211110021122222212221111011110000",
 "payment-3-3d72457183.mp3": "01211012222111212112112111111000",
 "pricing-0-6e028141af.mp3": "00222211110011221221222211101211111100011122101211110111112222200221011222221121211112111101210111111111001100",
 "pricing-1-9f81a2a1c7.mp3": "0012211122210222112111111100",
 "pricing-2-329ce05f15.mp3": "0122222112211111122111110000022022122211211211111011122222111111111000",
 "privacy-0-b380d90230.mp3": "0122112202211110011221111111111000001221222220121112222111222111111011111000",
 "privacy-1-7b6224e791.mp3": "01221102112221122111111000",
 "privacy-2-55ee371df9.mp3": "022211012212112211001112112122211111221111111000",
 "privacy-alert-7e826260f3.mp3": "00122211222221112222211112111111000000222221121111111222111111111100",
 "refund-0-0b037d7aeb.mp3": "01222212112221101211111100000022211221221222222111111111101222210101210121112101110100",
 "refund-1-079c892447.mp3": "0021122211222211122100111211221210211111100",
 "scope-0-e7393c45bf.mp3": "01122211221221111111111000022222002211111011111021111000",
 "scope-1-d5868625f9.mp3": "022112211221121112221122111221110000002221222220222221022211112211111100",
 "scope-2-d91b946357.mp3": "0222222112221021111111000021210112112111022112211111111110100",
 "scope-3-089ea384cc.mp3": "01200222211100000222122211112111121222222221211111110111011021110000",
 "stripe-0-13d0b2c018.mp3": "00220122222212221111110122212111122212212111111110000002220120022220122211210011111100",
 "stripe-1-b455229745.mp3": "022122022212122111111110111110000012221021111111100000121122222122111111111101000121211222122222211111110212102121110211111000",
 "stripe-2-c300a6b530.mp3": "01211122212221122220011111112120121121111000",
 "support-0-fc6a72e2d3.mp3": "00222211122111111111000001222212221212210022211022211211112112111111211111000",
 "support-1-3a78cb0a6c.mp3": "002222212211111001211220112111211210111000",
 "support-2-76ec3d9a2c.mp3": "002222211211211111111100001221112222111112121111111100",
 "support-3-7635f624bc.mp3": "02212220022121101000001122222222221211222112211122210111100012211012110121011100",
 "watchpin-0-1715ae2f90.mp3": "022112210122222112201121122122011111111100000022122222211220111211001211222121111211111100",
 "watchpin-1-a586e511fe.mp3": "0122212212101111100001211111222210221111222211222211210111111111101100",
 "watchpin-2-929e783d05.mp3": "012222222211121111222122121111111111001101211111111000002222111111111000",
 "watchpin-3-4c33c6f9fa.mp3": "020122212111222211111111000002111222222212211111100",
 "watchpin-6eca547a2a.mp3": "002212222121112111111100012112221101111000"
}
const face=$('#face'), motion=matchMedia('(prefers-reduced-motion: reduce)')
let frame
function presence(){
 $('#presence').textContent=recognition?'Listening':pending?'Checking guide':dialog.classList.contains('talk')?'Speaking':'Ready'
}
function rest(){
 cancelAnimationFrame(frame)
 face.dataset.pose='0'
 dialog.classList.remove('talk')
 presence()
}
function animate(player){
 rest()
 dialog.classList.add('talk')
 presence()
 const track=poses[player.src.split('/').pop()]
 function tick(){
  if(active!==player||player.paused||!dialog.open)return rest()
  const pose=motion.matches?'0':track?.[Math.floor(player.currentTime/.06)]||'0'
  if(face.dataset.pose!==pose)face.dataset.pose=pose
  frame=requestAnimationFrame(tick)
 }
 tick()
}
function silence(){
 const player=active
 active=null
 if(player){
  player.pause()
  player.removeAttribute('src')
  player.load()
 }
 replay.textContent='Replay'
 rest()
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
 player.onplaying=()=>{if(active===player)animate(player)}
 player.onwaiting=()=>{if(active===player)rest()}
 player.onended=()=>{
  if(active!==player)return
  if(!files.length)return silence()
  rest()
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
 presence()
}
async function ask(q){
 if(!q.trim())return
 cancelQuestion()
 silence()
 if(sensitive(q)||q.length>300)return say('Please remove email addresses, credentials and payment details.')
 say(q,true)
 const turn=pending=new AbortController()
 presence()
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
 recognition.onend=()=>{recognition=null;presence();$('#mic').textContent='Speak';if(dialog.open){if(transcript)ask(transcript);else if(failed)say('Voice input is unavailable. Please type your question instead.')}}
 $('#mic').textContent='Stop listening'
 try{recognition.start();presence()}catch{recognition=null;presence();$('#mic').textContent='Speak';say('Voice input is unavailable. Please type your question instead.')}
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
