import {cards,route,sensitive} from './desk.mjs?v=786233ccb72e'
const root=document.createElement('div')
document.body.append(root)
const ui=root.attachShadow({mode:'open'})
ui.innerHTML='<link rel="stylesheet" href="/assets/vera.css?v=speech2">'+
'<button id="launch" aria-haspopup="dialog"><span aria-hidden="true"></span>Ask VERA &middot; AI</button>'+
'<dialog aria-label="VERA sales and support"><header><div id="face" aria-hidden="true"><b></b><em></em><i></i></div><div id="identity"><strong>VERA</strong><small>BlvkWare AI assistant</small><span id="presence">Ready</span></div><button id="close" aria-label="Close">×</button></header>'+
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
const face=$('#face'), motion=matchMedia('(prefers-reduced-motion: reduce)')
let frame,context
function presence(){
 $('#presence').textContent=recognition?'Listening':pending?'Checking guide':dialog.classList.contains('talk')?'Speaking':active?'Preparing audio':'Ready'
}
const clamp=x=>Math.max(0,Math.min(1,x))
function pose(open=0,round=0){
 face.dataset.pose=open>.59?'2':open>.08?'1':'0'
 face.style.setProperty('--part',clamp(open*3.3).toFixed(3))
 face.style.setProperty('--wide',clamp((open-.32)*1.55).toFixed(3))
 face.style.setProperty('--width',(1-.12*round).toFixed(3))
}
function silence(){
 const run=active
 active=null
 run?.abort()
 cancelAnimationFrame(frame)
 pose()
 dialog.classList.remove('talk')
 replay.textContent='Replay'
 note.textContent=''
 presence()
}
// Measure voiced energy, brightness and low-frequency dominance every 10 ms.
// The lip cues are acoustic estimates. No transcript or microphone data is sent.
function analyze(buffer){
 const samples=buffer.getChannelData(0),rate=buffer.sampleRate,hop=Math.round(rate/100)
 const low=1-Math.exp(-2*Math.PI*500/rate),mid=1-Math.exp(-2*Math.PI*2450/rate)
 let bass=0,body=0
 const frames=[]
 for(let i=0;i<samples.length;i+=hop){
  let energy=0,high=0,bottom=0
  for(let j=i;j<Math.min(i+hop,samples.length);j++){
   const x=samples[j]
   bass+=low*(x-bass)
   body+=mid*(x-body)
   energy+=x*x
   high+=(x-body)**2
   bottom+=bass*bass
  }
  frames.push({level:Math.sqrt(energy/hop),hiss:high/(energy+1e-8),low:bottom/(energy+1e-8)})
 }
 const levels=frames.map(f=>f.level).sort((a,b)=>a-b)
 const ref=Math.max(.01,levels[Math.floor(levels.length*.93)])
 const voiced=f=>f.level>ref*.024
 const onset=frames.findIndex(voiced)
 if(onset<0)throw Error('Silent clip')
 const first=Math.max(0,onset-5)
 const last=Math.min(frames.length,frames.findLastIndex(voiced)+9)
 for(const f of frames){
  const power=clamp((f.level/ref-.035)*1.15)
  f.open=Math.sqrt(power)*(1-.76*clamp(f.hiss*1.7))
  f.round=clamp((f.low-.36)*2.1)*clamp(power*4)
  f.deEss=clamp((f.hiss-.28)*2)*clamp(f.level/ref*5)
 }
 // Level clips consistently and soften bright consonants with a smooth gain envelope.
 const gain=Math.min(2,.155/ref)
 let scale=gain
 for(let i=0;i<samples.length;i++){
  const f=frames[Math.floor(i/hop)]
  scale+=(gain*(1-.32*f.deEss)-scale)*200/rate
  const x=samples[i]*scale
  samples[i]=Math.abs(x)<.74?x:Math.sign(x)*(.74+.23*Math.tanh((Math.abs(x)-.74)/.23))
 }
 const offset=first/100
 return {buffer,frames,offset,duration:Math.min(buffer.duration,last/100)-offset}
}
function draw(run){
 if(active!==run)return
 const stamp=context.getOutputTimestamp?.()
 const now=stamp?.performanceTime>0?stamp.contextTime+(performance.now()-stamp.performanceTime)/1000:context.currentTime-(context.outputLatency||0)
 const clip=run.timeline.find(c=>now>=c.start-.04&&now<c.end)
 if(clip&&!motion.matches){
  const index=Math.round(100*(now-clip.start+clip.offset+.03))
  let open=0,round=0
  for(let i=-3;i<=3;i++){
   const f=clip.frames[index+i]
   if(!f)continue
   const weight=(4-Math.abs(i))/16
   open+=weight*f.open
   round+=weight*f.round
  }
  pose(open,round)
 }else pose()
 if(run.done&&now>=run.end)return silence()
 frame=requestAnimationFrame(()=>draw(run))
}
function unlock(){
 if(!window.AudioContext)return
 context??=new AudioContext({latencyHint:'interactive'})
 if(context.state!=='running')context.resume().catch(()=>{})
}
async function read(){
 silence()
 if(!lastReply||!dialog.open||!voice.checked||recognition)return
 const files=clips[lastReply]?[clips[lastReply]]:lastReply.split(/(?<=[.?]) /).map(s=>clips[s])
 if(!files.every(Boolean)){note.textContent='Audio unavailable for this reply.';return}
 const run=active=new AbortController()
 let deadline
 replay.textContent='Stop'
 presence()
 try{
  unlock()
  if(!context)throw Error('Web Audio unavailable')
  deadline=setTimeout(()=>{if(active===run&&!run.done){silence();note.textContent='Tap Replay to start audio.'}},10000)
  run.signal.addEventListener('abort',()=>clearTimeout(deadline))
  run.timeline=[]
  const jobs=files.map(async file=>{
   const r=await fetch('/assets/vera/'+file,{signal:run.signal})
   if(!r.ok)throw Error('Missing clip')
   return analyze(await context.decodeAudioData(await r.arrayBuffer()))
  })
  // Observe later failures while earlier sentences are still decoding.
  for(const job of jobs)job.catch(()=>{})
  await context.resume()
  for(const job of jobs){
   const clip=await job
   if(active!==run)return
   const source=context.createBufferSource()
   source.buffer=clip.buffer
   const volume=context.createGain()
   source.connect(volume).connect(context.destination)
   const start=Math.max(context.currentTime+.045,run.end?run.end+.14:0)
   const end=run.end=start+clip.duration
   volume.gain.setValueAtTime(0,start).linearRampToValueAtTime(1,start+.006)
   volume.gain.setValueAtTime(1,end-.012).linearRampToValueAtTime(0,end)
   source.start(start,clip.offset,clip.duration)
   run.signal.addEventListener('abort',()=>{source.stop();source.disconnect();volume.disconnect()})
   run.timeline.push({...clip,start,end})
   if(run.timeline.length===1){
    dialog.classList.add('talk')
    presence()
    draw(run)
   }
  }
  clearTimeout(deadline)
  run.done=true
 }catch{
  if(active!==run)return
  clearTimeout(deadline)
  const player=new Audio()
  run.signal.addEventListener('abort',()=>player.pause())
  player.onerror=()=>{if(active===run){silence();note.textContent='Audio unavailable. Tap Replay to try again.'}}
  player.onended=()=>{
   if(active!==run)return
   if(!files.length)return silence()
   player.src='/assets/vera/'+files.shift()
   player.play().catch(player.onerror)
  }
  if(run.timeline?.length)return player.onerror()
  player.onplaying=()=>{if(active===run){dialog.classList.add('talk');presence()}}
  player.onended()
 }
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
 try{unlock()}catch{}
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
