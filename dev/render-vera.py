"""Run at the repository root with kokoro-onnx 0.5.0, lameenc, Kokoro v1.0 int8 and voices-v1.0.bin."""
import subprocess, json, re, hashlib
from pathlib import Path
import numpy as np
import lameenc
from kokoro_onnx import Kokoro

k = Kokoro('kokoro-v1.0.int8.onnx', 'voices-v1.0.bin')
voice = .74*k.voices['af_heart'] + .26*k.voices['af_bella']
cards = json.loads(subprocess.check_output(['node','--input-type=module','-e',
    "import {cards} from './site/desk.mjs'; console.log(JSON.stringify(cards))"]))
lines = {'hello':"Hi, I'm Vera. I can help with pricing, a Stripe upgrade, or an API error. What are you working on?",
         'safe':'Please remove email addresses, credentials and payment details.',
         'mic':'Voice input is unavailable. Please type your question instead.',
         **{a:b[1] for a,b in cards.items()}}
lines['evidence'] += ' For example, when two items renew on different dates, reading only the first item can schedule a reminder for the wrong day.'
dest = Path('site/voice')
dest.mkdir(exist_ok=True)
manifest = {}
pronounce = {'$1,500':'fifteen hundred dollars','$495':'four hundred and ninety five dollars',
    '$49':'forty nine dollars','$0.0008':'zero point zero zero zero eight dollars',
    '$0.0024':'zero point zero zero two four dollars','$0.0016':'zero point zero one six dollars',
    '$0.008':'zero point zero zero eight dollars','$5':'five dollars','$1':'one dollar',
    'API':'A P I','MCP':'M C P','HTML':'H T M L','DOIs':'D O Eyes','URLs':'U R Ells',
    'HALLUX':'Hallux','ORIGIN':'Origin','CORDON':'Cordon','Watchpin':'Watch Pin','WatchPin':'Watch Pin',
    'USD':'U S','IP per':'I P per','Retry-After':'Retry After','42':'Forty two','15':'fifteen','25':'twenty five','30':'thirty'}
for key,line in lines.items():
    text = line
    for a,b in pronounce.items():
        text = text.replace(a,b)
    assert '$' not in text
    chunks = []
    for sentence in re.split(r'(?<=[.?]) ',text):
        x,sr = k.create(sentence,voice=voice,speed=1.01)
        active = np.where(abs(x)>.007)[0]
        chunks.extend([x[max(0,active[0]-1800):active[-1]+2300],np.zeros(4800)])
    x = np.concatenate(chunks)
    assert np.isfinite(x).all() and 1 < len(x)/sr < 45
    x *= min(.92/np.max(abs(x)),.105/np.sqrt(np.mean(x*x)))
    enc = lameenc.Encoder()
    enc.set_channels(1)
    enc.set_in_sample_rate(sr)
    enc.set_bit_rate(64)
    enc.set_quality(2)
    data = bytes(enc.encode((x*32767).astype('<i2').tobytes())+enc.flush())
    name = key+'-'+hashlib.sha256(data).hexdigest()[:10]+'.mp3'
    (dest/name).write_bytes(data)
    manifest[line] = name
    print(name,len(data),text,flush=True)
(dest/'clips.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8')
