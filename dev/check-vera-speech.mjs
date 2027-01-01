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
