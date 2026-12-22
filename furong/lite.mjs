import {liteZoom} from './camera.mjs'
// The projection below is used only when 3D graphics aren't available.
// Retain the still rendered from the model, plus live snow, taps and music.
export function snowfall(stage,poster){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 canvas.style.pointerEvents='none'
 stage.before(canvas)
 stage.style.opacity=0
 const flakes=Array.from({length:180},()=>[Math.random(),Math.random(),Math.random()])
 // Feather the edges once so the backdrop continues into the extra sky.
 const tile=document.createElement('canvas')
 const pw0=tile.width=poster.naturalWidth,ph0=tile.height=poster.naturalHeight
 const mask=tile.getContext('2d')
 mask.drawImage(poster,0,0)
 mask.globalCompositeOperation='destination-in'
 for(const [x,y] of [[pw0,0],[0,ph0]]){
   const gradient=mask.createLinearGradient(0,0,x,y)
   gradient.addColorStop(0,'transparent');gradient.addColorStop(.09,'black')
   gradient.addColorStop(.91,'black');gradient.addColorStop(1,'transparent')
   mask.fillStyle=gradient;mask.fillRect(0,0,pw0,ph0)
 }
 const tau=2*Math.PI
 let base,lastCenter
 function render(t,c){
   const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio,2,Math.sqrt(1380000/w/h))
   const width=Math.round(w*d),height=Math.round(h*d)
   const {card,cover}=c
   const center=w*(.5+(card.x-.5)*cover)
   if(!base||canvas.width!==width||canvas.height!==height){
     canvas.width=width;canvas.height=height
     ctx.setTransform(d,0,0,d,0,0)
     base=null
   }
   if(!base||center!==lastCenter){
     lastCenter=center
     base=ctx.createRadialGradient(center,h*.4,0,center,h*.4,h*.8)
     base.addColorStop(0,'#1b2548');base.addColorStop(.5,'#10172b');base.addColorStop(1,'#090d1c')
   }
   ctx.fillStyle=base;ctx.fillRect(0,0,w,h)
   const ph=(Math.min(h,w*2.08)*(1-cover)+h*14.8/card.span*cover)*c.zoom*liteZoom(t,c.auto),pw=ph*9/16
   const left=center-pw/2+c.slide*pw,top=h*(.5+(card.y-.5)*cover)-ph/2+ph*c.lift/15
   ctx.drawImage(tile,left,top,pw,ph)
   for(const [a,b,z] of flakes){
     const u=t/24*tau
     const x=w*a+11*Math.cos(a*8+2*u),y=h*((b+t/24*(z>.5?2:1))%1)
     ctx.fillStyle='rgba(212,236,255,'+(.35+.28*Math.cos(u*4+z*32))+')'
     ctx.beginPath();ctx.arc(x,y,.38+z*z*1.45,0,tau);ctx.fill()
     if(c.magic>0){
       const q=1-c.magic,r=(.035+.22*z)*ph*(1-Math.exp(-6*q))
       ctx.fillStyle='rgba(255,217,140,'+c.magic+')'
       ctx.beginPath();ctx.arc(left+pw/2+r*Math.cos(tau*a),top+ph*(.19+.27*q*q)+r*Math.sin(tau*a),.54+z,0,tau);ctx.fill()
     }
   }
 }
 return {render,canvas,reduce(){}}
}
