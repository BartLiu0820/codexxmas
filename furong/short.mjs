// Camera cues in seconds against the short film piano cadence.
// Arrays contain yaw, vertical span, height, eye offset, focus and lateral aim.
const mix=(a,b,u)=>a+(b-a)*u
const ease=(a,b,t)=>{let u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u**3*(10+u*(-15+6*u))}
const lerp=(a,b,u)=>a.map((x,i)=>i===1?Math.exp(mix(Math.log(x),Math.log(b[i]),u)):mix(x,b[i],u))
export function shot(t){

 const panda=s=>[.31+.066*s,2.90+.18*s,3.24+.038*s,-.14+.085*s,.65,.04]

 let p
 if(t<4.62){
   const drift=[.31+.066*t+ease(1.4,2.60,t)*(.31+.117*(t-2.4)),14.88-.22*(t-2.35),4.56+.05*(t-2.35),1.23-.19*(t-2.35),0,.14]
   p=lerp(panda(t),drift,ease(.56,2.47,t))
 }else if(t<9.17){
   const s=t-4.62
   const flower=[1.308+.079*s,1.96+.28*s,3.80+.101*s,.60-.17*s,.83,.054]
   const a=t-8.02
   p=lerp(flower,[1.713+.125*a,3.07-.23*a,5.08+.112*a,-.3-.24*a,.97,.074],ease(5.57,7.28,t))
 }else{
   // Shed angular velocity continuously as the scattered needles settle.
   // Integral of 1 - smoothstep(u), reaching exactly zero speed at the low note.
   const a=12.52,b=17.92
   const v=Math.min(1,Math.max(0,(t-a)/(b-a)))
   const orbitT=Math.min(t,a)+(b-a)*(v-v**3+.5*v**4)
   const s=t-9.17
   const star=[2.46+.41*s,4.48+.55*s,8.77-.27*s,-1.9+.26*s,0,.05]
   const g=ease(11.62,14.08,t)-ease(14.08,16.6,t)
   const k=ease(14.93,b,t)
   const drift=[2.36+.298*(orbitT-9.17),14.33+.59*g+.96*k,4.66+.24*k,
     mix(1.08+.47*Math.cos(.57*s),1.1,k),0,.14*(1-k)]
   p=lerp(star,drift,ease(9.86,11.84,t))
 }
 const [yaw,span,y,eye,focus,x]=p
 return {yaw,span,y,eye,focus,x}
}

// Lock motion at the last rolled high note, retaining only a decay in light.
// Store editorial time separately from the scene clock for the last glints.
export const length=20.5
export function shortFrame(frame,t,w,h){
 const a=17.70,b=18.4
 const v=Math.min(1,Math.max(0,(t-a)/(b-a)))
 const motionTime=Math.min(t,a)+(b-a)*(v-v**3+.5*v**4)
 const p=frame(motionTime,w,h,{shot:shot(t)})
 p[55]=Math.exp(-(((t-18.10)/.19)**2))*.84+Math.exp(-(((t-18.40)/.18)**2))*.96
 p[63]=t
 return p
}
