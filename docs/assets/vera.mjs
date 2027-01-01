import {cards,route,sensitive} from './desk.mjs?v=786233ccb72e'
const root=document.createElement('div')
document.body.append(root)
const ui=root.attachShadow({mode:'open'})
ui.innerHTML='<link rel="stylesheet" href="/assets/vera.css?v=live5">'+
'<button id="launch" aria-haspopup="dialog"><span aria-hidden="true"></span>Ask VERA &middot; AI</button>'+
'<dialog aria-label="VERA sales and support"><header><div id="face" aria-hidden="true"><span class="breath"></span><span class="chin"></span><b></b><em></em><span class="eyes"></span><span class="brows"></span><i></i></div><div id="identity"><strong>VERA</strong><small>BlvkWare AI assistant</small><span id="presence">Ready</span></div><button id="close" aria-label="Close">×</button></header>'+
'<section><div id="log" role="log"></div><div id="quick"><button>Stripe upgrade</button><button>Feed</button><button>Support</button><button>Meeting</button></div>'+
'<small id="thinking" aria-live="polite"></small><form id="chat"><input aria-label="Question" placeholder="Ask about a product" required maxlength="300"><button>Ask</button></form>'+
'<div id="sound"><button id="mic">Speak</button> <div id="listen"><label><input type="checkbox" id="voice"> Read aloud</label><div id="controls" hidden><select id="mode" aria-label="Voice" hidden><option value="studio">Studio</option><option value="live" hidden>Live · device</option><option value="online" hidden>Live · online</option></select> <button id="replay">Replay</button> <small id="audioNote" aria-live="polite"></small></div></div></div>'+
'<small>Cloudflare AI uses your question and previous topic to select answers from our product guide. Online voice sends Vera’s reply to your browser’s speech provider. Microphone input may use your browser provider. Leave out secrets and personal data.</small>'+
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
let frame,context,blinkTimer
const eyelids=$('#face i')
// Iris locations are relative to the 448px source tile, independent of viewport.
let gazeTimer
function gaze(){
 clearTimeout(gazeTimer)
 const still=!dialog.open||motion.matches||document.hidden
 const attentive=recognition||dialog.classList.contains('talk')
 const glance=!still&&!recognition&&Math.random()<(pending ? .75:attentive ? .22:.38)
 const x=still?0:glance?(Math.random()>.5?2.9:-2.7):Math.random()*1.6-.8
 const y=still?0:glance?1.45:Math.random()*.9-.45
 face.style.setProperty('--gx',x/4.48+'%')
 face.style.setProperty('--gy',y/4.48+'%')
 face.dataset.expression=still?'rest':recognition?'listen':pending?'think':attentive&&lastReply.endsWith('?')?'ask':'rest'
 if(!still)gazeTimer=setTimeout(gaze,glance?310+Math.random()*360:1050+Math.random()*1950)
}
function scheduleBlink(){
 gaze()
 clearTimeout(blinkTimer)
 if(!dialog.open||motion.matches||document.hidden||!eyelids.animate)return
 blinkTimer=setTimeout(()=>{
  if(!dialog.open||motion.matches||document.hidden)return
  eyelids.animate([{opacity:0},{opacity:1,offset:.32},{opacity:1,offset:.43},{opacity:0}],155+Math.random()*60)
  scheduleBlink()
 },2400+Math.random()*3800)
}
new MutationObserver(scheduleBlink).observe(dialog,{attributes:true,attributeFilter:['open']})
motion.addEventListener?.('change',scheduleBlink)
document.addEventListener('visibilitychange',scheduleBlink)
function presence(){
 gaze()
 $('#presence').textContent=recognition?'Listening':pending?'Checking guide':dialog.classList.contains('talk')?'Speaking':active?'Preparing audio':'Ready'
}
// Generated by dev/vera-align.py. LUFS and [onset, duration, articulation] in 10 ms units.
const speechMap={
 "privacy-alert-7e826260f3.mp3":[-19.5,[[9,6,"p"],[64,7,"m"],[71,11,"u"],[82,11,"f"],[104,7,"m"],[304,5,"p"],[316,7,"m"]]],
 "mic-error-eca7c761ba.mp3":[-19.5,[[9,7,"f"],[16,20,"u"],[57,6,"p"],[63,13,"u"],[121,4,"f"],[159,5,"p"],[206,6,"p"],[256,6,"p"],[262,5,"u"],[278,4,"u"]]],
 "hello-570ad7d6bc.mp3":[-21.3,[[62,11,"m"],[73,5,"f"],[201,6,"p"],[207,5,"u"],[220,7,"p"],[320,7,"p"],[335,8,"p"],[384,13,"u"],[425,12,"p"],[539,7,"u"],[556,10,"u"],[566,10,"u"]]],
 "cordon-e3a7f1276d.mp3":[-17.5,[[13,4,"f"],[17,9,"u"],[32,5,"u"],[43,6,"p"],[49,5,"p"],[115,14,"u"],[146,7,"u"]]],
 "hallux-91ce639c92.mp3":[-16.9,[[13,4,"f"],[17,3,"u"],[24,5,"p"],[62,5,"f"],[83,5,"f"],[158,13,"u"]]],
 "watchpin-6eca547a2a.mp3":[-20.5,[[11,4,"f"],[15,7,"u"],[43,9,"m"],[72,9,"p"],[101,15,"u"],[152,12,"u"],[174,5,"u"],[204,8,"p"]]],
 "file-3a2917182d.mp3":[-18.6,[[11,4,"f"],[15,8,"u"],[60,6,"f"],[122,12,"u"],[143,6,"f"]]],
 "stripe-0-13d0b2c018.mp3":[-18.3,[[13,3,"f"],[22,8,"f"],[154,7,"u"],[176,7,"f"],[183,12,"u"],[202,9,"u"],[217,3,"f"],[294,13,"p"],[317,15,"f"],[349,16,"f"],[365,13,"p"],[431,14,"u"],[461,9,"f"],[478,11,"u"]]],
 "stripe-1-b455229745.mp3":[-19.5,[[9,8,"u"],[36,8,"p"],[129,10,"m"],[139,10,"p"],[234,6,"p"],[340,9,"p"],[471,19,"p"],[514,10,"p"],[524,17,"u"],[546,10,"u"],[581,8,"p"],[624,8,"f"],[632,8,"u"],[653,5,"p"],[670,11,"u"],[694,8,"f"]]],
 "stripe-2-c300a6b530.mp3":[-18.5,[[11,3,"u"],[30,9,"f"],[97,10,"u"],[122,9,"f"],[139,14,"u"],[176,11,"u"]]],
 "evidence-0-60a0f3331a.mp3":[-18.0,[[14,3,"f"],[17,14,"u"],[63,13,"u"],[109,12,"f"],[181,20,"f"],[258,7,"f"],[272,8,"f"],[346,9,"u"],[393,19,"p"],[460,7,"p"],[478,3,"p"],[523,5,"p"],[528,5,"f"]]],
 "evidence-1-025cae61ef.mp3":[-17.4,[[63,9,"m"],[72,5,"p"],[104,5,"f"]]],
 "evidence-2-f721f6b53b.mp3":[-17.5,[[8,8,"u"],[28,4,"f"],[39,16,"u"],[55,8,"m"],[129,7,"m"],[185,14,"p"]]],
 "evidence-3-30e6d20f50.mp3":[-22.7,[[11,5,"f"],[16,13,"u"],[70,4,"m"],[102,6,"u"],[127,10,"u"],[166,11,"m"],[209,11,"u"],[251,8,"f"],[401,7,"u"],[430,14,"f"],[496,8,"m"],[559,12,"u"],[612,10,"m"],[651,4,"f"],[655,10,"u"]]],
 "scope-0-e7393c45bf.mp3":[-21.3,[[52,12,"u"],[64,4,"f"],[108,7,"m"],[122,8,"u"],[146,18,"f"],[173,19,"u"],[246,5,"p"],[280,8,"f"]]],
 "scope-1-d5868625f9.mp3":[-19.8,[[19,5,"f"],[52,16,"u"],[68,7,"p"],[105,8,"m"],[231,12,"u"],[302,9,"m"],[323,7,"p"],[354,6,"u"],[381,9,"m"],[390,6,"p"]]],
 "scope-2-d91b946357.mp3":[-19.0,[[27,10,"u"],[59,14,"u"],[73,11,"f"],[178,15,"f"]]],
 "scope-3-089ea384cc.mp3":[-20.7,[[17,13,"p"],[35,11,"u"],[46,6,"m"],[99,5,"p"],[232,16,"u"],[270,11,"m"],[364,9,"u"]]],
 "discount-0-2f5342f3f0.mp3":[-21.1,[[52,5,"m"],[93,9,"f"],[148,6,"f"],[160,5,"f"]]],
 "discount-1-21d344b940.mp3":[-17.9,[[9,11,"u"],[80,7,"p"],[149,15,"u"],[175,12,"f"],[202,4,"f"],[268,19,"u"],[313,25,"f"],[342,9,"u"],[352,9,"u"],[376,7,"u"],[399,7,"f"],[430,14,"u"],[444,8,"p"],[473,7,"p"]]],
 "discount-2-d9a1dfed96.mp3":[-17.6,[[10,4,"u"],[31,8,"u"],[52,8,"f"],[65,11,"u"],[76,11,"u"],[97,6,"m"],[103,10,"u"],[143,6,"p"],[180,6,"f"],[191,7,"u"],[230,3,"p"]]],
 "discount-3-05fd5abf3a.mp3":[-18.2,[[77,8,"p"],[88,6,"u"],[94,8,"f"],[176,3,"u"],[201,7,"m"],[228,14,"m"]]],
 "feed-0-d5c0b43fae.mp3":[-18.6,[[14,9,"f"],[30,5,"f"],[173,13,"m"],[204,22,"f"],[253,6,"f"],[259,8,"u"],[299,14,"u"],[415,16,"p"],[502,8,"p"],[537,12,"f"],[571,10,"m"],[604,11,"p"]]],
 "feed-1-8c018727b1.mp3":[-18.5,[[17,4,"p"],[37,5,"f"],[156,7,"p"],[170,4,"p"]]],
 "feed-2-c80cfa7eb5.mp3":[-16.7,[[55,8,"m"],[63,4,"p"],[80,3,"f"],[83,6,"u"],[159,14,"p"],[180,7,"f"],[187,5,"u"],[210,6,"m"]]],
 "catalog-0-0ae985d545.mp3":[-17.9,[[14,12,"f"],[26,11,"u"],[156,9,"f"],[182,5,"f"],[333,24,"f"],[384,5,"f"],[414,8,"p"],[428,5,"u"],[466,9,"f"],[493,8,"f"],[501,6,"p"],[516,5,"p"],[560,5,"p"],[565,10,"u"]]],
 "catalog-1-a2b052e527.mp3":[-17.5,[[54,4,"m"],[58,5,"p"],[78,6,"f"],[124,7,"p"],[137,8,"f"],[145,7,"u"],[174,12,"u"]]],
 "catalog-2-47aed1bb6e.mp3":[-18.2,[[40,4,"f"],[79,10,"m"],[112,11,"p"],[148,5,"p"],[153,10,"u"],[180,14,"u"]]],
 "watchpin-0-1715ae2f90.mp3":[-21.0,[[28,6,"p"],[78,11,"m"],[116,12,"p"],[151,11,"u"],[181,7,"f"],[243,20,"f"],[398,14,"p"],[421,11,"m"]]],
 "watchpin-1-a586e511fe.mp3":[-18.8,[[32,4,"f"],[52,5,"p"],[186,10,"u"],[196,12,"p"],[208,10,"u"],[258,11,"u"],[299,12,"u"]]],
 "watchpin-2-929e783d05.mp3":[-18.9,[[10,6,"m"],[106,25,"u"],[218,6,"p"],[237,12,"f"],[267,9,"p"],[397,7,"u"]]],
 "watchpin-3-4c33c6f9fa.mp3":[-18.6,[[13,6,"p"],[57,7,"p"],[73,10,"u"],[157,17,"f"],[174,7,"u"]]],
 "cordon-0-fc7037b7d0.mp3":[-18.9,[[28,6,"p"],[53,8,"p"],[72,4,"p"],[93,8,"p"],[185,3,"m"],[194,6,"f"],[200,10,"u"],[355,6,"p"],[375,8,"f"],[383,8,"u"],[413,21,"f"],[496,12,"m"],[516,13,"u"]]],
 "cordon-1-299856ee97.mp3":[-20.2,[[13,11,"p"],[160,10,"u"],[170,12,"p"],[182,11,"u"],[233,11,"u"],[284,21,"u"]]],
 "cordon-2-d4eb4ae477.mp3":[-18.0,[[28,15,"u"],[67,6,"p"],[102,7,"f"],[154,11,"p"],[166,13,"f"],[179,7,"u"]]],
 "hallux-0-1058f7b0ce.mp3":[-19.3,[[30,6,"p"],[129,8,"m"],[165,15,"u"],[201,13,"u"],[235,10,"u"],[423,26,"f"],[449,11,"u"],[493,10,"u"],[503,14,"p"],[517,12,"u"],[572,12,"u"],[612,12,"u"],[654,12,"u"],[738,16,"p"],[806,9,"f"]]],
 "hallux-1-3daf776de7.mp3":[-19.5,[[86,3,"p"],[233,6,"u"],[255,7,"f"]]],
 "hallux-2-16a3e2d20b.mp3":[-21.2,[[59,4,"f"],[82,9,"f"],[120,25,"u"],[266,22,"u"],[288,12,"p"],[300,11,"u"],[350,11,"u"],[389,9,"u"],[406,11,"u"],[444,14,"f"],[458,8,"u"]]],
 "file-0-4922bb833b.mp3":[-18.4,[[14,3,"f"],[75,6,"f"],[159,6,"m"],[197,3,"f"],[277,9,"p"],[296,5,"p"]]],
 "file-1-0ab7c48561.mp3":[-18.9,[[9,6,"p"],[28,3,"f"],[31,14,"u"],[71,9,"f"],[97,12,"u"],[166,11,"p"],[300,4,"m"],[339,22,"u"],[419,17,"u"],[473,14,"p"],[500,6,"m"],[534,9,"p"],[553,9,"p"],[572,5,"p"],[604,9,"u"]]],
 "pricing-0-6e028141af.mp3":[-19.8,[[82,9,"u"],[121,12,"u"],[161,10,"p"],[218,18,"p"],[244,7,"p"],[368,10,"u"],[378,12,"p"],[390,11,"u"],[447,12,"u"],[487,11,"u"],[524,8,"u"]]],
 "pricing-1-9f81a2a1c7.mp3":[-15.4,[[11,6,"p"],[74,6,"f"],[97,6,"f"]]],
 "pricing-2-329ce05f15.mp3":[-19.3,[[24,5,"m"],[45,9,"p"],[98,16,"u"],[114,15,"u"],[141,17,"p"],[212,8,"u"],[250,10,"f"],[260,19,"u"],[292,10,"f"],[319,22,"u"],[341,15,"m"],[356,9,"p"]]],
 "refund-0-0b037d7aeb.mp3":[-18.7,[[10,18,"u"],[47,7,"p"],[64,3,"p"],[94,5,"p"],[170,13,"p"],[285,8,"f"],[293,12,"u"],[305,13,"u"],[339,13,"p"],[419,10,"p"],[457,5,"m"]]],
 "refund-1-079c892447.mp3":[-18.3,[[67,7,"u"],[134,9,"u"],[170,11,"u"],[196,11,"f"]]],
 "support-0-fc6a72e2d3.mp3":[-19.3,[[13,15,"f"],[153,7,"f"],[182,8,"f"],[245,8,"p"],[253,15,"u"],[406,13,"u"]]],
 "support-1-3a78cb0a6c.mp3":[-17.5,[[10,4,"f"],[14,10,"u"],[57,6,"m"],[123,5,"p"],[208,7,"f"]]],
 "support-2-76ec3d9a2c.mp3":[-18.1,[[12,3,"f"],[15,5,"u"],[79,6,"p"],[95,9,"m"],[224,6,"p"],[236,8,"f"],[244,5,"u"]]],
 "support-3-7635f624bc.mp3":[-16.1,[[32,11,"u"],[49,7,"p"],[159,11,"m"],[176,20,"u"],[347,18,"p"],[365,14,"u"],[430,7,"u"]]],
 "book-0-78f930a436.mp3":[-18.6,[[19,12,"u"],[56,8,"m"],[177,4,"p"],[181,8,"u"],[209,8,"p"],[249,14,"f"],[269,5,"f"],[307,5,"p"]]],
 "book-1-a4013aabb3.mp3":[-20.3,[[27,9,"u"],[83,5,"u"],[112,8,"m"],[144,8,"u"],[164,4,"u"],[197,13,"m"],[217,13,"u"],[272,17,"u"],[289,17,"u"]]],
 "book-2-9d38713aa2.mp3":[-17.1,[[8,11,"u"],[108,6,"f"],[119,8,"m"],[166,23,"f"]]],
 "payment-0-a654bf7bc6.mp3":[-17.9,[[9,9,"u"],[25,8,"u"],[39,10,"p"],[66,9,"p"],[112,3,"f"],[115,14,"u"],[163,25,"f"],[188,11,"u"],[220,10,"f"],[338,9,"u"],[368,10,"m"],[415,4,"m"]]],
 "payment-1-0d335c13fd.mp3":[-17.2,[[42,8,"p"],[90,12,"p"],[128,13,"u"],[167,7,"f"],[174,11,"u"]]],
 "payment-2-27e133a374.mp3":[-18.8,[[34,6,"p"],[54,8,"u"],[89,9,"p"],[116,8,"f"],[157,3,"p"],[181,5,"p"],[204,7,"u"],[216,19,"p"],[285,12,"f"],[327,16,"f"],[454,9,"p"],[468,7,"m"]]],
 "payment-3-3d72457183.mp3":[-17.9,[[10,5,"u"],[31,9,"p"],[93,12,"u"]]],
 "invoice-0-5c66c8c677.mp3":[-19.4,[[11,3,"f"],[14,9,"u"],[63,13,"p"],[90,12,"p"],[169,6,"m"],[246,5,"u"],[278,13,"u"],[331,10,"m"],[341,9,"f"],[357,8,"f"],[491,7,"u"],[538,12,"p"],[563,8,"p"],[619,10,"f"]]],
 "invoice-1-481b1e902c.mp3":[-17.3,[[10,4,"u"],[34,5,"f"],[49,8,"m"],[72,14,"u"],[86,5,"p"],[147,5,"p"],[206,8,"m"],[230,9,"f"]]],
 "invoice-2-e176d57de9.mp3":[-18.0,[[30,6,"f"],[36,7,"u"],[50,7,"m"],[90,11,"u"],[101,8,"p"],[119,9,"m"]]],
 "invoice-3-635a91998a.mp3":[-20.3,[[12,5,"f"],[17,4,"u"],[48,9,"p"],[146,9,"u"],[164,9,"p"],[219,11,"m"]]],
 "privacy-0-b380d90230.mp3":[-19.4,[[24,4,"p"],[216,5,"p"],[334,10,"p"],[366,15,"u"],[402,5,"f"]]],
 "privacy-1-7b6224e791.mp3":[-15.9,[[9,18,"u"],[37,6,"f"],[104,4,"m"],[108,10,"p"]]],
 "privacy-2-55ee371df9.mp3":[-21.0,[[34,11,"f"],[45,11,"u"],[96,12,"u"],[108,16,"p"],[130,7,"f"],[137,7,"u"],[222,7,"m"]]],
 "human-0-628bbbb186.mp3":[-16.9,[[55,6,"p"],[115,13,"p"],[233,13,"u"],[246,6,"p"],[300,6,"m"]]],
 "human-1-8eab0c446b.mp3":[-17.6,[[199,13,"m"],[344,6,"m"],[480,8,"f"],[488,16,"u"],[504,5,"p"]]],
 "human-2-5532dc9665.mp3":[-19.9,[[12,7,"u"],[64,9,"m"],[76,13,"u"],[89,14,"u"]]]
}
const clamp=x=>Math.max(0,Math.min(1,x))
// Ease in before contact, release quickly into the following vowel.
function articulate(cues,index,open,round){
 let contact=0,closure=0
 for(const [start,length,kind] of cues){
  if(start>index+4)break
  const weight=clamp(Math.min((index-start+4)/4,(start+length+3-index)/4))
  if(!weight)continue
  if(kind==='m'||kind==='p'){
   closure=Math.max(closure,weight)
  }else if(kind==='f'){
   contact=weight
   open+=(.25-open)*weight
   round*=1-weight
  }else if(kind==='u'){
   round=Math.max(round,weight)
   open*=1-.35*weight
  }
 }
 return [open*(1-closure),round*(1-closure),contact*(1-closure)]
}
function pose(open=0,round=0,contact=0){
 face.style.setProperty('--jaw',(.82*open).toFixed(3)+'%')
 face.style.setProperty('--bite',(1-.37*contact).toFixed(3))
 face.dataset.pose=open>.59?'2':open>.08?'1':'0'
 face.style.setProperty('--part',clamp(open*3.3).toFixed(3))
 face.style.setProperty('--wide',clamp((open-.32)*1.55).toFixed(3))
 face.style.setProperty('--width',(1-.19*round).toFixed(3))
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
function analyze(buffer,file){
 const [loudness,cues]=speechMap[file]||[null,[]]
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
 const gain=loudness===null?Math.min(2,.155/ref):10**((-20-loudness)/20)
 // Reduce only the upper band of sibilants so vowel body stays intact.
 const crossover=1-Math.exp(-2*Math.PI*3900/rate)
 let reduction=0,base=0
 for(let i=0;i<samples.length;i++){
  const f=frames[Math.floor(i/hop)]
  reduction+=(.4*f.deEss-reduction)*(f.deEss*.4>reduction?300:55)/rate
  base+=crossover*(samples[i]-base)
  const x=(samples[i]-reduction*(samples[i]-base))*gain
  samples[i]=Math.abs(x)<.74?x:Math.sign(x)*(.74+.23*Math.tanh((Math.abs(x)-.74)/.23))
 }
 const offset=first/100
 return {buffer,frames,offset,cues,duration:Math.min(buffer.duration,last/100)-offset}
}
function draw(run){
 if(active!==run)return
 const stamp=context.getOutputTimestamp?.()
 const now=stamp?.performanceTime>0?stamp.contextTime+(performance.now()-stamp.performanceTime)/1000:context.currentTime-(context.outputLatency||0)
 const clip=run.timeline.find(c=>now>=c.start-.04&&now<c.end)
 if(clip&&!motion.matches){
  const index=Math.round(100*((now-clip.start)*clip.tempo+clip.offset+.03))
  let open=0,round=0
  for(let i=-3;i<=3;i++){
   const f=clip.frames[index+i]
   if(!f)continue
   const weight=(4-Math.abs(i))/16
   open+=weight*f.open
   round+=weight*f.round
  }
  pose(...articulate(clip.cues,index,open,round))
 }else pose()
 if(run.done&&now>=run.end)return silence()
 frame=requestAnimationFrame(()=>draw(run))
}
function unlock(){
 if(!window.AudioContext)return
 context??=new AudioContext({latencyHint:'interactive'})
 if(context.state!=='running')context.resume().catch(()=>{})
}
// Local voice selection stays stable for the life of the dialog.
const engine=window.speechSynthesis
const mode=$('#mode')
let selectedVoice,onlineVoice,studioSummary
function refreshVoice(){
 if(!engine||!window.SpeechSynthesisUtterance)return
 const english=engine.getVoices().filter(v=>/^en(?:[-_]|$)/i.test(v.lang))
 const female=/samantha|ava\b|allison|susan|victoria|karen|moira|serena|zira|aria|jenny|sara\b|hazel|sonia|female|tessa|stephanie|joanna|salli|siri.*(2|4)\b/i
 const score=v=>(female.test(v.name)||v.name==='Google US English'?20:0)+(/premium|natural|enhanced|neural/i.test(v.name)?8:0)+(/en[-_]US/i.test(v.lang)?3:0)+(v.default?1:0)
 english.sort((a,b)=>score(b)-score(a))
 const best=english.find(v=>v.localService)
 onlineVoice=english.find(v=>!v.localService)
 mode.options[1].hidden=!best
 mode.options[2].hidden=!onlineVoice
 mode.hidden=!(best||onlineVoice)
 if(mode.value==='online'&&!onlineVoice||mode.value==='live'&&!best)mode.value='studio'
 if(!best){selectedVoice=null;return}
 if(!selectedVoice){
  selectedVoice=best
  mode.hidden=false
  if(mode.value==='studio'&&female.test(best.name)&&!voice.checked&&/enhanced|premium|natural|neural|samantha|ava\b/i.test(best.name))mode.value='live'
 }
}
refreshVoice()
engine?.addEventListener?.('voiceschanged',refreshVoice)
mode.onchange=()=>{if(voice.checked)read()}
function spokenText(line){
 return line.replace(/\$([0-9,]+(?:\.\d+)?)/g,(_,n)=>{
  const [whole,fraction]=n.replaceAll(',','').split('.')
  if(fraction?.length>2)return whole+' point '+[...fraction].map(x=>'zero one two three four five six seven eight nine'.split(' ')[+x]).join(' ')+' dollars'
  const cents=Number(fraction?.padEnd(2,'0')||0)
  return whole+(whole==='1'?' dollar':' dollars')+(cents?' and '+cents+(cents===1?' cent':' cents'):'')
 }).replace(/\b(API|MCP|IP|USD|HTML)\b/g,s=>[...s].join(' '))
 .replace(/DOIs/g,'D O eyes').replace(/URLs/g,'U R ells').replace(/HALLUX/g,'Hallux').replace(/CORDON/g,'Cordon').replace(/Watchpin/gi,'Watch Pin')
}
// Native speech supplies word boundaries on some devices. Interpolate inside
// words and resync to each event. Without events use the weighted text clock.
function speechTrack(line,rate){
 const words=[]
 let duration=0
 for(const match of line.matchAll(/\S+/g)){
  const chars=match[0].toLowerCase().replace(/[^a-z0-9]/g,'')||'a'
  const length=(.115+.044*chars.length)/rate
  words.push({at:match.index,start:duration,chars,length})
  duration+=length+(/[,;:]$/.test(match[0]) ? .145:.018)
 }
 return {words,duration}
}
function livePose(track,t){
 const word=track.words.find(w=>w.start<=t&&t<w.start+w.length)
 if(!word)return [0,0,0]
 const pos=(t-word.start)/word.length*word.chars.length
 const ch=word.chars[Math.min(word.chars.length-1,Math.floor(pos))]
 const open=/[bmp]/.test(ch)?0:/[fv]/.test(ch) ? .26:/[ao]/.test(ch) ? .89:/[eiuy]/.test(ch) ? .59:.29
 return [open*(.89+.11*Math.sin(Math.PI*pos)),/[ouw]/.test(ch) ? .94:0,/[fv]/.test(ch)?1:0]
}
function speakLive(run,lines){
 const speaker=mode.value==='online'?onlineVoice:selectedVoice
 let utterance,deadline,gap,clock,track,previous=[0,0,0],index=0
 run.signal.addEventListener('abort',()=>{
  clearTimeout(deadline)
  clearTimeout(gap)
  if(utterance){utterance.onend=utterance.onerror=utterance.onstart=utterance.onboundary=null;engine.cancel()}
 })
 function fail(){
  if(active!==run)return
  if(index===0&&(studioSummary||clips[lastReply]||lines.every(line=>clips[line]))){mode.value='studio';return read(true)}
  silence()
  note.textContent='Device speech paused. Tap Replay.'
 }
 function tick(){
  if(active!==run||!utterance)return
  const t=(performance.now()-clock)/1000
  const target=livePose(track,t)
  previous=target.map((x,i)=>x*.52+previous[i]*.48)
  if(motion.matches)pose()
  else pose(...previous)
  frame=requestAnimationFrame(tick)
 }
 function next(){
  if(active!==run)return
  const line=spokenText(lines[index])
  const question=line.endsWith('?'),numbers=/\d|dollars/.test(line)
  const u=utterance=new SpeechSynthesisUtterance(line)
  u.voice=speaker
  u.lang=speaker.lang
  u.rate=numbers ? .91:question ? .98:.96
  u.pitch=question?1.065:line.startsWith('Hi')?1.045:1
  track=speechTrack(line,u.rate)
  deadline=setTimeout(fail,4500)
  u.onstart=()=>{
   if(active!==run||utterance!==u)return
   clearTimeout(deadline)
   deadline=setTimeout(fail,Math.max(15000,track.duration*3500))
   clock=performance.now()
   dialog.classList.add('talk')
   presence()
   tick()
  }
  u.onboundary=e=>{
   if(active!==run||utterance!==u||e.name!=='word')return
   const w=track.words.find(w=>w.at===e.charIndex)
   if(w)clock=performance.now()-w.start*1000
  }
  u.onend=()=>{
   if(active!==run||utterance!==u)return
   clearTimeout(deadline)
   cancelAnimationFrame(frame)
   utterance=null
   previous=[0,0,0]
   pose()
   if(++index===lines.length)return silence()
   gap=setTimeout(next,lines[index].endsWith('?')?210:105)
  }
  u.onerror=()=>{if(utterance===u)fail()}
  try{engine.speak(u)}catch{fail()}
 }
 next()
}
// Only calculate explicit counts for the two metered units in the guide.
// Never send raw questions or arbitrary user text to the speech engine.
function estimate(q,prior){
 const match=q.trim().match(/^(?:(?:how much (?:for|would)|price (?:for|of)|cost (?:for|of)|what about|and) )?(?:(hallux|cordon) )?(\d{1,6}|\d{1,3}(?:,\d{3}){1,2})(k)?(?: (hallux|cordon))?(?: (identifiers?|packages?|page reads?|pages?))?(?: cost)?[?.!]?$/i)
 if(!match)return
 const [,first,n,k,second,unit]=match
 const count=Number(n.replaceAll(',',''))*(k?1000:1)
 const product=(first||second||'').toLowerCase()
 const inferred=unit?(/^page/i.test(unit)?'cordon':'hallux'):''
 if((first&&second)||(product&&inferred&&product!==inferred)||!count||count>1000000)return
 const key=product||inferred||prior
 if(!['hallux','cordon'].includes(key))return
 const price=cards[key][1].match(/\$0\.(\d{4}) (?:per identifier|per page read)|page read costs \$0\.(\d{4})/i)
 if(!price)return
 const units=count*Number(price[1]||price[2])
 const amount=(units/10000).toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:4})
 const label=key==='hallux'?'Hallux identifier':'Cordon page read'
 return {key,answer:'At the published rate, '+count.toLocaleString('en-US')+' '+label+(count===1?'':'s')+' would cost '+amount+'. That’s usage only. Prepaid packs start at $5.'}
}
async function read(studioOnly=false){
 silence()
 if(!lastReply||!dialog.open||!voice.checked||recognition)return
 const lines=studioSummary?[studioSummary]:clips[lastReply]?[lastReply]:lastReply.split(/(?<=[.?]) /)
 const files=lines.map(line=>clips[line])
 const useLive=!studioOnly&&(mode.value==='online'&&onlineVoice||selectedVoice&&(mode.value==='live'||studioSummary))
 if(studioSummary&&!useLive)note.textContent='Reading the unit rate. Your total is shown above.'
 if(!useLive&&!files.every(Boolean)){
  note.textContent='Live speech needs an English device voice.'
  return
 }
 const run=active=new AbortController()
 let deadline
 replay.textContent='Stop'
 presence()
 if(useLive)return speakLive(run,lastReply.split(/(?<=[.?]) /))
 try{
  unlock()
  if(!context)throw Error('Web Audio unavailable')
  deadline=setTimeout(()=>{if(active===run&&!run.done){silence();note.textContent='Tap Replay to start audio.'}},10000)
  run.signal.addEventListener('abort',()=>clearTimeout(deadline))
  run.timeline=[]
  const jobs=files.map(async file=>{
   const r=await fetch('/assets/vera/'+file,{signal:run.signal})
   if(!r.ok)throw Error('Missing clip')
   return analyze(await context.decodeAudioData(await r.arrayBuffer()),file)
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
   const next=lines[run.timeline.length]
   const gap=next.endsWith('?') ? .245 : next.startsWith('For ') ? .18 : .14
   const start=Math.max(context.currentTime+.045,run.end?run.end+gap:0)
   // Keep studio phrasing responsive while mapping each motion cue to source time.
   const tempo=next.endsWith('?')?1.018:/[$0-9]/.test(next) ? .978:1
   source.playbackRate.value=tempo
   const end=run.end=start+clip.duration/tempo
   volume.gain.setValueAtTime(0,start).linearRampToValueAtTime(1,start+.006)
   volume.gain.setValueAtTime(1,end-.012).linearRampToValueAtTime(0,end)
   source.start(start,clip.offset,clip.duration)
   run.signal.addEventListener('abort',()=>{source.stop();source.disconnect();volume.disconnect()})
   run.timeline.push({...clip,start,end,tempo})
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
voice.onchange=()=>{refreshVoice();$('#controls').hidden=!voice.checked;voice.checked?read():silence()}
replay.onclick=()=>active?silence():read()
function say(message,user=false,url,summary){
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
 if(!user){studioSummary=summary;lastReply=message;if(voice.checked)read()}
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
 const quote=estimate(q,prior)
 if(quote){
  prior=quote.key
  const summary=cards[quote.key][1].split(/(?<=[.?]) /).find(line=>line.includes('$0.00')&&!line.includes('ORIGIN'))
  return say(quote.answer,false,'https://blvkware.dev/pricing/',summary)
 }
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
 refreshVoice()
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
