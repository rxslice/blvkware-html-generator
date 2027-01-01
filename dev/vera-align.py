"""Rebuild Vera's speech cues after changing recordings. Requires numpy and ffmpeg."""
import hashlib, json, re, subprocess, sys
from pathlib import Path
import numpy as np

# Broad American pronunciation. a=open, e=spread, u=round, r=central,
# s=noise, t=stop, n=liquid/nasal, p=lip stop, m=lip nasal, f=labiodental.
words = dict(pair.split(':') for pair in """
a:r access:atses account:rtant across:rtras addresses:rtneses after:aftr against:rtens agent:esent agreed:rtre an:an analyst:anrnest and:an api:epea approve:rpruf approximate:rpratsrmet are:ar ask:as at:at assessment:rsesment audit:atet authentication:asentetesrn available:rfenerprn
be:pe before:pefur billing:penen booking:puten breakage:pretes by:pa c:se calculator:tantunetr calendar:tanentr can:tan cannot:tanat card:tart catalog:tatrnat change:tsens changes:tsenses chat:tsat check:tset choose:tsus code:tut committing:trmeten compare:trmper confirm:trnfrm confirmation:trnfrmesrn connected:trnettet considering:trnsetren content:tantent contract:tantrat cordon:turtan cost:tast costs:tasts count:tant coverage:tafrtes covers:tafrs credentials:trtensrns credits:tretets custom:tastrm customer:tastrmr
data:tetr date:tet dates:tets day:te days:tes definitions:tefrnesrns deployment:tepnument descriptions:testrepsrns details:tetens different:tefrent digests:tatsests discounts:testants do:tu dois:teuas each:ets edge:es email:emen embedding:empeten endpoint:entpunt endpoints:entpunts error:err errors:errs even:efen example:etsampn examples:etsampns excluded:etstnutet expensive:etspensef explain:etspnen
failed:fent failure:fenr failures:fenrs feed:fet fictional:feesrnn field:fent file:fan files:fans find:fant first:frst five:faf fixed:fetst for:fur form:furm free:fre gateways:tetues get:tet giving:tefen guarantees:tarantees hallux:sanrts have:saf header:setr help:senp hi:sa hidden:seten highest:saest html:etstemen hunter:santr
i:a i'm:am identifier:atentefar if:ef in:en incident:ensetent include:entnut included:entnutet inconclusive:entrntnusef input:enput inspect:enspet inspections:enspetsrns instead:enstet instructions:enstratsrns interrupt:entrrpt invoice:enfus invoices:enfuses invoicing:enfusen ip:ape is:es issue:esu item:atem items:atems
keep:tep key:te lag:nat level:nefrn licensing:nasensen limited:nemetet limits:nemets list:nest live:naf locally:nutene location:nutesrn loss:nas m:em mappings:mapens mcp:emsepe me:me measured:mesrt meeting:meten minute:menet modules:matsuns monitoring:manetren month:mans monthly:mansne most:must
name:nem names:nems need:net no:nu observations:apsrfesrns observed:apsrft of:rf on:an once:uans one:uan ongoing:antuen only:unne open:uprn or:ur origin:aretsen other:atr otherwise:atruas out:at outcome:attam
p:pe package:pates packages:pateses packs:pats paddle:patn page:pes pages:peses payloads:penuts payment:pement payments:pements paypal:pepan per:pr permission:prmesrn personal:prsenn pin:pen please:pnes policy:panese prepaid:prepet preview:prefu pricing:prasen printable:prentepn prioritize:praretas product:pratrt production:prrtrtsrn products:pratrts propose:prrpus public:papnet publication:papnetesrn published:papnest question:tuestsen
rank:rant rate:ret raw:ra read:ret reading:reten reads:rets recipient:resepeent records:retrts redacted:retattet refunds:refants registries:resestres registry:resestre regression:retresrn release:renes relying:renaan reminder:remantr remove:remuf renew:renu repair:reper replay:repne reproduce:reprrtus request:retuest requests:retuests reserves:resrfs resource:resurs respect:respet results:resants retry:retra retrying:retraen review:refu revisions:refesrns risk:rest russ:ras
sample:sampn samples:sampns sanitized:sanetast schedule:stetsun scope:stup secrets:setrets see:se send:sent separate:seprrt separately:seprrtne server:srfr share:ser sharing:seren six:sets slot:snat start:start status:stetrs strict:stret stripe:strap subscription:srpstrepsrn supply:srpna support:srpurt suspicious:srspesrs
takes:tets tell:ten terms:trms tests:tests the:tr them:tem these:tes this:tes time:tam timing:tamen to:tu tool:tun tools:tuns two:tu type:tap types:taps unavailable:anrfenerpn uncertain:ansrten unless:annes unreachable:anretsrpn up:ap upgrade:aptret urls:urens usd:ueste use:us uses:uses
vera:ferr verdicts:frtets verification:ferefetesrn verifies:ferfas verify:ferfa version:frsrn versions:frsrns voice:fus volume:fanum watch:uats watchpin:uatspen we:ue web:uep what:uat when:uen which:uets windows:uentus with:ues without:uesat workflow:urtfnu workflows:urtfnus working:urten would:ut wrong:ran you:u your:ur zone:sun
$1:uantanrs $5:faftanrs $49:furtenantanrs $495:fursantrtannantefaftanrs $1,500:feftensantrttanrs $0.0008:serupuntseruseruseruettanrs $0.0016:serupuntseruserusetstentanrs $0.0024:serupuntseruserutuentefurtanrs $0.008:serupuntseruseruettanrs 15:feften 25:tuentefaf 30:srte 42:furtetu
""".split())

