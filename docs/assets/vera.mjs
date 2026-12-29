import {cards,route,sensitive} from './desk.mjs?v=786233ccb72e'
const root=document.createElement('div')
document.body.append(root)
const ui=root.attachShadow({mode:'open'})
ui.innerHTML='<link rel="stylesheet" href="/assets/vera.css">'+
'<button id="launch" aria-haspopup="dialog">◉ Ask VERA · AI</button>'+
'<dialog aria-label="VERA sales and support"><header><svg width="50" height="50" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="29" fill="#d7f75e"/><rect x="9" y="11" width="42" height="38" rx="17" fill="#192016"/><g fill="#d7f75e"><ellipse cx="22" cy="26" rx="3" ry="5"/><ellipse cx="38" cy="26" rx="3" ry="5"/><rect id="mouth" x="24" y="37" width="12" height="2" rx="2"/></g></svg><strong>VERA<br><small>BlvkWare AI assistant</small></strong><button id="close" aria-label="Close">×</button></header>'+
'<section><div id="log" role="log"></div><div id="quick"><button>Stripe upgrade</button><button>Feed</button><button>Support</button><button>Meeting</button></div>'+
'<form id="chat"><input aria-label="Question" placeholder="Ask about a product" required maxlength="300"><button>Ask</button></form>'+
'<div><button id="mic">Speak</button> <div id="listen"><label><input type="checkbox" id="voice"> Read aloud</label><div id="controls" hidden><select id="speaker" aria-label="English voice" style="width:100%;margin:8px 0"></select><select id="pace" aria-label="Voice speed"><option value="0.84">Slower</option><option value="0.98" selected>Normal</option><option value="1.16">Faster</option></select> <button id="replay">Replay</button> <small id="audioNote" aria-live="polite"></small></div></div></div>'+
'<small>Chat stays in this tab. Voice may use your browser provider. Leave out secrets and personal data.</small>'+
'<details><summary>Contact the team</summary><form id="ticket"><select name="kind" aria-label="Request type"><option>Assessment</option><option>Support</option><option>Meeting</option><option>Invoice</option><option>Sales</option></select><input name="email" type="email" placeholder="Work email" aria-label="Reply email" maxlength="200" required><textarea name="note" aria-label="Request" required minlength="8" maxlength="600" rows="4"></textarea><input name="website" hidden><label><input name="consent" type="checkbox" required> Send only this form to BlvkWare for a reply. Requests are queued for up to 30 days. No charge or booking.</label><button>Submit request</button></form><p role="status"></p><a href="mailto:russ@blvkware.dev">russ@blvkware.dev</a> · <a href="/privacy/">Privacy</a></details></section></dialog>'
const $=s=>ui.querySelector(s),dialog=$('dialog'),ticket=$('#ticket'),voice=$('#voice'),log=$('#log'),field=$('#chat input')
let prior,recognition
let lastReply='', active, generation=0, selected='', voices=[]
const replay=$('#replay'), picker=$('#speaker'), pace=$('#pace'), synth=window.speechSynthesis
function quality(v){
 const name=v.name
 return (/natural|neural|premium/i.test(name)?100:/enhanced|online|google/i.test(name)?65:0)
   + (/aria|jenny|ava\b|samantha|serena|karen|michelle|sonia|zoe|susan|zira/i.test(name)?25:0)
   + (/en[-_]US/i.test(v.lang)?12:0) + (v.default?2:0)
   - (/espeak|compact|novelty|whisper|trinoids|bells|zarvox/i.test(name)?80:0)
}
function refresh(){
 voices=(synth?.getVoices()||[]).filter(v=>/^en\b/i.test(v.lang)).sort((a,b)=>quality(b)-quality(a))
 picker.replaceChildren(new Option('Auto'+(voices.length?' · '+voices[0].name:''),''))
 for(const v of voices)picker.add(new Option(v.name+' · '+v.lang,v.voiceURI))
 picker.value=voices.some(v=>v.voiceURI===selected)?selected:''
 picker.hidden=voices.length<2
}
function spoken(text){
 const words={'$1,500':'fifteen hundred dollars','$495':'four hundred and ninety five dollars','$49':'forty nine dollars','$5':'five dollars','$1':'one dollar',
 '$0.0008':'zero point zero zero zero eight dollars','$0.0016':'zero point zero zero one six dollars',
 '$0.0024':'zero point zero zero two four dollars','$0.008':'zero point zero zero eight dollars',
 API:'A P I',MCP:'M C P',HTML:'H T M L',IP:'I P',DOIs:'D O eyes',URLs:'U R ells',HALLUX:'Hallux',CORDON:'Cordon',ORIGIN:'Origin',Watchpin:'Watch Pin',WatchPin:'Watch Pin',VERA:'Vera'}
 return text.replace(/\$[\d,.]*\d|\b[A-Za-z]+\b/g,w=>Object.hasOwn(words,w)?words[w]:w)
}
function silence(){
 generation++
 if(active){active=null;synth?.cancel()}
 replay.textContent='Replay'
 dialog.classList.remove('talk')
}
function read(){
 silence()
 if(!lastReply||!dialog.open||!voice.checked||recognition)return
 const turn=generation
 replay.textContent='Stop'
 $('#audioNote').textContent=''
 function start(){
 if(turn!==generation)return
 refresh()
 const speaker=voices.find(v=>v.voiceURI===picker.value)||voices[0]
 const parts=spoken(lastReply).split(/(?<=[.!?])\s+/)
 function next(){
 if(turn!==generation)return
 if(!parts.length){silence();return}
 const u=new SpeechSynthesisUtterance(parts.shift())
 active=u
 if(speaker)u.voice=speaker
 u.lang=speaker?.lang||'en-US'
 u.rate=Number(pace.value)
 u.onstart=()=>{if(turn===generation)dialog.classList.add('talk')}
 u.onend=()=>{if(turn===generation){dialog.classList.remove('talk');setTimeout(next,145)}}
 u.onerror=()=>{if(turn===generation){silence();$('#audioNote').textContent='Try another voice or tap Replay.'}}
 synth.speak(u)
 }
 next()
 }
 if(voices.length)start()
 else setTimeout(start,300)
}
if(synth){
 refresh()
 synth.addEventListener?.('voiceschanged',refresh)
}else $('#listen').hidden=true
voice.onchange=()=>{$('#controls').hidden=!voice.checked;voice.checked?read():silence()}
picker.onchange=()=>{selected=picker.value;read()}
pace.onchange=read
replay.onclick=()=>replay.textContent==='Stop'?silence():read()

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
function stop(){recognition?.abort();silence()}
dialog.onclose=stop
const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
$('#mic').hidden=!Speech
$('#mic').onclick=()=>{
 if(recognition){recognition.stop();return}
 stop()
 recognition=new Speech()
 recognition.lang='en-US'
 let transcript,failed
 recognition.onresult=e=>{transcript=e.results[0][0].transcript}
 recognition.onerror=e=>{failed=e.error!=='aborted'}
 recognition.onend=()=>{recognition=null;$('#mic').textContent='Speak';if(dialog.open){if(transcript)ask(transcript);else if(failed)say('Voice input is unavailable. Please type your question instead.')}}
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
function openAssessment(){if(location.hash==='#vera'){dialog.showModal();return}if(location.hash==='#assessment'){dialog.showModal();contact('Assessment')}}
window.addEventListener('hashchange',openAssessment)
document.querySelectorAll('a[href="#assessment"]').forEach(a=>a.onclick=e=>{e.preventDefault();dialog.showModal();contact('Assessment')})
openAssessment()
