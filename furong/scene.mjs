import {camera} from './camera.mjs'
import * as T from 'three'
import {panda} from './panda.mjs'
import * as S from './shaders.mjs'

const {PI,sin,cos,pow,sqrt,abs,min,max}=Math, tau=2*PI
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), C=c=>new T.Color(c)
const from=(a,r,y)=>V(sin(a)*r,y,cos(a)*r)
const dir=(a,y)=>from(a,1,y).normalize()
const sat=x=>min(1,max(0,x)), smooth=(a,b,x)=>{x=sat((x-a)/(b-a));return x*x*(3-2*x)}
const mix=(a,b,t)=>a+t*(b-a)
const Z=9.52
export function frame(t,width,height,control={}){
  const {turn=0,magic=0,auto=1,shot}=control
  // Manual viewing holds the camera pose while snow, sparkles and music run.
  const u=(control.viewTime??t)*tau/24,aspect=width/height
  const {close,gust,distance,scale,y,pan,pitch}=camera(t,control)
  const spin=shot?.yaw??u-.41*(sin(u-2.094395)+.8660254)+turn
  const glint=max(magic,auto*smooth(14.9,18,t)*smooth(22.9,18.1,t))
  const chime=max(magic,auto*Math.exp(-((t-18)**2)/.26))
  const aim=shot?V(shot.x,shot.y,0):V(pan,4.97+y+(control.offset??0)+.095*sin(u*2),0)
  // Physically move through the foreground on the wide shot. Once at the
  // tree, use the lens to frame the detail without clipping nearby snow.
  const {cover=0,card}=control
  const span=shot?.span??mix(max(control.minSpan??12.35,8.14/aspect),card?.span??0,cover)*scale/distance
  const cam=new T.PerspectiveCamera(2*Math.atan(span/42)*180/PI,aspect,.2,100)
  // Shift the lens rather than rotating the tree or stretching the canvas.
  if(cover){
    cam.projectionMatrix.elements[8]=(1-2*card.x)*cover
    cam.projectionMatrix.elements[9]=(2*card.y-1)*cover
  }
  cam.position.copy(aim).add(V(0,shot?.eye??1.15+.47*sin(u)+pitch+.8*(distance-1),21*distance))
  cam.lookAt(aim);cam.updateMatrixWorld()
  let vp=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  return Float32Array.from([...vp.elements,...cam.matrixWorldInverse.elements,...new T.Matrix4().makeRotationY(spin).elements,
    t,t*tau/24,width,height, shot?.focus??close, gust,glint,chime, height/span,spin,auto,magic,cam.position.x,cam.position.y,cam.position.z,0])
}
class Stream{
 constructor(stride){this.stride=stride;this.ar=new Float32Array(4096*stride);this.n=0}
 put(...args){if(this.n+args.length>this.ar.length){const a=new Float32Array(this.ar.length*2);a.set(this.ar);this.ar=a}this.ar.set(args,this.n);this.n+=args.length}
 get data(){return this.ar.subarray(0,this.n)}
 get count(){return this.n/this.stride}
}
export function makeWorld(detail=1,mobile=false){
 // Offline rendering consumes the same geometry without waiting for UI frames.
 const steps=worldSteps(detail,mobile)
 let step=steps.next()
 while(!step.done)step=steps.next()
 return step.value
}

