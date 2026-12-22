import assert from 'node:assert/strict'
import fs from 'node:fs'
import {makeMusic} from './music.mjs'
let allowed=false,plays=0,taps=[],renders=[],notes=0
const G=globalThis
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
send('down',50,160);send('down',150,160,2);send('move',250,160,2);send('up',250,160,2);send('up',50,160);frames(45)
assert.equal(taps.length,3);assert.equal(auto['aria-pressed'],'false');assert(renders.at(-1).zoom>1.95)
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
console.log('PASS • allowed autoplay, blocked autoplay, tap recovery, 3 FX, pitch, pinch, drag, cancel, mute, wish, resume and screen visibility')
