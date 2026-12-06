"""Original synthesized audition assets only; not imported by the app."""
import math, wave, struct, json
from pathlib import Path
RATE = 44100
OUT = Path(__file__).parent

def tone(t, f, kind):
    if t < 0: return 0.0
    if kind == 'bloom':
        return (1-math.exp(-t/0.009))*(math.sin(2*math.pi*f*t)*math.exp(-t/0.65)+.24*math.sin(2*math.pi*f*2.01*t)*math.exp(-t/.25)+.08*math.sin(2*math.pi*f*3.96*t)*math.exp(-t/.12))
    if kind == 'wood':
        return (1-math.exp(-t/.003))*(math.sin(2*math.pi*f*t)*math.exp(-t/.19)+.30*math.sin(2*math.pi*f*3*t)*math.exp(-t/.045)+.11*math.sin(2*math.pi*f*7*t)*math.exp(-t/.022))
    if kind == 'bowl':
        return (1-math.exp(-t/.025))*(math.sin(2*math.pi*f*t)*math.exp(-t/1.25)+.30*math.sin(2*math.pi*f*2.006*t)*math.exp(-t/.9)+.16*math.sin(2*math.pi*f*2.76*t)*math.exp(-t/.65))*(.94+.06*math.cos(2*math.pi*3.2*t))
    if kind == 'glass':
        return (1-math.exp(-t/.006))*(math.sin(2*math.pi*f*t)*math.exp(-t/.65)+.2*math.sin(2*math.pi*f*2.756*t)*math.exp(-t/.28)+.08*math.sin(2*math.pi*f*4.01*t)*math.exp(-t/.19))
    return (1-math.exp(-t/.018))*(math.sin(2*math.pi*f*t)*math.exp(-t/.65)+.25*math.sin(2*math.pi*f*2*t)*math.exp(-t/.35)+.07*math.sin(2*math.pi*f*3*t)*math.exp(-t/.16))

specs = [
 ('01-soft-bloom','Soft Bloom',2.6,'bloom',[(.04,659.255,.8,-.18),(.29,987.767,.65,.18)],.12),
 ('02-woodland','Woodland',1.8,'wood',[(.04,523.251,.8,-.22),(.24,659.255,.7,0),(.46,783.991,.65,.22)],.045),
 ('03-moon-bowl','Moon Bowl',3.6,'bowl',[(.04,392,.9,0)],.16),
 ('04-glass-light','Glass Light',2.7,'glass',[(.04,1046.502,.7,-.2),(.34,1567.982,.48,.2)],.13),
 ('05-warm-resolve','Warm Resolve',2.8,'felt',[(.04,261.626,.48,-.3),(.065,329.628,.38,-.1),(.09,391.995,.35,.1),(.34,523.251,.55,.25)],.10),
]
report=[]
for slug,name,duration,kind,notes,wet in specs:
    n=int(duration*RATE); left=[0.0]*n;right=[0.0]*n
    for i in range(n):
        t=i/RATE
        for start,f,amp,pan in notes:
            v=amp*tone(t-start,f,kind)
            left[i]+=v*math.sqrt((1-pan)/2)
            right[i]+=v*math.sqrt((1+pan)/2)
    # Sparse, soft stereo reflections; original direct sound remains mono-compatible.
    for delay,gain in [(.071,wet),(.113,wet*.66),(.181,wet*.38)]:
        shift=int(delay*RATE)
        for i in range(n-1,shift-1,-1):
            a,b=left[i-shift],right[i-shift]
            left[i]+=b*gain;right[i]+=a*gain
    # Fade the final tail to exact digital silence; no abrupt clicks.
    fade=int(.18*RATE)
    for i in range(n-fade,n):
        gain=.5-.5*math.cos(math.pi*(n-1-i)/(fade-1))
        left[i]*=gain;right[i]*=gain
    active_n=min(n,int(1.2*RATE))
    rms=math.sqrt(sum(left[i]**2+right[i]**2 for i in range(active_n))/(2*active_n))
    peak=max(max(map(abs,left)),max(map(abs,right)))
    gain=min((10**(-21/20))/rms,.63/peak)
    frames=bytearray()
    for a,b in zip(left,right): frames.extend(struct.pack('<hh',round(a*gain*32767),round(b*gain*32767)))
    target=OUT/(slug+'.wav')
    with wave.open(str(target),'wb') as w:
        w.setnchannels(2);w.setsampwidth(2);w.setframerate(RATE);w.writeframes(frames)
    final_peak=peak*gain
    assert final_peak<.64 and len(frames)==n*4
    assert frames[:4]==bytes(4) and frames[-4:]==bytes(4)
    report.append({'file':target.name,'name':name,'duration':duration,'peak_dbfs':round(20*math.log10(final_peak),2),'sample_rate':RATE,'channels':2})
(OUT/'manifest.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
