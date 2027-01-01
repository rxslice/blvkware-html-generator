import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'

const widget=readFileSync(new URL('../site/vera.mjs',import.meta.url),'utf8')
const {analyze,articulate,speechMap}=runInNewContext(widget.slice(widget.indexOf('const speechMap='),widget.indexOf('function draw('))+'\n;({analyze,articulate,speechMap})')
import clips from '../site/vera-clips.mjs'
assert.deepEqual(Object.keys(speechMap).sort(),Object.values(clips).sort())
for(const [loudness,cues] of Object.values(speechMap)){
 assert(loudness>-35&&loudness<-10)
 let end=0
 for(const [start,width,kind] of cues){
  assert(start>=end&&width>=3&&'mpuf'.includes(kind))
  end=start+width
 }
}
for(const kind of 'mp')assert.equal(articulate([[15,7,kind]],17,.9,.5)[0],0)
assert.equal(articulate([[15,7,'f']],17,.9,.5)[2],1)
assert.equal(articulate([[15,7,'u']],17,.9,.5)[1],1)
assert.equal(articulate([[15,7,'p']],30,.9,.5)[0],.9)
function sample(hz,level,rate){
 const data=new Float32Array(rate)
 for(let i=rate/5;i<rate*.8;i++)data[i]=level*Math.sin(2*Math.PI*hz*i/rate)
 const result=analyze({duration:1,sampleRate:rate,getChannelData:()=>data})
 assert(data.every(x=>Number.isFinite(x)&&Math.abs(x)<.98))
 assert(Math.abs(result.offset-.15)<.011)
 assert(result.offset+result.duration>=.87)
 assert.equal(result.frames[0].open,0)
 return result.frames[45]
}
for(const rate of [24000,44100,48000]){
 const vowel=sample(320,.4,rate)
 const hiss=sample(7500,.4,rate)
 assert(vowel.open>hiss.open)
 assert(vowel.round>sample(1400,.4,rate).round)
 assert(hiss.deEss>vowel.deEss)
 sample(450,1,rate)
}
assert.throws(()=>sample(0,0,48000),/Silent clip/)
console.log('VERA speech envelope, consonant, timing and peak checks passed')
assert.equal(articulate([[10,3,'p'],[13,7,'f']],11,.9,.5)[0],0)

import {cards} from '../site/desk.mjs'
const liveCode=widget.slice(widget.indexOf('function spokenText('),widget.indexOf('async function read('))
const {estimate,spokenText,livePose,speechTrack}=runInNewContext(liveCode+';({estimate,spokenText,livePose,speechTrack})',{cards})
assert.match(estimate('How much for 12,500 Hallux identifiers?').answer,/\$10\.00/)
assert.match(estimate('what about 25k?','cordon').answer,/\$40\.00/)
assert.match(estimate('1 page').answer,/\$0\.0016/)
for(const q of ['Hallux 500 pages','-50 pages','0 packages','1000001 pages','100K annual plan','send a $99 invoice'])assert.equal(estimate(q),undefined)
assert.equal(spokenText('$0.0008 per API'),'0 point zero zero zero eight dollars per A P I')
assert.equal(spokenText('$1.01'),'1 dollar and 1 cent')
const testTrack=speechTrack('please move',1)
assert.equal(livePose(testTrack,.001)[0],0)
assert.equal(livePose(testTrack,testTrack.duration+1)[0],0)
const queue=[],timers=new Map(),events=[]
let id=0
const run=new AbortController()
const sandbox={
 mode:{value:'live'},selectedVoice:{name:'Test',lang:'en-US'},active:run,engine:{speak:u=>queue.push(u),cancel:()=>events.push('cancel')},
 SpeechSynthesisUtterance:class{constructor(text){this.text=text}},performance:{now:()=>1234},
 presence(){},dialog:{classList:{add(){}}},pose(...args){events.push(args)},motion:{matches:false},
 frame:0,requestAnimationFrame:()=>1,cancelAnimationFrame(){},setTimeout:fn=>{timers.set(++id,fn);return id},clearTimeout:k=>timers.delete(k)
}
runInNewContext(liveCode+";speakLive(active,['It costs $5.','What about you?'])",sandbox)
assert.equal(queue[0].text,'It costs 5 dollars.')
queue[0].onstart()
queue[0].onboundary({name:'word',charIndex:3})
queue[0].onend()
assert.equal(timers.size,1)
;[...timers.values()][0]()
assert(queue[1].pitch>queue[0].pitch)
assert(queue[1].rate>queue[0].rate)
run.abort()
assert.equal(events.at(-1),'cancel')
assert.equal(queue[1].onstart,null)
console.log('VERA dynamic estimates, speech timing and simulated device voice checks passed')
for(const key of ['cordon','hallux']){
 const summary=cards[key][1].split(/(?<=[.?]) /).find(line=>line.includes('$0.00')&&!line.includes('ORIGIN'))
 assert(clips[summary])
}
const selector=widget.slice(widget.indexOf('const engine='),widget.indexOf('function spokenText('))
for(const [available,expected] of [[[],'studio'],[[{name:'Google US English',lang:'en-US',localService:false}],'studio'],[[{name:'Samantha',lang:'en-US',localService:true}],'live']]){
 const choice={options:[{},{},{}],value:'studio'}
 const helper={getVoices:()=>available}
 runInNewContext(selector,{window:{speechSynthesis:helper,SpeechSynthesisUtterance:class{}},$:()=>choice,voice:{checked:false}})
 assert.equal(choice.value,expected)
 assert.equal(choice.hidden,!available.length)
}
