import numpy as np, wave
SR=44100; D=23.5; N=int(SR*D); t=np.arange(N)/SR
out=np.zeros(N); rnd=np.random.default_rng(1)
def add(sig,at,g=1.0):
    i=int(at*SR); j=min(N,i+len(sig)); out[i:j]+=sig[:j-i]*g
def env(n,a=.005,r=.3):
    x=np.arange(n)/SR; return np.minimum(1,x/a)*np.exp(-x/r)
def lp(x,k=8):  # crude low-pass
    return np.convolve(x,np.ones(k)/k,'same')
BPM=88; beat=60/BPM
# pad drone: A minor, slow swell
def note(f): return np.sin(2*np.pi*f*t)+.4*np.sin(2*np.pi*f*2.003*t)+.2*np.sin(2*np.pi*f*3.01*t)
chords=[[110,130.81,164.81],[87.31,110,130.81],[98,123.47,146.83],[82.41,110,130.81]]
pad=np.zeros(N); bar=beat*4
for i,c in enumerate(chords*3):
    s=i*bar; m=(t>=s)&(t<s+bar+.3)
    if not m.any(): continue
    e=np.clip((t-s)/.4,0,1)*np.clip((s+bar+.3-t)/.4,0,1)
    pad+=sum(note(f) for f in c)*e*m
pad=lp(pad,30)*.05
pad*=np.clip(t/1.5,0,1)
# kick / snare / hat (lo-fi groove) start at 1.4s
def kick():
    n=int(.35*SR); x=np.arange(n)/SR; f=50+90*np.exp(-x*30); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-x*9)
def snare():
    n=int(.25*SR); x=np.arange(n)/SR; return (lp(rnd.standard_normal(n),3)*.7+np.sin(2*np.pi*190*x)*.5)*np.exp(-x*18)
def hat():
    n=int(.06*SR); x=np.arange(n)/SR; h=rnd.standard_normal(n); h=h-lp(h,4); return h*np.exp(-x*70)
b0=1.4; k=0
while b0+k*beat<D-1.2:
    tb=b0+k*beat
    if 14.4<tb<14.9 or 19.95<tb<20.3: k+=1; continue
    if k%4 in (0,2) or (k%8==7): add(kick(),tb,.55)
    if k%4 in (1,3): add(snare(),tb,.22)
    add(hat(),tb+beat/2,.09); add(hat(),tb,.05)
    k+=1
# footsteps 0-3.9
for s in np.arange(.2,3.9,.4): add(lp(rnd.standard_normal(int(.08*SR)),6)*env(int(.08*SR),.002,.02),s,.25)
# paper rustle
def rustle(d): n=int(d*SR); h=rnd.standard_normal(n); h=h-lp(h,3); return h*np.sin(np.linspace(0,np.pi,n))**2*(.6+.4*np.sin(np.linspace(0,60,n)))
add(rustle(.5),4.0,.12); add(rustle(.4),4.6,.15); add(rustle(.35),7.0,.2)
# whooshes
def whoosh(d,up=True):
    n=int(d*SR); h=rnd.standard_normal(n); a=np.linspace(0,1,n)
    sm=np.array([lp(h[i:i+2048],int(2+28*(1-a[i])))[:2048] for i in range(0,n,2048)]).ravel()[:n] if False else lp(h,6)
    return sm*(np.sin(np.pi*a)**2)
add(whoosh(.5),7.2,.35)
for s in (7.55,8.15,8.75): add(whoosh(.35),s,.3); add(kick()*1.0,s+.3,.4)
add(whoosh(.45),10.3,.3)
# riser 12.4 -> 14.5
n=int(2.1*SR); x=np.arange(n)/SR; f=200+900*(x/2.1)**2
riser=(np.sin(2*np.pi*np.cumsum(f)/SR)*.3+lp(rnd.standard_normal(n),3)*.5)*(x/2.1)**2
add(riser,12.4,.25)
add(whoosh(.4),13.6,.4)
# big impact at 14.6 + sub tail
n=int(3.5*SR); x=np.arange(n)/SR
boom=np.sin(2*np.pi*np.cumsum(45+60*np.exp(-x*6))/SR)*np.exp(-x*1.3)+lp(rnd.standard_normal(n),12)*np.exp(-x*4)*.6
add(boom,14.6,.9)
# shimmer on reveal
for i,f in enumerate([440,523.25,659.25,880]): add(np.sin(2*np.pi*f*x[:int(2*SR)])*np.exp(-x[:int(2*SR)]*2)*.06,15.2+i*.12)
# black-flash dropout and fade
out+=pad
m=(t>=20.0)&(t<20.25); out[m]*=.05
out*=np.clip((D-t)/1.3,0,1)
out=np.tanh(out*1.4)/np.tanh(1.4)
out/=np.max(np.abs(out))*1.12
st=np.stack([out,out],1)
with wave.open('audio.wav','wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st*32767).astype('<i2').tobytes())
print('ok')
