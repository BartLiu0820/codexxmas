import {viewSize} from './camera.mjs'
import {shortFrame,length} from './short.mjs'
import fs from 'node:fs'
import {makeWorld,frame} from './scene.mjs'
const [width=648,height=1152,MSAA=4,detail=1]=process.argv.slice(2,6).map(Number)
const times=process.argv.slice(6).map(Number)
const fps=Number(process.env.FPS)
const film=process.env.SHORT==='1'
const mobile=!film && process.env.MOBILE==='1'
const controls=mobile?{mobile,...viewSize(width/(+process.env.DPR||1),height/(+process.env.DPR||1))}:{}
if(fps)for(let i=0;i<(film?length:24)*fps;i++)times.push(i/fps)
if(!times.length)times.push(0)
const fd=fs.openSync('job.bin','w')
const put=x=>fs.writeSync(fd,x)
const nums=(...a)=>put(new Uint32Array(a))
const blob=x=>{nums(x.byteLength);put(x)}
console.time('geometry')
const ps=makeWorld(detail,mobile)
console.timeEnd('geometry')
nums(width,height,MSAA,times.length,ps.length)
for(let {target,blend,depth,mode,vs,fs,attrs,data,idx} of ps){
 nums(target,blend,depth,mode)
 for(const shader of [vs,fs])blob(Buffer.from('#version 410 core\n'+(film?'#define FINALE\n':'')+shader))
 nums(attrs.length,...attrs);blob(data);blob(idx)
 if(data.length)console.log('vertices:',data.length/attrs.reduce((a,b)=>a+b),'elements:',idx.length)
}
for(let t of times)put(film?shortFrame(frame,t,width,height):frame(t,width,height,controls))
fs.closeSync(fd)
