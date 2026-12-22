import {phoneView} from './camera.mjs'
import {worldSteps,frame} from './scene.mjs'
export async function display(canvas,progress=()=>{}){
 const g=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance',depth:false})
 if(!g)throw Error('WebGL 2')
 const phone=phoneView(innerWidth,innerHeight,matchMedia('(any-pointer:coarse)').matches||navigator.maxTouchPoints>0)
 const half=g.getExtension('EXT_color_buffer_float')||g.getExtension('EXT_color_buffer_half_float')
 const format=half?g.RGBA16F:g.RGBA8
 const samples=g.getInternalformatParameter(g.RENDERBUFFER,format,g.SAMPLES)
 const msaa=(phone&&samples.find(x=>x===2))||samples.find(x=>x<=4)||0
 await progress(38)
 const pre='#version 300 es\nprecision highp float;\nprecision highp int;\n'
 const shader=(type,source)=>{
   const s=g.createShader(type);g.shaderSource(s,pre+source);g.compileShader(s)
   if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s))
   return s
 }
 const compile=({target,blend,depth,mode,vs,fs,attrs,data,idx})=>{
   const prog=g.createProgram()
   for(const s of [shader(g.VERTEX_SHADER,vs),shader(g.FRAGMENT_SHADER,fs)]){
     g.attachShader(prog,s);g.deleteShader(s)
   }
   g.linkProgram(prog)
   if(!g.getProgramParameter(prog,g.LINK_STATUS))throw Error(g.getProgramInfoLog(prog))
   g.useProgram(prog)
   const matrices=['uVP','uView','uModel','uParams'].map(name=>g.getUniformLocation(prog,name))
   for(let i=0;i<7;i++)g.uniform1i(g.getUniformLocation(prog,'tex'+i),i)
   const vao=g.createVertexArray();g.bindVertexArray(vao)
   const stride=attrs.reduce((n,a)=>n+a,0)
   const bind=(kind,array)=>{const buf=g.createBuffer();g.bindBuffer(kind,buf);g.bufferData(kind,array,g.STATIC_DRAW)}
   if(stride){
     bind(g.ARRAY_BUFFER,data);let offset=0
     attrs.forEach((count,i)=>{g.enableVertexAttribArray(i);g.vertexAttribPointer(i,count,g.FLOAT,false,stride*4,offset*4);offset+=count})
     if(idx.length)bind(g.ELEMENT_ARRAY_BUFFER,idx)
   }
   return {prog,matrices,touch:g.getUniformLocation(prog,'uTouch'),vao,target,blend,depth,mode:[g.TRIANGLES,g.POINTS,g.LINES][mode],n:idx.length||(stride?data.length/stride:3),indexed:idx.length>0}
 }
 const steps=worldSteps(phone?.58:1,phone)
 let step=steps.next()
 while(!step.done){
   await progress(38+Math.round(36*step.value))
   step=steps.next()
 }
 await progress(74)
 const layers=step.value,passes=[]
 for(const layer of layers){
   passes.push(compile(layer))
   await progress(74+Math.round(16*passes.length/layers.length))
 }
 let W=0,H=0,quality=1,resources=[],targets=[],draw
 const resource=(kind)=>{const x=g['create'+kind]();resources.push([kind,x]);return x}
 function resize(){
   const px=Math.min(devicePixelRatio||1,phone?2.25:2,Math.sqrt((phone?1120000:3100000)/(innerWidth*innerHeight)))*quality
   const w=Math.max(32,Math.floor(innerWidth*px)),h=Math.max(32,Math.floor(innerHeight*px))
   if(w===W&&h===H)return
   W=canvas.width=w;H=canvas.height=h
   for(const [kind,x] of resources)g['delete'+kind](x)
   resources=[]; targets=[]
   const newfb=()=>{
    const f=resource('Framebuffer');g.bindFramebuffer(g.FRAMEBUFFER,f);return f
   }
   const rb=(slot,f,samples)=>{
    const b=resource('Renderbuffer')
    g.bindRenderbuffer(g.RENDERBUFFER,b)
    if(samples)g.renderbufferStorageMultisample(g.RENDERBUFFER,samples,f,W,H)
    else g.renderbufferStorage(g.RENDERBUFFER,f,W,H)
    g.framebufferRenderbuffer(g.FRAMEBUFFER,slot,g.RENDERBUFFER,b)
   }
   for(let i=0;i<7;i++){
     const den=1<<Math.ceil(i/2),w=W/den|0,h=H/den|0
     const tex=resource('Texture')
     g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,tex)
     g.texStorage2D(g.TEXTURE_2D,1,format,w,h)
     g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR)
     g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)
     const f=newfb();g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0)
     if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('texture')
     targets.push({f,w,h,tex})
   }
   targets.push({f:null,w:W,h:H})
   draw=msaa?newfb():targets[0].f
   g.bindFramebuffer(g.FRAMEBUFFER,draw)
   if(msaa)rb(g.COLOR_ATTACHMENT0,format,msaa)
   rb(g.DEPTH_ATTACHMENT,g.DEPTH_COMPONENT24,msaa)
   if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('MSAA')
 }
 function render(t,c){
  resize()
  const state=frame(t,W,H,c)
  g.bindFramebuffer(g.FRAMEBUFFER,draw);g.viewport(0,0,W,H);g.depthMask(true);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
  let cur=0
  for(const {prog,matrices,touch,vao,target,blend,depth,mode,n,indexed} of passes){
   if(cur!==target){
    if(cur===0&&msaa){
     g.bindFramebuffer(g.READ_FRAMEBUFFER,draw)
     g.bindFramebuffer(g.DRAW_FRAMEBUFFER,targets[0].f)
     g.blitFramebuffer(0,0,W,H,0,0,W,H,g.COLOR_BUFFER_BIT,g.NEAREST)
    }
    cur=target;const {w,h,f}=targets[target]
    g.bindFramebuffer(g.FRAMEBUFFER,f);g.viewport(0,0,w,h)
   }
   g.useProgram(prog);g.bindVertexArray(vao)
   if(touch){
    const r=c.ripple,t=r?(performance.now()-r.start)/1000:1
    if(t<.86)g.uniform4f(touch,r.u,r.v,t,1+r.k)
    else g.uniform4f(touch,0,0,0,0)
   }
   for(let i=0;i<4;i++)if(matrices[i])g.uniformMatrix4fv(matrices[i],false,state,i*16,16)
   if(depth){g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL)}else g.disable(g.DEPTH_TEST)
   g.depthMask(depth===1)
   if(blend){g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE)}else g.disable(g.BLEND)
   if(indexed)g.drawElements(mode,n,g.UNSIGNED_INT,0)
   else g.drawArrays(mode,0,n)
  }
 }
 return {render,reduce:()=>quality=Math.max(.62,quality*.82)}
}
