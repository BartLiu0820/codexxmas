"""Make a separate cadence for the short. The interactive soundtrack stays a loop."""
from pathlib import Path
import wave
import numpy as np

root = Path(__file__).resolve().parent
with wave.open(str(root/'chengdu-snow.wav')) as wav:
    rate = wav.getframerate()
    assert rate == 48000 and wav.getnchannels() == wav.getsampwidth() == 2
    audio = np.frombuffer(wav.readframes(round(20.5*rate)), '<i2').reshape(-1,2)/32768.
time = np.arange(len(audio))/rate

def ramp(a,b):
    return .5-.5*np.cos(np.pi*np.clip((time-a)/(b-a),0,1))

# A little air before the rolled chord, with its final high C at 18.4s.
audio *= 10**((-.95*(ramp(17.32,17.77)-ramp(17.90,18.055))+.6*ramp(17.94,18.33))[:,None]/20)
t = np.maximum(0,time-18.39)
for i in (0,1):
    # One soft celesta attack. No delayed notes after the cadence.
    tone=np.zeros_like(t)
    for frequency,level,decay in [(525.2,.024,.48),(1050.6,.044,.56),(2103.2,.012,.29),(4188,.0025,.105)]:
        tone += level*np.exp(-t/decay)*np.sin(2*np.pi*(frequency+(-1 if i==0 else 1)*.34)*t)
    audio[:,i]+=tone*(1-np.exp(-t/.005))
# The piano damper and the film fade close together.
audio *= (1-ramp(19.04,20.5))[:,None]
with wave.open(str(root/'chengdu-ending.wav'),'wb') as wav:
    wav.setparams((2,2,rate,len(audio),'NONE','not compressed'))
    wav.writeframes(np.rint(np.clip(audio*32768,-32768,32767)).astype('<i2').tobytes())
