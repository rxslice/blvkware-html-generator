import './check-vera-speech.mjs'
import "./check-vera-chat.mjs"
import {cards} from '../site/desk.mjs'
import clips from '../site/vera-clips.mjs'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
for(const [,answer] of Object.values(cards)){
 for(const line of answer.split(/(?<=[.?]) /))assert.ok(clips[line],line)
}
for(const name of Object.values(clips)){
 const data=readFileSync(new URL('../site/vera/'+name,import.meta.url))
 assert(name.includes(createHash('sha256').update(data).digest('hex').slice(0,10)))
 assert(data.length>3000&&data[0]===255)
}
console.log('Verified',Object.keys(clips).length,'voice clips')
