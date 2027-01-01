import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'

const widget=readFileSync(new URL('../site/vera.mjs',import.meta.url),'utf8')
const analyze=runInNewContext(widget.slice(widget.indexOf('const clamp='),widget.indexOf('function draw('))+'\nanalyze')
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
