# Premium cinematic score: sub drone, felt-piano motif, ticking clock, whooshes,
# riser into a big hit with long reverb, shimmer chord. All synthesized (original audio).
import numpy as np, wave
SR=44100; D=23.5; N=int(SR*D); t=np.arange(N)/SR
rnd=np.random.default_rng(3)
dry=np.zeros(N); wetsend=np.zeros(N)
def add(sig,at,g=1.0,rev=.3):
    i=int(at*SR); j=min(N,i+len(sig)); dry[i:j]+=sig[:j-i]*g; wetsend[i:j]+=sig[:j-i]*g*rev
def lp(x,k): return np.convolve(x,np.ones(k)/k,'same')
def tt(d): return np.arange(int(d*SR))/SR

# reverb: exponentially decaying filtered noise IR (2.8 s), FFT convolution
ir=rnd.standard_normal(int(2.8*SR))*np.exp(-tt(2.8)*2.2); ir=lp(ir,6); ir/=np.sqrt((ir**2).sum())
def conv(a,b):
    n=1<<int(np.ceil(np.log2(len(a)+len(b)))); return np.fft.irfft(np.fft.rfft(a,n)*np.fft.rfft(b,n),n)[:len(a)]

# sub drone in D, swelling
drone=(np.sin(2*np.pi*36.7*t)+.5*np.sin(2*np.pi*73.4*t)+.18*np.sin(2*np.pi*110.1*t+np.sin(t*.7)))
drone*=np.clip(t/2.5,0,1)*.09*(1+.25*np.sin(t*.9))
dry+=drone*(t<14.5); wetsend+=drone*.2*(t<14.5)

# felt piano note
def piano(f,d=2.2,v=1.):
    x=tt(d); s=sum(np.sin(2*np.pi*f*k*x)*(.6**(k-1))*np.exp(-x*(1.8+k*.9)) for k in range(1,6))
    return lp(s*np.minimum(1,x/.004),3)*v
motif=[(0.6,293.66),(1.3,349.23),(2.0,440.0),(2.7,523.25),(3.4,440.0),(4.6,587.33),(5.3,523.25),(6.0,440.0),(6.7,349.23),
       (10.6,293.66),(11.3,349.23),(12.0,392.0),(12.7,440.0)]
for at,f in motif: add(piano(f),at,.16,.55); add(piano(f/2,2.6,.7),at,.08,.5)

# ticking clock / footsteps feel during walk
def tick(): x=tt(.03); h=rnd.standard_normal(len(x)); h=h-lp(h,3); return h*np.exp(-x*220)
for s in np.arange(.4,4.3,.48): add(tick(),s,.12,.15)
# low heartbeat pulses
def thump(): x=tt(.4); return np.sin(2*np.pi*np.cumsum(42+40*np.exp(-x*25))/SR)*np.exp(-x*10)
for s in (1.8,2.25,3.8,4.25,8.0,8.45,9.6,10.05): add(thump(),s,.35,.1)

# whooshes (band-shaped noise swells)
def whoosh(d):
    x=tt(d); h=rnd.standard_normal(len(x)); a=x/d; lo=lp(h,4)-lp(h,40); return lo*np.sin(np.pi*a)**2.5
add(whoosh(.7),4.25,.5,.4); add(whoosh(.6),7.0,.55,.4)
for s in (7.45,7.9,8.35): add(whoosh(.35),s,.35,.3)
add(whoosh(.6),10.2,.45,.4)

# paper/card shimmer when card appears
for i,f in enumerate([1174.7,1568,1760]): add(np.sin(2*np.pi*f*tt(1.5))*np.exp(-tt(1.5)*3),4.75+i*.07,.025,.8)

# riser 12.2 -> 14.6
x=tt(2.4); f=110+700*(x/2.4)**2.2
riser=(np.sin(2*np.pi*np.cumsum(f)/SR)*.35+(lp(rnd.standard_normal(len(x)),3))*.4)*(x/2.4)**2.5
add(riser,12.2,.28,.4)

# big hit at 14.6
x=tt(4.0)
hit=np.sin(2*np.pi*np.cumsum(34+70*np.exp(-x*7))/SR)*np.exp(-x*1.1)+lp(rnd.standard_normal(len(x)),20)*np.exp(-x*5)*.7
add(hit,14.6,.95,.6)
# warm chord bed after reveal (Dmaj9 voicing, slow attack)
x=tt(8.9)
bed=sum(np.sin(2*np.pi*fq*x)+.3*np.sin(2*np.pi*fq*2.001*x) for fq in (146.83,220,293.66,369.99,440,659.25))
bed*=np.minimum(1,x/1.8)*.03
add(bed,14.6,1,.6)
for i,fq in enumerate([587.33,739.99,880,1108.73]): add(piano(fq,3,.9),15.4+i*.18,.1,.8)

wet=conv(wetsend,ir)
mix=dry+wet*.9
m=(t>=20.0)&(t<20.2); mix[m]*=.05
mix*=np.clip((D-t)/1.4,0,1)
mix=np.tanh(mix*1.3); mix/=np.max(np.abs(mix))*1.1
st=np.stack([mix,np.roll(mix,int(.012*SR))*.96+mix*.04],1)
with wave.open('audio.wav','wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st*32767).astype('<i2').tobytes())
print('ok')
