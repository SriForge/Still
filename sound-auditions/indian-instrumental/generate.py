"""Original instrumental-inspired synthesis studies, not recorded instruments.
No app code, runtime assets, or preferences are changed by this script.
"""
import math, random, wave, struct, json
from array import array
from pathlib import Path
SR=44100
TAU=2*math.pi
OUT=Path(__file__).parent
random.seed(42)

def note(kind,f,duration,velocity=1,slide=0):
    out=array('f');phase=0.0; breath=0.0
    for i in range(int(SR*duration)):
        t=i/SR
        if kind=='flute':
            # Breath onset, smooth pitch settling, delayed vibrato, and rounded release.
            vibrato=0.0027*min(1,t/.6)*math.sin(TAU*4.7*t)
            pitch=f*(1+vibrato)*(2**((-0.23*math.exp(-t/.075)+slide*math.exp(-t/.16))/12))
            phase+=TAU*pitch/SR
            env=min(1,t/.075)*min(1,max(0,(duration-t)/.24))
            env=math.sin(math.pi/2*env)*(1-.13*t/duration)
            breath=.82*breath+.18*random.uniform(-1,1)
            v=env*(math.sin(phase)+.18*math.sin(2*phase+.13)+.055*math.sin(3*phase)+.016*math.sin(4*phase)+.075*breath)
        elif kind=='santoor':
            phase=TAU*f*t
            env=(1-math.exp(-t/.003))
            # Paired strings, a restrained hammer transient, and sympathetic overtones.
            v=0.0
            for h in range(1,7):
                decay=(1.22 if h==1 else .75/math.sqrt(h))
                v+=(1/h**1.7)*math.exp(-t/decay)*(math.sin(phase*h)+.45*math.sin(phase*h*1.0017+.04))
            v*=env
        else:
            # Plucked-string study with a soft pitch approach and evolving harmonic decay.
            pitch=f*2**((slide*math.exp(-t/.21)+.025*math.sin(TAU*4.2*t)*(1-math.exp(-t/.4)))/12)
            phase+=TAU*pitch/SR
            env=1-math.exp(-t/.004)
            v=0.0
            for h in range(1,10):
                v+=(1/h**1.48)*math.sin(h*phase+.04*h)*math.exp(-t/(1.45/(h**.52)))
            v=math.tanh(v*1.1)*env
        fade=min(1,max(0,(duration-t)/.09))
        out.append(v*velocity*fade)
    return out

def render(slug,title,duration,kind,notes):
    n=int(duration*SR);L=array('f',[0])*n;R=array('f',[0])*n
    def mix(data,start,pan,gain):
        offset=int(start*SR); gl=math.sqrt((1-pan)/2)*gain;gr=math.sqrt((1+pan)/2)*gain
        for j,v in enumerate(data):
            k=offset+j
            if k>=n:break
            L[k]+=v*gl;R[k]+=v*gr
    for index,(start,semi,length,level,slide) in enumerate(notes):
        freq=261.625565*2**(semi/12)
        mix(note(kind,freq,length,level,slide),start,(-.12 if index%2==0 else .12),.72)
    # A quiet open-fifth bed joins the phrase; it is not a sampled tanpura recording.
    for i in range(n):
        t=i/SR
        env=min(1,t/.38)*min(1,max(0,(duration-t)/1.4))
        drone=.037*env*(math.sin(TAU*130.8128*t)+.38*math.sin(TAU*196.0*t)+.24*math.sin(TAU*261.6256*t))
        L[i]+=drone;R[i]+=drone
    # Diffuse stereo room, with no long or distracting rhythmic echo.
    dryL=L[:];dryR=R[:]
    for delay,gain in [(.043,.10),(.079,.08),(.127,.065),(.181,.05),(.263,.035),(.379,.02)]:
        shift=int(delay*SR)
        for i in range(shift,n):
            L[i]+=dryR[i-shift]*gain;R[i]+=dryL[i-shift]*gain
    fade=int(.65*SR)
    for i in range(n-fade,n):
        a=(n-1-i)/(fade-1);g=.5-.5*math.cos(math.pi*a)
        L[i]*=g;R[i]*=g
    peak=max(max(map(abs,L)),max(map(abs,R)))
    rms=math.sqrt((sum(v*v for v in L)+sum(v*v for v in R))/(2*n))
    gain=min(10**(-21/20)/rms,.71/peak)
    data=bytearray()
    for a,b in zip(L,R):data.extend(struct.pack('<hh',round(a*gain*32767),round(b*gain*32767)))
    with wave.open(str(OUT/(slug+'.wav')),'wb') as w:
        w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes(data)
    assert data[:4]==bytes(4) and data[-4:]==bytes(4)
    assert peak*gain<.72
    # Confirm there is musical energy through the later part, not a padded short cue.
    late=math.sqrt(sum(float(v)**2 for v in L[int(6*SR):int(8*SR)])/(2*SR))*gain
    assert late>.004
    return {'file':slug+'.wav','title':title,'duration_seconds':duration,'type':'original synthesized instrument-inspired sketch','peak_dbfs':round(20*math.log10(peak*gain),2),'rms_dbfs':round(20*math.log10(rms*gain),2)}

results=[]
results.append(render('01-bansuri-dawn','Bansuri Dawn',10.5,'flute',[
 (.04,12,1.25,.69,-.3),(1.15,14,1.10,.60,-.5),(2.12,16,1.48,.68,-.55),
 (3.49,19,1.12,.57,-.6),(4.47,16,1.15,.63,.4),(5.50,14,1.48,.58,.3),
 (6.86,12,2.42,.67,.2)]))
results.append(render('02-santoor-courtyard','Santoor Courtyard',10.0,'santoor',[
 (.04,0,2.5,.74,0),(.55,7,2.5,.48,0),(1.08,12,2.5,.60,0),(1.82,14,2.5,.54,0),
 (2.60,16,2.5,.60,0),(3.39,19,2.5,.47,0),(4.22,16,2.5,.51,0),
 (5.04,14,2.5,.48,0),(5.88,7,2.6,.44,0),(6.70,12,2.8,.63,0),(7.12,0,2.8,.37,0)]))
results.append(render('03-veena-evening','Veena Evening',11.5,'veena',[
 (.04,0,2.7,.64,-.6),(.95,4,2.2,.43,-1.2),(1.80,7,2.4,.49,-.9),
 (2.74,9,2.5,.46,-1.6),(3.75,12,2.5,.54,-.8),(4.85,9,2.4,.45,.8),
 (5.90,7,2.4,.46,.65),(6.94,4,2.5,.42,.5),(8.00,0,3.5,.64,.35)]))
(OUT/'manifest.json').write_text(json.dumps(results,indent=2)+'\n')
print(json.dumps(results,indent=2))
