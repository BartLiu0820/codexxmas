from pathlib import Path
import sys, numpy as np, subprocess as sp, re, json
import os
FF = os.environ.get('FFMPEG', 'ffmpeg')
sr = 48000
def decode(path):
 return np.frombuffer(sp.check_output([FF,'-nostdin','-v','error','-i',str(path),'-map','0:a:0','-ar',str(sr),'-ac','2','-f','f32le','pipe:1']),'<f4').reshape(-1,2).astype(np.float64)
def loud(x):
 proc=sp.run([FF,'-hide_banner','-nostats','-f','f32le','-ar',str(sr),'-ac','2','-i','pipe:0','-af','loudnorm=I=-16:TP=-1.5:print_format=json','-f','null','-'],input=x.astype('<f4').tobytes(),capture_output=True,check=True)
 stats=json.loads(re.search(r'{[^}]*"input_i"[^}]*}',proc.stderr.decode()).group())
 return float(stats['input_i']),float(stats['input_tp'])

import wave
os.chdir(Path(__file__).resolve().parent)
t=lambda s: round(s*sr)
x=decode('take-B.wav')
# Keep natural piano note attacks. Match the last rolled chord to the star.
intro=t(.112)
cut=t(.768)
def cross(pos,n,lag,goal=1):
    a=x[pos:pos+n]
    b=x[pos+lag:pos+lag+n]
    u=(.5-.5*np.cos(np.linspace(0,np.pi,n)))[:,None]
    return a*np.cos(u*np.pi/2)+b*np.sin(u*np.pi/2)*goal

left=t(17.515)
span=t(.405)
# Optimize correlation between the two quiet passages.
def align(pos,length,lag,spread=.018):
   a=x[pos:pos+length].mean(axis=1)
   b=x[pos+lag-t(spread):pos+length+lag+t(spread)].mean(axis=1)
   z=np.correlate(b[::6],a[::6],mode='valid')
   return lag + (np.argmax(z)*6-t(spread))
cut=align(left,span,cut)
# A held C minor chord. Extend the sustained portion by repeating it in phase.
length=t(24)
extend=length-(len(x)-intro-cut)+t(.38)
start=t(22.08);n=t(.92)
extend=-align(start,n,-extend,.044)
a=x[start:start+n];b=x[start-extend:start-extend+n]
gain=np.sqrt((a*a).sum()/(b*b).sum())
fade=(.5-.5*np.cos(np.linspace(0,np.pi,n)))[:,None]
sustain=a*(1-fade)+b*gain*fade
music=np.concatenate([x[intro:left],cross(left,span,cut),x[left+span+cut:start],sustain,x[start+n-extend:]*gain])
print('musical landmarks', (t(18.89)-intro-cut)/sr,'end',len(music)/sr, 'lag',extend/sr,'gain',gain)
def env(y,ts,db):
 y*=10**(np.interp(np.arange(len(y))/sr,ts,db)/20)[:,None]
env(music,[0,2.8,5.2,10,13,15,17,18,20,21.7,24.52],[1.1,.65,0,-.9,-.6,.2,1.3,1.65,1.3,1.,1.])
music[:t(.014)]*=np.sin(np.linspace(0,np.pi/2,t(.014)))[:,None]**2
music[-t(.38):]*=np.cos(np.linspace(0,np.pi/2,t(.38)))[:,None]**2
out=music[:length].copy()
out[:len(music)-length]+=music[length:]
# Very quiet upper resonance from this very chord, resampled two octaves up.
crystal=x[t(18.89):t(23.615):4].copy()
crystal*=np.sin(np.minimum(np.arange(len(crystal))/t(.008),1.)*np.pi*.5)[:,None]**2
crystal*=np.cos(np.clip((np.arange(len(crystal))-.55*sr)/(.62*sr),0.,1.)*np.pi*.5)[:,None]**2
for j,fac in enumerate([.18,.061,.028,.014]):
 start_at=t(18.0+j*.228)
 out[start_at:start_at+len(crystal)]+=fac*crystal[:,::1 if j%2==0 else -1]
i,pk=loud(out)
out*=10**(min(-16.2-i,-1.68-pk)/20)
def write(f,a):
 with wave.open(f,'wb') as w:
  w.setparams((2,2,sr,len(a),'NONE','not compressed'))
  w.writeframes(np.rint(np.clip(a,-1,1)*32767).astype('<i2').tobytes())
write('chengdu-snow.wav',out)

print('final',loud(out),'seam peak',np.max(np.abs(out[0]-out[-1])))

sp.check_call([FF,'-nostdin','-v','error','-y','-i','chengdu-snow.wav','-metadata','title=雪落蓉城','-metadata','comment=原创三维动画《蓉城星雪》 · Suno 配乐《雪落蓉城》','-c:a','libmp3lame','-b:a','192k','chengdu-snow.mp3'])