// Each yield reports a completed fraction of the geometry work. Keep the
// random sequence local so that suspending a build cannot alter its layout.
export function* worldSteps(detail=1,mobile=false){
 let seed=4780007
 function random(){let n=seed=seed+0x6D2B79F5|0;n=Math.imul(n^n>>>15,1|n);n^=n+Math.imul(n^n>>>7,61|n);return ((n^n>>>14)>>>0)/4294967296}
 const r=(a,b)=>a+(b-a)*random(),pick=a=>a[(random()*a.length)|0]
 const passes=[]
 function layer(vs,fs,attrs=[],data=[],idx=[],mode=0,blend=0,depth=1,target=0){
   passes.push({vs,fs,attrs,data:data instanceof Float32Array?data:new Float32Array(data),idx:new Uint32Array(idx),mode,blend,depth,target})
 }
 layer(S.quad,S.sky,[],[],[],0,0,0)
 const solid=new Stream(12),indices=[],pine=new Stream(11),lights=new Stream(12),dust=new Stream(12)
 function mesh(g,hue,metal=0,rough=.4,type=0,mat=null,axis=0,phase=0){
   const offset=solid.count,p=g.attributes.position,n=g.attributes.normal,index=g.index?.array,c=hue.isColor?hue:C(hue)
   const a=V(),b=V(),nm=mat&&new T.Matrix3().getNormalMatrix(mat)
   for(let i=0;i<p.count;i++){
     a.fromBufferAttribute(p,i);b.fromBufferAttribute(n,i)
     if(mat){a.applyMatrix4(mat);b.applyMatrix3(nm).normalize()}
     solid.put(a.x,a.y,a.z,b.x,b.y,b.z,c.r,c.g,c.b,metal,rough,type+axis)
   }
   if(index){for(let i=0;i<index.length;i++)indices.push(index[i]+offset)}
   else for(let i=0;i<p.count;i++)indices.push(i+offset)
 }
 const sphere=new T.SphereGeometry(1,detail>.8?24:16,detail>.8?15:10),bead=new T.SphereGeometry(1,8,6),cyl=new T.CylinderGeometry(1,1,1,10)
 function ell(p,x,y,z,c,m=.5,rough=.18,type=0,q=new T.Quaternion()){
   mesh(x<.056?bead:sphere,c,m,rough,type,new T.Matrix4().compose(p,q,V(x,y,z)))
 }
 function rod(a,b,w,color=0xe5a44b,met=.74,ty=0){
   const d=b.clone().sub(a),mat=new T.Matrix4().compose(a.clone().lerp(b,.5),new T.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize()),V(w,d.length(),w))
   mesh(cyl,color,met,.26,ty,mat)
 }
 function pipe(pts,rad,c,m=.85,ty=0,steps=16){
   mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),steps,rad,5,false),c,m,.23,ty)
 }
 function point(p,size,c,energy,kind=0,phase=random(),x=0,y=0,buf=lights){
  c=c.isColor?c:C(c)
  buf.put(p.x,p.y,p.z,size,c.r,c.g,c.b,energy,kind,phase,x,y)
 }
 function flare(p,size,c,k,kind=0,phase=random(),x=0,y=0){point(p,size,c,k,kind,phase,x,y)}
 function profile(y){return .16+3.15*pow(sat((8.96-y)/8.15),.865)}
 // Warm miniature bulbs and their local light field.
 const lamps=new Map()
 const grid=(i,j,k)=>i*16384+j*128+k
 function lamp(p,c=0xffb051,k=1){
   const x=Math.floor(p.x*2),y=Math.floor(p.y*2),z=Math.floor(p.z*2)
   const l=[p,C(c).multiplyScalar(k)]
   for(let a=x-1;a<=x+1;a++)for(let b=y-1;b<=y+1;b++)for(let d=z-1;d<=z+1;d++){
     const key=grid(a,b,d)
     if(!lamps.has(key))lamps.set(key,[])
     lamps.get(key).push(l)
   }
 }
 function irradiance(p){
   const a=lamps.get(grid(Math.floor(p.x*2),Math.floor(p.y*2),Math.floor(p.z*2))), col=C(0)
   if(a)for(const [pos,c] of a){
    const d=pos.distanceToSquared(p),f=max(0,1-d*3)
    if(f>0){const m=.018*f*f/(.014+d);col.r+=c.r*m;col.g+=c.g*m;col.b+=c.b*m}
   }
   return col
 }
 const fasteners=[]
 for(let i=0;i<530;i++){
   const h=1.06+7.83*pow(random(),1.7),a=i*2.399,radius=profile(h)*r(.67,1.015),p=from(a,radius,h)
   const color=pick([0xffaa44,0xffab48,0xffb452,0xffcc66,0xffdd8c,0xff8173,0xff7f66,0xc1faff])
   const size=r(.022,.051),ph=random()
   lamp(p,color,.38*smooth(9.3,4.5,h)+.012)
   point(p,size,color,r(3,8),0,ph)
   if(i%6===2)flare(p,size*6,0xffdb92,1.25,1,ph)

 }
 lamp(V(0,9.04,0),0xffbf47,.14)
 // Hand-shaped Chengdu ornaments: warm enamel, sculpted hibiscus and pendant pandas.
 function cap(p,w,len,ty=0){
   const top=p.clone().add(V(0,w,0))
   rod(top.clone().add(V(0,-.012,0)),top.clone().add(V(0,w*.23,0)),w*.235,0xffca72,.83,ty)
   const q=top.clone().add(V(0,len,0))
   rod(top,q,.0041,0xf2b567,.67,ty)
   const b=q.clone().multiply(V(.77,1,.77));b.y+=.085
   rod(q,b,.009,0x483326,.1,5);fasteners.push([b,q,.63])
 }
 function bauble(p,w,col){
   ell(p,w,w*1.02,w,col,.65,r(.105,.255),1)
   cap(p,w,r(.08,.205),1)
 }
 const used=[]
 function reserve(p,w){if(used.some(([q,t])=>p.distanceToSquared(q)<(t+w)**2))return false;used.push([p,w]);return true}
 const doll=panda()
 yield .03
 for(let [a,y,s] of [[-.33,3.12,.84],[-(tau/3-.41*.8660254)+.022,5.00,.78],[2.18,3.87,.82]]){
   const p=from(a,profile(y)+.071,y)
   reserve(p,.66*s)
   doll.scale.setScalar(s);doll.rotation.y=a;doll.position.copy(p);doll.updateMatrixWorld(true)
   doll.traverse(obj=>{if(obj.isMesh)mesh(obj.geometry,obj.material.color,obj.material.metalness,obj.material.roughness,2,obj.matrixWorld)})
   const q=p.clone().add(V(0,.71*s,0))
   rod(p.clone().add(V(0,.52*s,0)),q,.006,0xffc556,.83,2)
   const branch=q.clone().add(from(a,-.72,.12))
   rod(branch,q,.016,0x4c4527,.05,5);fasteners.push([branch,q,1.06])
   ell(q,.027,.028,.027,0xffcc77,.72,.24,2)
 }
 yield .07
 function blossom(p,a,s){
   const mat=new T.Matrix4().makeRotationFromEuler(new T.Euler(r(-.27,.16),a,r(-.6,.6),'YXZ')).setPosition(p)
   const world=(x,y,z)=>V(x*s,y*s,z*s).applyMatrix4(mat)
   const pale=random()<.38
   for(let j=0;j<9;j++){
     const inner=j>4,ang=j*(inner?tau/4:tau/5)+(inner?.39:0),size=r(.92,1.08)*(inner?.64:1)
     const g=new T.PlaneGeometry(1,1,10,7),pos=g.attributes.position
     for(let k=0;k<pos.count;k++){
       const u=pos.getX(k)*2, t=pos.getY(k)+.5
       const scallop=.027*cos(u*12+1.3*j)+.035*sin(5*u+j)-.035*Math.exp(-45*u*u)
       const x=u*(.075+.49*pow(sin(PI*t*.8),.7))*size
       const y=(.028+t*(.98-.235*pow(u,4)+scallop))*size
       const z=(.05+.29*sin(t*2.2)+.15*u*u*t+.11*u*t+.045*sin(9*u+j)*t*t+(inner?.23*t:0))
       const pt=world(x*cos(ang)-y*sin(ang),y*cos(ang)+x*sin(ang),z)
       pos.setXYZ(k,pt.x,pt.y,pt.z)
     }
     g.computeVertexNormals()
     mesh(g,pale?(inner?0xff717d:0xffbec7):(inner?0xeb2b61:0xf27793),.15,.36,3)
   }
   ell(world(0,0,.245),s*.205,s*.205,s*.19,0xffad38,.42,.18,4)
   for(let j=0;j<9;j++){
     const h=j*2.4, d=r(.06,.213),q=world(d*cos(h),d*sin(h),r(.40,.62))
     rod(world(0,0,.24),q,.0042,0xffcb57,.65)
     ell(q,.013,.013,.013,0xffd27b,.32,.24,4)
   }
   point(world(0,0,.67),s*.18,0xffac55,2.35)
   lamp(world(0,0,.37),0xff5168,.22)
 }
 for(let i=0;i<31;i++){
   let y=1.24+6.94*pow((i+.1)/31,1.35),a=i*2.39996+.35
   const w=r(.167,.258)*mix(1,.74,smooth(4.8,8.65,y))
   for(let j=0;j<7;j++){
     const p=from(a,profile(y)*r(.922,1.007),y)
     if(reserve(p,w*1.13)){blossom(p,a,w);break}
     a+=.63
   }
   if((i+1)%8===0)yield .07+.07*(i+1)/31
 }
 yield .14
 for(let i=0;i<118;i++){
   let y=1.13+7.24*pow(random(),1.55),a=i*2.4
   const w=r(.072,.147)*mix(1,.67,smooth(5.4,8.6,y))
   for(let j=0;j<6;j++){
     const p=from(a,profile(y)*r(.79,.978),y)
     if(reserve(p,w*1.42)){
       bauble(p,w,pick([0xec153b,0xd60627,0xb30020,0xffa935,0xe09339,0xe03556,0xffb495,0x951332,0xf5ae54,0xeee0c9,0x9a0c2a]))
       break
     }
     a+=.8
   }
   if((i+1)%30===0)yield .14+.06*(i+1)/118
 }
 yield .20
 // Fir boughs fork into asymmetrical sprays, each needle has a lit tip and tapered blade.
 mesh(new T.CylinderGeometry(.047,.235,8.93,18,5).translate(0,4.46,0),0x57261d,.15,.75,5)
 const core=V(0,1,0)
 function spray(a,b,gauge,level,light){
   const axis=b.clone().sub(a),len=axis.length(),d=axis.clone().normalize(),side=d.clone().cross(core).normalize(),up=side.clone().cross(d)
   const n=Math.ceil((len*87+9)*detail)
   const color=pick([0x046d5c,0x07825e,0x09806a,0x0b7054,0x136153,0x166755,0x008376,0x208467,0x248073])
   const base=C(color),angle=random()*6.28,illum=irradiance(a),endIllum=irradiance(b)
   const snowy=random()<.128&&level>.55
   const factor=r(.78,1.15)*(1.28-.47*level)*gauge
   for(let i=0;i<n;i++){
     const u=i/n,t=angle+i*2.39996+r(-.43,.43),v=cos(t),f=sin(t),h=u*u
     const p=a.clone().addScaledVector(axis,u).addScaledVector(up,.049*len*(h-u))
     const vector=d.clone().multiplyScalar(.53+.6*h+r(0,.55)).addScaledVector(side,v).addScaledVector(up,f*.84+.14+.26*u).normalize()
     const tip=p.clone().addScaledVector(vector,r(.109,.236)*factor*(1.0-.29*h))
     const w=r(.0046,.011)*min(1.0,factor)*pow(detail,-.4)
     const across=vector.clone().cross(d).normalize().multiplyScalar(w)
     const o=light*r(.32,1.12)*(.36+.55*u)*(.74+.41*f)*(.5+.67*level)
     const col=base.clone().multiplyScalar(o)
     if(snowy&&f>.0)col.lerp(C(0xb2f0f8).multiplyScalar(o),.17+.44*u)
     const sun=illum.clone().lerp(endIllum,u)
     col.r+=sun.r*.74;col.g+=sun.g*.96;col.b+=sun.b*.7
     const phase=random(),bright=r(1.3,2.4)
     pine.put(p.x+across.x,p.y+across.y,p.z+across.z,phase,col.r*.22,col.g*.22,col.b*.22,0,tip.x,tip.y,tip.z,
        p.x-across.x,p.y-across.y,p.z-across.z,phase,col.r*.44,col.g*.44,col.b*.44,0,tip.x,tip.y,tip.z,
        tip.x,tip.y,tip.z,phase,col.r*bright,col.g*bright,col.b*bright,1,tip.x,tip.y,tip.z)
     if(phase>.76 && i%7===0)point(tip,.011+.022*u,f<0?0x77fff0:0xffdf9a,.5+u*.96,13,phase)
     if(random()<.018*level/detail)point(tip,r(.005,.027),pick([0xc8fff3,0xffebba,0x9df5f2,0xa3ffa6]),r(.25,2.6),3,phase)
   }
 }
 const tiers=18
 for(let tier=0;tier<tiers;tier++){
   const h=tier/(tiers-1),baseY=1.21+7.59*(1-pow(1-h,1.14)),n=Math.round(6+15*pow(1-h,.79))
   const angle=tier*2.4
   for(let i=0;i<n;i++){
     const a=angle+(i+r(-.31,.31))*tau/n,y=baseY+r(-.117,.117)*(1-.5*h)
     const L=(profile(baseY)-.135)*r(.84,1.088),sag=r(.14,.295)*L,curve=r(-.117,.117)
     const bow=t=>from(a+curve*t,L*t,y+sag*(1-t)*(1-t)-.085*L*sin(t*PI)+pow(t,5)*(.08+.27*h))
     const wood=[0,.22,.46,.69,.91].map(bow)
     pipe(wood,.013+L*.006,0x3e3525,.12,5,7)
     const sets=Math.ceil(3+2.65*L)
     const light=r(.41,.87)*(.95+.22*cos(2.72*tier))
     for(let j=0;j<sets;j++){
       const t=.12+.855*j/sets,P=bow(t),Q=bow(t+.095)
       const wing=.07+min(.8,L*.32)*(1-.64*t)
       if(t>.32||j%2===0)spray(P,Q,.98,t,light)
       for(let k=-1;k<=1;k+=2){
         const A=a+k*r(.56,1.09)+curve*t,origin=P.clone().lerp(Q,random()*.65)
         const end=origin.clone().addScaledVector(dir(A,r(.01,.52)),wing*r(.73,1.28))
         const level=min(1,t+.12)
         spray(origin,end,.94,level,light)
         if(wing>.235){
           const tip=end.clone().lerp(origin,.47).addScaledVector(dir(A+k*r(.54,1.18),r(.05,.75)),.49*wing)
           spray(origin.clone().lerp(end,.39),tip,.87,level,light)
         }
       }
     }
     const last=bow(1.02)
     spray(bow(.9),last,.89,1,light*1.32)
     if(i%2===0){point(last,.036,0xffdb76,4.5);if(i%4===0)flare(last,.235,0xffcf79,1.65,1)}
     // Lower tiers have both more branches and longer sprays of needles.
     if((i+1)%4===0||i+1===n){
       const fraction=(tier+(i+1)/n)/tiers
       yield .20+.68*(1-pow(1-fraction,2.5))
     }
   }
 }
 spray(V(0,8.35,0),V(0,9.14,0),.9,.99,1)
 const seedAfterTree=seed
 for(const [b,q,s] of fasteners){
   const a=Math.atan2(q.x,q.z)
   spray(b,q,s,.91,1.12)
   const size=s>.95?6:2
   for(let i=0;i<size;i++){
     const t=(i+1)/(size+1)
     const mid=b.clone().lerp(q,.23+.67*t)
     const arm=dir(a+(i%2?1:-1)*r(.68,1.1),r(.08,.5))
     spray(mid,mid.clone().addScaledVector(arm,(.32-.15*t)*s),s*.89,.86,1.)
   }
 }
 seed=seedAfterTree
 yield .90
 // Gold star with a four-bird, twelve-ray solar filigree. The crown faces the viewer.
 function top(x,y,z=0){return V(x,Z+y,z)}
 function polar(a,r,z=0){return top(r*sin(a),r*cos(a),z)}
 const gold=0xffb54a
 for(let [R,w] of [[.623,.009],[.603,.004],[.442,.007]]){
   mesh(new T.TorusGeometry(R,w,6,112).translate(0,Z,0),gold,.78,.19,6)
 }
 function foil(pts,ty,c){
   const shape=new T.Shape(pts.map(p=>new T.Vector2(p.x,p.y)))
   mesh(new T.ExtrudeGeometry(shape,{depth:.01,bevelSegments:1,bevelSize:.004,bevelThickness:.004}),c,.72,.24,ty)
 }
 for(let i=0;i<4;i++){
   const a=i*PI/2
   const bird=[[.04,.467],[.26,.488],[.49,.513],[.68,.55],[.82,.585],[.92,.594],[.98,.584],[1.01,.566],[1.29,.50],[1.07,.526],[.937,.547],[.895,.536],[.905,.518],[1.03,.50],[1.34,.462],[1.1,.46],[.903,.472],[.726,.503],[.541,.496],[.34,.481]].map(([x,y])=>polar(a+x,y))
   foil(bird,6,0xffce63)
 }
 for(let i=0;i<12;i++){
   const a=i*PI/6
   foil([[0,.22],[.16,.3],[.47,.424],[.36,.326],[.31,.24]].map(([x,y])=>polar(a+x,y)),6,0xffb33c)
 }
 for(let i=0;i<10;i++){
   const a=i*PI/5,b=a+PI/5,rt=i%2?.194:.451,rz=i%2?.1:.036
   let p=polar(a,rt,rz),q=polar(b,.645-rt,.136-rz),v=top(0,0,.259)
   let g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute([...q.toArray(),...p.toArray(),...v.toArray()],3));g.computeVertexNormals()
   mesh(g,i%2?0xffac35:0xffefae,.65,.17,7)
   rod(p,q,.009,0xffee97,.66,7)
   if(!(i%2))point(p,.177,0xffd886,2,4,i*.14)
 }
 point(top(0,0,.31),.241,0xffda7b,4.1,4,.53)
 point(top(0,0,.32),2.38,0xffe8ac,3.3,5,.13)
 point(top(0,0,-.14),2.8,0xffab33,.105,6,.53)
 yield .92
 // Silk-like river of light. Individual luminous grains run on intertwined helices.
 for(let i=0;i<Math.floor(39000*detail);i++){
   const u=random(),v=random(),a=r(0,tau),scatter=v<.17?r(.76,2.09):v<.42?r(.16,.85):r(.008,.25)
   const color=pick([0xffdc8d,0xffdeb3,0xffcf66,0xffeed2,0xffadc0,0xfff2d2,0xabf8fc])
   const rad=r(.006,.024)*(v<.09?1.57:1)
   point(V(u,cos(a)*scatter,sin(a)*scatter),rad,color,r(.7,2.65)/detail,7,random(),v,0,dust)
 }
 for(let i=0;i<450;i++){
   point(V(random(),0,0),r(.102,.36),0xffefaa,r(.47,2.6),8,random(),0,0,dust)
 }
 // Three fine glints trace the moving Jin River between individual grains.
 for(let i=0;i<3200;i++)for(let j=0;j<3;j++){
   const t=i/3200
   point(V(t,.19*j-.19,.19*j-.19),.018+.006*(j%2),[0xffc467,0xffeeae,0xffbc9e][j],j===1?.64:.32,14,.134+.333*j,j,0,dust)
   if(j===1&&i%4===0)point(V(t,0,0),.175,0xffc675,.052,15,.34,j,0,dust)
 }
 yield .96
 // Winter dust, bokeh, and pools of reflected light.
 for(let i=0;i<6600*detail;i++){
   const a=r(0,tau),dist=.2+pow(random(),1.24)*13
   const p=from(a,dist,r(.013,.116))
   point(p,r(.008,.035),pick([0xd1fbff,0x89e3ff,0xffdab1,0xe5aaec]),r(.091,1.13),9,random(),0,0,dust)
 }
 for(let i=0;i<1980*detail;i++){
   const p=V(r(-18,18),r(0,1),r(-15,12.9))
   const near=p.z>7
   point(p,r(.014,.049)*(near?1.12:1),pick([0xffe5df,0xd9f8ff,0xc9e8ff,0xb8d6ff]),r(.18,1.3)*(near?.39:1),10,random(),random(),0,dust)
 }
 for(let i=0;i<210;i++){
   const p=V(r(-14,14),r(-.6,4.7),r(-20,-6))
   point(p,r(.063,.426),pick([0x79cfff,0xfca5bc,0xe899ff,0xffb770,0x77c8ff]),r(.012,.051),11,random(),0,0,dust)
 }
 for(let i=0;i<2430*detail;i++){
   const a=r(0,tau),m=r(-1,1),z=sqrt(1-m*m),d=from(a,z,m)
   point(d,r(.008,.033),pick([0xffe8ad,0xffc066,0xff94af,0xffdaad]),r(.7,3.85),12,random(),random(),0,dust)
 }
 for(let i=0;i<460;i++){
   const t=r(0,tau),rr=r(.25,3.16),p=from(t,rr,r(.014,.089))
   point(p,r(.008,.047),pick([0x89ffde,0xffcc82,0xffcca4,0xff8751]),r(.15,1.22),9,random(),0,0,dust)
 }
 for(let j=0;j<3;j++){
   point(V(j,0,0),.647,0xffebc8,3.3,16,.29*j,.0,0,dust)
   point(V(j,0,0),.191,0xffbc52,5.,17,.29*j,.0,0,dust)
 }
 yield .98
 // Four solar birds unfold in the air, drawn in points of gold.
 for(let i=0;i<4;i++){
   // Radius contours, measured relative to each arc.
   const profile=[[0,-.15,-.15],[.065,-.12,-.094],[.142,-.049,.004],[.193,.024,.108],[.221,.035,.139],[.262,.025,.13],[.315,-.027,.091],[.42,-.082,.043],[.56,-.105,.007],[.72,-.144,-.074],[.91,-.21,-.21]]
   for(let m=0;m<1680*detail;m++){
     const x=random()*.909,y=random(),q=profile.findIndex(a=>a[0]>x)
     const [u0,a0,b0]=profile[q-1],[u1,a1,b1]=profile[q],u=(x-u0)/(u1-u0)
     const h=mix(mix(a0,a1,u),mix(b0,b1,u),y)
     point(V(x,h,i),r(.009,.023),pick([0xffd26e,0xffcf78,0xffeed5]),1.04,18,random(),1,y,dust)
   }
   for(let j=0;j<2;j++)for(let m=0;m<820*detail;m++){
     const t=random(),x=.374+.675*t
     const y=j===0?.009+.26*t-.125*t*t: -.012+.42*t-.236*t*t
     point(V(x,y+sin(PI*t)*(.014+random()*.058),i),r(.01,.022),0xffd887,.79,18,random(),1,t,dust)
   }
 }
 for(let i=0;i<12;i++)for(let j=0;j<183*detail;j++){
   const t=random()
   point(V(.43*t,-.84+.458*t,i/3),r(.005,.017),0xffdf81,.76,18,random(),0,t,dust)
 }
 if(mobile){
   // Floating foreground snow and distant, low reflections in the wide shot.
   // Append last so the existing seeded arrangement is unchanged.
   for(let i=0;i<255;i++){
     const p=V(r(-7,7),random(),r(12.5,18.4))
     point(p,r(.011,.041),pick([0xe6f8ff,0xb4ceff,0xffe4b8]),r(.12,.61),10,random(),random(),1,dust)
   }
   for(let i=0;i<580;i++){
     const z=r(.1,18.6)
     point(V(r(-7.8,7.8),r(.05,.15),z),r(.012,.053),pick([0x74bfff,0xffd194,0xb8ddff]),r(.045,.53),9,random(),0,1,dust)
   }
 }
 layer(S.leaf,S.leafFrag,[4,4,3],pine.data)
 layer(S.obj,S.objFrag,[3,3,3,3],solid.data,indices)
 layer(S.spark,S.sparkFrag,[4,4,4],lights.data,[],1,1,2)
 layer(S.spark,S.sparkFrag,[4,4,4],dust.data,[],1,1,2)
 for(let i=0;i<6;i++)layer(S.quad,S.blur(i),[],[],[],0,0,0,i+1)
 layer(S.quad,S.finish,[],[],[],0,0,0,7)
 return passes
}
