import {camera,cardView,viewSize,phoneView,limitLift,liteZoom} from './camera.mjs'
import {frame} from './scene.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {makeMusic} from './music.mjs'
let allowed=false,plays=0,taps=[],renders=[],notes=0,audioTime=0
// Check the actual perspective projection including the mobile camera's Z travel.
const screenY=(matrix,y)=>(1-(matrix[5]*y+matrix[13])/(matrix[7]*y+matrix[15]))/2
function treeSize(t,width,height,options){
 const m=frame(t,width,height,options)
 return screenY(m,0)-screenY(m,10.14)
}
// Intersect the central line of sight with the trunk (z=0) using the
// rendered projection, independently of the camera controls.
const pivot=m=>-m[13]/m[5]
const radius=m=>Math.hypot(m[61]-pivot(m),m[62])
const elevation=m=>Math.atan2(m[61]-pivot(m),m[62])
function checkOrbit(reference,adjusted){
 assert(Math.abs(pivot(reference)-pivot(adjusted))<.00001,'tilt keeps the trunk pivot')
 assert(Math.abs(radius(reference)-radius(adjusted))<.00001,'tilt preserves the viewing distance')
 assert(adjusted[61]>=1.0999,'tilt stays above the snow')
 assert(elevation(adjusted)>=-Math.PI/18-.00001&&elevation(adjusted)<=Math.PI/6+.00001)
}
for(const [w,h] of [[320,568],[390,844],[430,932],[844,390]]){
 const options={...viewSize(w,h),mobile:phoneView(w,h,true)}
 const opening=treeSize(0,w,h,options)
 assert(opening>.35&&opening<.54)
 assert(treeSize(4,w,h,options)>opening*1.38)
 let prev=opening
 for(let i=1;i<=474;i++){
   const height=treeSize(i/60,w,h,options)
   assert(height>prev-.0002,'unexpected reversal in opening')
   prev=height
 }
 const start=frame(0,w,h,options),end=frame(24,w,h,options)
 assert(start.slice(0,48).every((v,i)=>Math.abs(end[i]-v)<1e-5))
 assert.equal(start[62],end[62])
}
assert.equal(camera(0,{mobile:false}).distance,1)
assert.equal(camera(0,{mobile:true,auto:0}).distance,1)
for(const [w,h] of [[320,568],[390,844],[430,932],[768,1024],[844,390],[1440,900]]){
 const card=cardView(w,h)
 const size=viewSize(w,h),span=Math.max(size.minSpan,8.14*h/w)
 for(let t=0;t<24;t+=.25){
  for(const tilt of [-1,0,1]){
   const m=frame(t,w,h,{...size,card,cover:1,auto:0,tilt})
   const center=(1+m[12]/m[15])/2
   assert(Math.abs(center-(w/h>1.1?.71:.5))<.001)
   assert(screenY(m,10.14)>(w/h>1.1?.06:.18),'top of tree clears the title')
   assert(screenY(m,0)<(w/h>1.1?.92:.75),'trunk clears the wishes')
  }
  for(const zoom of [.64,1,1.5,2,3,4.9]){
   const opts={...size,auto:0,zoom,mobile:w<900}
   const low=frame(t,w,h,{...opts,lift:limitLift(-100,zoom,span,size.offset)})
   const high=frame(t,w,h,{...opts,lift:limitLift(100,zoom,span,size.offset)})
   checkOrbit(low,frame(t,w,h,{...opts,lift:limitLift(-100,zoom,span,size.offset),tilt:-4}))
   checkOrbit(high,frame(t,w,h,{...opts,lift:limitLift(100,zoom,span,size.offset),tilt:4}))
   if(zoom===1){
    const ref=frame(t,w,h,opts)
    for(const tilt of [-4,4]){
     const edge=frame(t,w,h,{...opts,tilt})
     checkOrbit(ref,edge)
     assert(screenY(edge,10.14)>.04&&screenY(edge,0)<.96,'full tree at either tilt limit')
    }
   }
   assert(low[61]>1.5,'camera stays above ground')
   assert(screenY(low,0)>.5+Math.min(.37,3.9*zoom/span),'ground remains at the bottom')
   assert(screenY(high,10.14)<.5-Math.min(.37,3.9*zoom/span),'sky does not fill the frame')
  }
 }
}
const G=globalThis
Object.assign(G,{camera,cardView,viewSize,phoneView,limitLift,liteZoom})
G.document={body:{classList:{toggle(k,val){this[k]=val},add(k){this[k]=true},remove(k){this[k]=false}}},hidden:false,addEventListener(k,f){this[k]=f},getElementById(id){return buttons[id]}}
G.window=G
const events={}
G.innerWidth=390;G.innerHeight=844;G.matchMedia=()=>({matches:false});G.addEventListener=(key,fn)=>{events[key]=fn}
let update,now=performance.now()
G.requestAnimationFrame=f=>update=f
// Advance the idle controls and blessing timers on the same clock as the scene.
const timers=new Map()
G.setTimeout=(fn,delay)=>{
 if(!delay)return fn()
 const id=Symbol()
 timers.set(id,{fn,at:now+delay})
 return id
}
G.clearTimeout=id=>timers.delete(id)
Object.defineProperty(navigator,'maxTouchPoints',{value:5})
G.AudioContext=class {
 get currentTime(){return audioTime}
 state='running';destination={}
 createGain(){return {gain:{setValueAtTime(){},setTargetAtTime(){},exponentialRampToValueAtTime(){},linearRampToValueAtTime(){}},connect(){}}}
 createOscillator(){return {frequency:{},connect(){},start(){notes++},stop(){}}}
}
function el(){return {classList:{toggle(){},add(){},remove(){}},style:{},addEventListener(k,f){this['on'+k]=f},setAttribute(k,v){this[k]=String(v)},getAttribute(k){return this[k]},setPointerCapture(){},focus(){},showModal(){this.open=true},close(){this.open=false}}}
let buttons=Object.fromEntries('stage guide song sound play auto autoLabel full wish fx home open close letter makeWish save loading retry loadMeter loadingText'.split(' ').map(k=>[k,el()]))
const {stage,sound,song,play,auto,wish,letter}=buttons
Object.assign(song,{paused:true,currentTime:0,readyState:4,play(){plays++;if(!allowed)return Promise.reject({name:'NotAllowedError'});this.paused=false;this.onplaying();return Promise.resolve()},pause(){this.paused=true;this.onpause()}})
const startup=[]
G.cardProgress=value=>{
 assert(!document.body.classList.ready)
 if(value===100)assert(renders.length>0,'complete only after drawing the first frame')
 startup.push(value)
}
G.display=async(canvas,progress)=>{
 for(const value of [38,52,74,90])await progress(value)
 return {render(t,c){renders.push({...c,t})},reduce(){}}
}
G.makeTouchFX=()=>({burst(...args){taps.push(args)},clear(){}})
G.makeMusic=makeMusic
const s=fs.readFileSync('app.mjs','utf8').replace(/^import .*$/gm,'')
await import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'))
const send=(kind,x,y,id=1)=>stage['onpointer'+kind]({pointerId:id,type:'pointer'+kind,clientX:x,clientY:y,pointerType:'touch',button:0})
function frames(n){
 for(let i=0;i<n;i++){
  now+=16.67
  for(const [id,{fn,at}] of timers)if(at<=now){timers.delete(id);fn()}
  update(now)
 }
}
function tap(x,y){send('down',x,y);send('up',x,y)}
for(let i=0;i<12&&!document.body.classList.ready;i++){
 update(now+=16.67)
 await new Promise(resolve=>setImmediate(resolve))
}
assert.deepEqual(startup,[35,38,52,74,90,92,96,100])
assert(document.body.classList.ready)
assert.equal(plays,0);assert(document.body.classList['needs-audio'])
frames(20)
assert.equal(renders.at(-1).cover,1)
buttons.open.onclick();await Promise.resolve()
assert(letter.open);assert.equal(plays,1);assert(song.paused)
buttons.close.onclick();assert(!letter.open)
assert.equal(notes,6)
audioTime=1
allowed=true
tap(135,123)
await Promise.resolve()
assert(!document.body.classList['needs-audio']);assert(!song.paused);assert.equal(plays,2);assert(song.currentTime>.25)
assert.equal(notes,9)
tap(44,334);tap(252,691)
assert.deepEqual(taps.map(t=>t[2]),[0,1,2])
// Hold a wide view for the greeting, then start the tour with no extra click.
buttons.open.onclick();buttons.makeWish.onclick();frames(180)
assert.equal(auto['aria-pressed'],'true');assert.equal(buttons.autoLabel.textContent,'停止运镜')
assert.equal(renders.at(-1).auto,0)
frames(270);assert(renders.at(-1).auto>.99)
assert.match(buttons.guide.textContent,/停止运镜/)
const pose=()=>{const c=renders.at(-1);return frame(c.t,390,844,c).slice(0,48)}
function checkTour(){
 assert.equal(auto['aria-pressed'],'true')
 assert.equal(buttons.autoLabel.textContent,'停止运镜')
 assert(renders.at(-1).viewTime==null)
 assert(renders.at(-1).auto>.99)
}
song.currentTime=6;frames(10)
const beforeTap=pose(),beforeFX=taps.length
tap(190,415)
send('down',190,415);send('move',194,419)
song.currentTime=7;frames(10);checkTour()
assert.notDeepEqual(pose(),beforeTap,'touching the tree must not freeze the camera')
send('up',194,419)
assert.equal(taps.length,beforeFX+2,'taps still trigger stars during the tour')
const afterTap=pose()
song.currentTime=8;frames(10);checkTour()
assert.notDeepEqual(pose(),afterTap,'tour advances after a tap')
// Even an extreme drag and zoom at the closest part of the tour must stay
// above ground. Stopping now should hold the combined view without a jump.
for(let i=0;i<12;i++)stage.onwheel({deltaY:-130,deltaMode:0,clientY:422,preventDefault(){}})
frames(45);drag(0,-2500);checkTour()
const adjusted=renders.at(-1)
const moving=camera(adjusted.t,adjusted)
assert(camera(adjusted.t,{auto:0}).base/moving.scale<=4.90001)
assert(frame(adjusted.t,390,844,adjusted)[61]>0)
const closeUp=pose()
const matchesCloseUp=()=>{
 const current=pose()
 return closeUp.every((v,i)=>Math.abs(v-current[i])<.0001)
}
auto.onclick();frames(1)
assert.equal(auto['aria-pressed'],'false')
assert(matchesCloseUp(),'stop holds the current close-up')
song.currentTime=19;frames(120)
assert(matchesCloseUp(),'stopped camera stays fixed while music advances')
auto.onclick();frames(90);assert(renders.at(-1).auto>.99)
buttons.home.onclick();frames(120);assert(renders.at(-1).auto<.001)
const beforePinch=taps.length
assert.equal(beforePinch,beforeFX+2)
const startView=camera(song.currentTime,renders.at(-1))
const initial=treeSize(song.currentTime,390,844,renders.at(-1))
send('down',50,160);send('down',150,160,2);send('move',250,160,2);send('up',250,160,2);send('up',50,160);frames(60)
assert.equal(taps.length,beforePinch);checkTour()
const pinched=treeSize(song.currentTime,390,844,renders.at(-1))
const endView=camera(song.currentTime,renders.at(-1))
const scaleRatio=cardView(390,844).span/Math.max(viewSize(390,844).minSpan,8.14*844/390)
assert(Math.abs(startView.scale*scaleRatio/endView.scale-2)<.005,'pinch starts at the cover framing')
// The off-centre pinch translates the camera upward, changing projected height slightly.
assert(Math.abs(pinched/initial-2)<.06,'off-centre pinch framing')
send('down',100,200);send('move',164,201);send('up',164,201);frames(20)
assert.equal(taps.length,beforePinch);assert(renders.at(-1).turn>.7)
send('down',100,300);send('cancel',100,300);assert.equal(taps.length,beforePinch)
checkTour()
auto.onclick();frames(1)
assert.equal(auto['aria-pressed'],'false')
sound.onclick();assert(song.paused);let c=notes
tap(128,146);wish.onclick();assert.equal(notes,c);assert(song.paused);assert.equal(taps.length,beforePinch+2)
sound.onclick();await Promise.resolve();assert(!song.paused)
play.onclick();assert(song.paused);play.onclick();await Promise.resolve();assert(!song.paused)
document.hidden=true;document.visibilitychange();assert(song.paused)
document.hidden=false;document.visibilitychange();await Promise.resolve();assert(!song.paused)
buttons.home.onclick();frames(90);assert.equal(renders.at(-1).cover,1)
assert(Math.abs(renders.at(-1).zoom-1)<.001)
sound.onclick();buttons.open.onclick();assert(letter.open);assert(song.paused)
buttons.makeWish.onclick();frames(90);assert(!letter.open);assert(song.paused)
assert.equal(renders.at(-1).cover,0);assert(renders.at(-1).magic>0)
assert.match(buttons.guide.textContent,/小林/)
// Stay in the full scene after the 5.5-second greeting and during later loops.
frames(270)
const afterWish=renders.at(-1),tapCount=taps.length
assert.equal(afterWish.magic,0);assert.equal(afterWish.cover,0)
assert.match(buttons.guide.textContent,/旋转.*双指缩放/)
assert.equal(document.body.classList.cover,false);assert(!letter.open)
assert.equal(auto['aria-pressed'],'false')
function drag(dx,dy){
 send('down',120,320);send('move',120+dx,320+dy);send('up',120+dx,320+dy);frames(25)
}
drag(78,0);assert(renders.at(-1).turn>afterWish.turn+.65,'horizontal rotation')
const projection=()=>{const c=renders.at(-1);return frame(c.t,innerWidth,innerHeight,c)}
const level=projection()
drag(0,70)
assert(elevation(projection())>elevation(level)+.1,'dragging down looks from above')
checkOrbit(level,projection())
send('down',100,422);send('down',200,422,2);send('move',250,422,2)
send('up',250,422,2);send('up',100,422);frames(45)
assert(Math.abs(renders.at(-1).zoom-1.5)<.005,'pinch after wish')
let prevented=false
stage.onwheel({deltaY:100,deltaMode:0,clientY:422,preventDefault(){prevented=true}})
frames(45);assert(prevented);assert(Math.abs(renders.at(-1).zoom-1.27)<.01,'wheel zoom')
auto.onclick();frames(90)
assert.equal(auto['aria-pressed'],'true');assert(renders.at(-1).auto>.99)
drag(-78,0);checkTour()
stage.onwheel({deltaY:-100,deltaMode:0,clientY:422,preventDefault(){}})
frames(40);checkTour()
assert(renders.at(-1).zoom>1.1,'wheel still adjusts the moving camera')
frames(220);checkTour()
assert(Math.abs(renders.at(-1).zoom-1)<.005,'tour returns to its original framing')
assert.equal(taps.length,tapCount,'drag and zoom must not trigger taps')
const key=key=>events.keydown({key,target:stage})
for(const k of ['ArrowDown','ArrowRight','+','-','0']){key(k);frames(2);checkTour()}
auto.onclick();frames(1)
assert.equal(auto['aria-pressed'],'false');assert.equal(renders.at(-1).auto,0)
key('0');frames(120)
const reset=projection()
drag(0,-2000)
const below=projection()
checkOrbit(reset,below)
assert(elevation(below)<-.1,'dragging up looks from below')
drag(0,48);assert(elevation(projection())>elevation(below)+.04,'reversing responds immediately')
for(let i=0;i<40;i++)key('ArrowDown')
frames(90);checkOrbit(reset,projection())
assert(elevation(projection())>.5,'keyboard also changes the viewing angle')
for(let i=0;i<12;i++)stage.onwheel({deltaY:-130,deltaMode:0,clientY:710,preventDefault(){}})
frames(100)
const detail=projection()
assert(pivot(detail)<2,'off-centre zoom still reaches the lower ornaments')
drag(0,-2500);checkOrbit(detail,projection())
G.innerWidth=844;G.innerHeight=390;events.resize();frames(1)
for(let i=0;i<12;i++)stage.onwheel({deltaY:130,deltaMode:0,clientY:388,preventDefault(){}})
frames(90)
for(const c of renders.slice(-91)){
 assert(c.lift>=limitLift(-100,c.zoom,c.minSpan,c.offset),'zoom out clamps each frame')
}
auto.onclick();wish.onclick();frames(90);drag(0,-1600)
frames(24*60)
assert.equal(renders.at(-1).cover,0);assert.equal(document.body.classList.cover,false)
assert(!letter.open);checkTour()
auto.onclick();wish.onclick();frames(90);drag(0,-1600);frames(24*60)
assert.equal(auto['aria-pressed'],'false','explicit stop persists across wishes and loops')
let audible=makeMusic(song,sound,()=>12,()=>true,()=>{});song.paused=true;audible.sync();await Promise.resolve()
assert(song.paused);audible.sync(true);await Promise.resolve();assert.equal(audible.time(),12)
console.log('PASS • tree-centred orbit, ground clearance, uninterrupted tour, button-only stop, pose continuity, zoom-aware drag bounds, resize, cover, letter, wish, 24s loop, pinch, wheel, keyboard, audio and touch FX')
