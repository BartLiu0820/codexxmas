// A felt attack and short, slightly detuned upper partials above the piano.
const scale=[67,70,72,75,77,79,82,84,87] // C minor pentatonic, G4 to Eb6
const clamp=x=>Math.max(0,Math.min(1,x))

export function makeChime(){
  let ctx,last=-1
  const voices=new Set()
  function release(voice){
    // Fade the whole gesture, including any notes scheduled in the future.
    voice.gain.setTargetAtTime(0,ctx.currentTime,.004)
    voices.delete(voice)
  }
  function mute(){
    voices.forEach(release)
    last=-1
  }
  function play(x=.5,y=.5,variant=0){
    const Context=window.AudioContext||window.webkitAudioContext
    if(!Context)return
    try{
      if(!ctx||ctx.state==='closed')ctx=new Context()
      // Keep both resume and the first source start in the touch handler.
      if(ctx.state!=='running')ctx.resume().catch(()=>{})
      const now=ctx.currentTime,elapsed=now-last
      if(elapsed<.045)return
      last=now
      if(voices.size>=4)release(voices.values().next().value)
      const voice=ctx.createGain()
      voices.add(voice)
      voice.gain.value=.053+.039*clamp(elapsed/.32)
      const pan=ctx.createStereoPanner?.()
      if(pan){
        pan.pan.value=(clamp(x)-.5)*.64
        voice.connect(pan)
      }
      ;(pan||voice).connect(ctx.destination)
      let active=0
      function note(midi,delay,level,duration){
        const hz=440*2**((midi-69)/12),at=now+delay
        function partial(ratio,weight,decay,attack){
          const osc=ctx.createOscillator(),env=ctx.createGain()
          osc.frequency.value=hz*ratio
          env.gain.setValueAtTime(0,at)
          env.gain.linearRampToValueAtTime(level*weight,at+attack)
          env.gain.exponentialRampToValueAtTime(.00005,at+decay)
          osc.connect(env)
          env.connect(voice)
          active++
          osc.onended=()=>{
            osc.disconnect()
            env.disconnect()
            if(--active===0){
              voice.disconnect()
              pan?.disconnect()
              voices.delete(voice)
            }
          }
          osc.start(at)
          osc.stop(at+decay+.012)
        }
        partial(1,1,duration,.009)
        partial(2.006,.17,duration*.43,.005)
        partial(3.97,.044,duration*.15,.003)
      }
      const i=Math.round(5*(1-clamp(y))+clamp(x))
      if(variant===3){
        note(72,0,.94,1.55)
        note(79,.128,.67,1.46)
        note(84,.268,.46,1.37)
      }else if(variant===1){
        note(scale[i],0,.87,1.42)
        note(scale[i+2],.103,.43,1.19)
      }else if(variant===2){
        note(scale[i+2],0,.75,.99)
      }else note(scale[i+1],0,.91,1.27)
    }catch{
      // Audio can be unavailable in an embedded browser. Keep touch FX usable.
      mute()
    }
  }
  return {play,mute}
}