def align(x, text):
    tokens = re.findall(r"\$[\d,.]*\d|\d+|[a-z']+|[,.?]", text.lower())
    score = ''.join(words[t] if t in words else '_' if t in ',.?' else words[t] for t in tokens)
    score = '_' + score.rstrip('_') + '_'
    # 25 ms windows with 10 ms stride. Measure energy and spectral distribution.
    windows = np.lib.stride_tricks.sliding_window_view(np.pad(x, 300),600)[::240]
    power = abs(np.fft.rfft(windows*np.hanning(600)))**2
    total = power.sum(1)+1e-9
    bands = np.stack([power[:,a:b].sum(1)/total for a,b in [(0,12),(12,30),(30,75),(75,301)]],1)
    db = 10*np.log10(total/np.percentile(total,94))
    # Duration priors in centiseconds, relative level and broad spectral targets.
    targets = dict(a=(10,-3,.2,.6,.17,.03), e=(9,-5,.52,.18,.26,.04),
        r=(7,-7,.5,.36,.12,.02), u=(9,-6,.68,.27,.04,.01),
        n=(6,-10,.65,.25,.09,.01), m=(7,-11,.87,.10,.02,.01),
        s=(8,-16,.03,.04,.18,.75), f=(7,-20,.22,.08,.2,.5),
        t=(5,-26,.1,.1,.25,.55), p=(6,-31,.25,.25,.25,.25), _=(21,-50,0,0,0,0))
    n=len(db)
    d=np.full(n+1,np.inf)
    d[0]=0
    history=[]
    for phone in score:
        duration,level,*target=targets[phone]
        cost=((np.maximum(-45,db)-max(-45,level))/12)**2
        cost+=np.minimum(1,total/np.percentile(total,60)*20)*np.square(bands-target).sum(1)*2
        if phone=='_': cost=np.maximum(0,(db+30)/7)**2
        if phone in 'ptf': cost=np.minimum(cost,1.3+np.maximum(0,(db+14)/10)**2)
        sums=np.r_[0,np.cumsum(cost)]
        opts=np.full((min(n,95 if phone=='_' else 32)+1,n+1),np.inf)
        for width in range(1,len(opts)):
            penalty=((width-duration)/duration)**2*(1 if phone=='_' else 5)
            opts[width,width:]=d[:-width]+sums[width:]-sums[:-width]+penalty
        history.append(opts.argmin(0))
        d=opts.min(0)
    assert np.isfinite(d[n])
    cues=[]
    for phone, widths in zip(score[::-1],history[::-1]):
        size=int(widths[n])
        n-=size
        if phone in 'mpfu' and size>=3:
            cues.append([n,size,phone])
    assert n==0
    return cues[::-1]

if __name__=='__main__':
    base=Path(__file__).resolve().parents[1]/'site'
    clips=json.loads((base/'vera-clips.mjs').read_text().removeprefix('export default '))
    table={}
    for text,file in clips.items():
        path=base/'vera'/file
        assert hashlib.sha256(path.read_bytes()).hexdigest()[:10] in file
        run=subprocess.run(['ffmpeg','-hide_banner','-i',str(path),'-af','ebur128','-ar','24000','-ac','1','-f','f32le','-'],capture_output=True,check=True)
        loudness=float(re.findall(r'I:\s+(-?[\d.]+) LUFS',run.stderr.decode())[-1])
        table[file]=[loudness,align(np.frombuffer(run.stdout,'<f4'),text)]
    # Use --write to replace only the checked-in cue table.
    if sys.argv[1:]==['--write']:
        widget=base/'vera.mjs'
        source=widget.read_text()
        start=source.index('const speechMap={')+len('const speechMap={')
        end=source.index('\n}',start)
        lines=[' '+json.dumps(k)+':'+json.dumps(v,separators=(',',':')) for k,v in table.items()]
        widget.write_text(source[:start]+'\n'+',\n'.join(lines)+source[end:])
    else:
        print(json.dumps(table,separators=(',',':')))
