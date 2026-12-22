import {camera,approach,viewSize,phoneView} from './camera.mjs'
import {frame} from './scene.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {makeMusic} from './music.mjs'
let allowed=false,plays=0,taps=[],renders=[],notes=0
// Check the actual perspective projection including the mobile camera's Z travel.
const screenY=(matrix,y)=>(1-(matrix[5]*y+matrix[13])/(matrix[7]*y+matrix[15]))/2
function treeSize(t,width,height,options){
 const m=frame(t,width,height,options)
 return screenY(m,0)-screenY(m,10.14)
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
const G=globalThis
Object.assign(G,{camera,approach,viewSize,phoneView})
G.document={body:{classList:{toggle(k,val){this[k]=val},add(){},remove(){}}},hidden:false,addEventListener(k,f){this[k]=f},getElementById(id){return buttons[id]}}
G.window=G
G.innerWidth=390;G.innerHeight=844;G.matchMedia=()=>({matches:false});G.addEventListener=()=>{}
let update
G.requestAnimationFrame=f=>update=f
G.setTimeout=fn=>{if(fn.name==='start') fn()}
Object.defineProperty(navigator,'maxTouchPoints',{value:5})
G.AudioContext=class {
 currentTime=0;state='running';destination={}
 createGain(){return {gain:{setValueAtTime(){},setTargetAtTime(){},exponentialRampToValueAtTime(){},linearRampToValueAtTime(){}},connect(){}}}
 createOscillator(){return {frequency:{},connect(){},start(){notes++},stop(){}}}
}
function el(){return {classList:{toggle(){},add(){},remove(){}},style:{},addEventListener(k,f){this['on'+k]=f},setAttribute(k,v){this[k]=String(v)},getAttribute(k){return this[k]},setPointerCapture(){}}}
let buttons=Object.fromEntries('stage guide song sound play auto full wish fx unlock save loading'.split(' ').map(k=>[k,el()]))
const {stage,sound,song,play,auto,wish}=buttons
Object.assign(song,{paused:true,currentTime:0,readyState:4,play(){plays++;if(!allowed)return Promise.reject({name:'NotAllowedError'});this.paused=false;this.onplaying();return Promise.resolve()},pause(){this.paused=true;this.onpause()}})
G.display=()=>({render(t,c){renders.push({...c})},reduce(){}})
G.makeTouchFX=()=>({burst(...args){taps.push(args)},clear(){}})
G.makeMusic=makeMusic
const s=fs.readFileSync('app.mjs','utf8').replace(/^import .*$/gm,'')
await import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'))
const send=(kind,x,y,id=1)=>stage['onpointer'+kind]({pointerId:id,type:'pointer'+kind,clientX:x,clientY:y,pointerType:'touch',button:0})
let now=performance.now();function frames(n){for(let i=0;i<n;i++)update(now+=16.67)}
function tap(x,y){send('down',x,y);send('up',x,y)}
update();await Promise.resolve()
assert.equal(plays,1);assert(document.body.classList['needs-audio'])
frames(20)
allowed=true
tap(135,123)
await Promise.resolve()
assert(!document.body.classList['needs-audio']);assert(!song.paused);assert.equal(plays,2);assert(song.currentTime>.25)
assert.equal(notes,3)
tap(44,334);tap(252,691)
assert.deepEqual(taps.map(t=>t[2]),[0,1,2])
const startView=camera(song.currentTime,renders.at(-1))
const initial=treeSize(song.currentTime,390,844,renders.at(-1))
send('down',50,160);send('down',150,160,2);send('move',250,160,2);send('up',250,160,2);send('up',50,160);frames(45)
assert.equal(taps.length,3);assert.equal(auto['aria-pressed'],'false');const pinched=treeSize(song.currentTime,390,844,renders.at(-1))
const endView=camera(song.currentTime,renders.at(-1))
assert(Math.abs(startView.scale/endView.scale-2)<.005,'pinch starts at the current framing')
// The off-centre pinch translates the camera upward, changing projected height slightly.
assert(Math.abs(pinched/initial-2)<.06,'off-centre pinch framing')
send('down',100,200);send('move',164,201);send('up',164,201);frames(20)
assert.equal(taps.length,3);assert(renders.at(-1).turn>.7)
send('down',100,300);send('cancel',100,300);assert.equal(taps.length,3)
sound.onclick();assert(song.paused);let c=notes
tap(128,146);wish.onclick();assert.equal(notes,c);assert(song.paused);assert.equal(taps.length,5)
sound.onclick();await Promise.resolve();assert(!song.paused)
play.onclick();assert(song.paused);play.onclick();await Promise.resolve();assert(!song.paused)
document.hidden=true;document.visibilitychange();assert(song.paused)
document.hidden=false;document.visibilitychange();await Promise.resolve();assert(!song.paused)
let audible=makeMusic(song,sound,()=>12,()=>true,()=>{});song.paused=true;audible.sync();await Promise.resolve();assert.equal(audible.time(),12)
console.log('PASS • opening, 24s loop, pinch continuity, allowed autoplay, blocked autoplay, tap recovery, 3 FX, pitch, pinch, drag, cancel, mute, wish, resume and screen visibility')
