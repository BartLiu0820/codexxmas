import {camera,cardView,viewSize,phoneView,limitLift,liteZoom} from './camera.mjs'
import {snowfall} from './lite.mjs'
import {makeMusic} from './music.mjs'
import {makeTouchFX} from './touch-fx.mjs'
import {display} from './webgl.mjs'
const by=id=>document.getElementById(id),stage=by('stage'), body=document.body, guide=by('guide')
const song=by('song'),sound=by('sound'),play=by('play'),auto=by('auto'),full=by('full')
const letter=by('letter'),openLetter=by('open'),home=by('home')
const clamp=(a,b,x)=>Math.max(a,Math.min(b,x))
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let lite=false,scene,playing=!reduced,cover=true,cinema=!reduced,seconds=0,prev=0
let turn=0,tilt=0,zoom=1,lift=0,slide=0,hold=0,gift=50,changes=1
const state={pan:0,orbit:0,turn:0,tilt:0,lift:0,slide:0,zoom:1,auto:0,breeze:0,magic:0,cover:1}
const touchScreen=matchMedia('(any-pointer:coarse)').matches||navigator.maxTouchPoints>0
function verticalSpan(){
 return lite?15*innerHeight/Math.min(innerHeight,innerWidth*2.08):Math.max(state.minSpan,8.14*innerHeight/innerWidth)
}
function boundZoom(value){
 return clamp(state.mobile ? .64 : .84,4.9,value)
}
function boundLift(value,z=zoom){
 return limitLift(value,z,verticalSpan(),lite?0:state.offset)
}
function boundSlide(value,z=zoom){
 const limit=.07+.2*Math.max(0,1-1/z)
 return clamp(-limit,limit,value)
}
function fitScreen(){
 Object.assign(state,viewSize(innerWidth,innerHeight))
 state.card=cardView(innerWidth,innerHeight)
 state.mobile=phoneView(innerWidth,innerHeight,touchScreen)
 lift=boundLift(lift)
 state.lift=boundLift(state.lift,state.zoom)
}
fitScreen()
const fingers=new Map()
const fx=makeTouchFX(by('fx'))
const music=makeMusic(song,sound,()=>seconds,()=>playing,notify)
let tapIndex=0
function sparkle(x,y,k){
 const u=x/innerWidth,v=y/innerHeight
 music.touch(u,v,k)
 fx.burst(x,y,k)
 if(!reduced)state.ripple={u,v:1-v,k,start:performance.now()}
}
function tap(x,y){
 if(!playing){playing=true;prev=0;labels()}
 sparkle(x,y,tapIndex++%3)
 reveal()
}
let toast,fade,showHint=false
function reveal(){
 body.classList.remove('idle');clearTimeout(fade)
 if(cover||showHint)return
 fade=setTimeout(()=>{if(!fingers.size&&playing)body.classList.add('idle')},4000)
}
function notify(s,t=2700,blessing=false){
 clearTimeout(toast)
 if(!blessing)showHint=false
 guide.classList.toggle('blessing',blessing)
 guide.textContent=s;guide.classList.remove('fade')
 toast=setTimeout(()=>{
   guide.classList.remove('blessing')
   if(blessing&&showHint){
     showHint=false
     const drag=lite?'拖动平移':'左右旋转 · 上下俯仰'
     notify(cinema?'轻触点亮星光 · 点「停止运镜」固定视角':drag+' · '+(touchScreen?'双指缩放':'滚轮缩放'),4000)
   }else guide.classList.add('fade')
 },t)
 reveal()
}
function labels(){
 play.classList.toggle('still',!playing)
 play.title=playing?'暂停':'播放';play.setAttribute('aria-label',play.title)

 const active=cinema&&!cover
 auto.setAttribute('aria-pressed',active)
 auto.title=active?'停止自动运镜':'开启自动运镜'
 by('autoLabel').textContent=active?'停止运镜':'自动运镜'
}
function toggle(){
 playing=!playing;prev=0;reveal();labels();music.sync(true);changes=1
}
// The tour keeps running underneath the user's framing adjustments.
function tourLens(){
 if(lite)return {zoom:liteZoom(seconds,state.auto),y:0,pan:0,pitch:0}
 const {scale,y,pan,pitch}=camera(seconds,{...state,zoom:1,lift:0})
 const base=camera(seconds,{auto:0,breeze:state.breeze}).base
 return {zoom:base/scale,y,pan,pitch}
}
function adjustView(){
 hold=1.4;changes=1
}
function verticalDrag(delta){
 if(lite){
   if(!cover)lift=boundLift(lift+delta*12/zoom)
   return
 }
 // Limit the input as well as the rendered pose so reversing at an edge
 // responds immediately. Slow down when looking at a close-up.
 const speed=1.55*Math.min(1,Math.sqrt(camera(seconds,state).scale))
 tilt=camera(seconds,{...state,tilt:tilt+delta*speed}).tilt
}
function overview(){
 zoom=1;lift=0;slide=0;turn=0;tilt=0;hold=0;changes=1
 state.pan=state.orbit=0
}
function resumeView(){
 // Match the held angle to the running clock before easing back to the tour.
 if(state.viewTime!=null)state.turn+=spin(state.viewTime)-spin(seconds)
 state.viewTime=null
 state.turn=Math.atan2(Math.sin(state.turn),Math.cos(state.turn))
 overview()
}
function showCard(value){
 if(cover===value)return
 cover=value
 body.classList.toggle('cover',cover)
 clearTimeout(toast)
 guide.classList.remove('blessing');guide.classList.add('fade')
 if(cover){
   showHint=false;gift=50;state.breeze=state.magic=0
   resumeView();fx.clear();state.ripple=null
 }else if(!cinema)state.viewTime=seconds
 changes=1;labels();reveal()
}
openLetter.onclick=()=>{
 if(!playing){playing=true;prev=0;labels()}
 music.touch(.5,.48,1)
 letter.showModal()
 letter.scrollTop=0
}
by('close').onclick=()=>letter.close()
letter.onclick=e=>{if(e.target===letter)letter.close()}
by('makeWish').onclick=()=>{
 letter.close()
 wish()
 home.focus({preventScroll:true})
}
home.onclick=()=>{
 showCard(true)
 openLetter.focus({preventScroll:true})
}
function director(){
 if(cover)return
 if(cinema){
   // Only this button can stop the tour. Hold the exact visible pose.
   const lens=tourLens()
   zoom=state.zoom*lens.zoom
   lift=boundLift(state.lift+lens.y)
   state.zoom=zoom;state.lift=lift
   turn=state.turn;tilt=state.tilt;slide=state.slide
   state.pan=lens.pan;state.orbit=lens.pitch
   cinema=false;state.auto=0;state.viewTime=seconds
   changes=1
 }else {cinema=true;resumeView()}
 labels()
 notify(cinema?'已开启自动运镜':'已停止运镜，可以自由拖动')
}
function wish(){
 showHint=cover
 showCard(false)
 if(!playing){playing=true;prev=0;labels()}
 // Give the star a full-tree shot, without changing the user's camera choice.
 slide=0;zoom=1;lift=0;tilt=0;state.pan=state.orbit=0
 const star=lite ? .5-.31*Math.min(1,innerWidth*2.08/innerHeight) :
   .5-(4.55-state.offset)/verticalSpan()
 sparkle(innerWidth*.5,innerHeight*star,3)
 gift=0;notify('小林，愿你心想事成。',5500,true)
}
function magnify(factor,where){
 const span=verticalSpan(),fromCard=cover
 if(fromCard)showCard(false)
 adjustView()
 if(fromCard){
   // Carry the cover's apparent tree size into the zoomable full view.
   zoom=span/state.card.span*(lite?14.8/15:1)
 }
 const lens=cinema?tourLens().zoom:1
 const old=zoom*lens
 const next=boundZoom(old*factor)
 zoom=next/lens
 lift=boundLift(lift+(.5-where/innerHeight)*span*(1/old-1/next),next)
 slide=boundSlide(slide)
 if(next<=1.03)lift=0
}
let pointerMoved=false,firstX=0,firstY=0
const measure=()=>{const [a,b]=[...fingers.values()];return b?Math.hypot(a.x-b.x,a.y-b.y):0}
stage.addEventListener('pointerdown',e=>{
 if(e.button!==0)return
 try{stage.setPointerCapture(e.pointerId)}catch{}
 fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 pointerMoved=fingers.size>1;firstX=e.clientX;firstY=e.clientY;reveal()
})
stage.addEventListener('pointermove',e=>{
 const a=fingers.get(e.pointerId);if(!a)return
 const d=measure(),dx=e.clientX-a.x,dy=e.clientY-a.y
 a.x=e.clientX;a.y=e.clientY
 if(Math.hypot(e.clientX-firstX,e.clientY-firstY)>(e.pointerType==='touch'?10:5))pointerMoved=true
 if(!pointerMoved)return
 if(d>4){
   const [p,q]=[...fingers.values()]
   magnify(measure()/d,(p.y+q.y)*.5)
 }else{
   adjustView()
   if(!lite)turn+=dx*5/Math.min(innerWidth,innerHeight)
   else if(!cover)slide=boundSlide(slide+dx/(Math.min(innerHeight,innerWidth*2.08)*zoom*9/16))
   if(dy)verticalDrag(dy/innerHeight)
 }
})
function up(e){
 if(!fingers.delete(e.pointerId))return
 if(!pointerMoved&&e.type==='pointerup'&&Math.hypot(e.clientX-firstX,e.clientY-firstY)<=(e.pointerType==='touch'?10:5))tap(e.clientX,e.clientY)
 reveal()
}
stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',up)
stage.addEventListener('lostpointercapture',up)
stage.addEventListener('contextmenu',e=>e.preventDefault())
stage.addEventListener('click',e=>{if(e.detail===0&&!e.pointerType)tap(innerWidth/2,innerHeight/2)})
stage.addEventListener('wheel',e=>{
 e.preventDefault()
 magnify(Math.exp(-clamp(-130,130,e.deltaY*(e.deltaMode===1?15:1))*(e.ctrlKey?.013:.00165)),e.clientY)
 reveal()
},{passive:false})
by('wish').onclick=wish;auto.onclick=director;play.onclick=toggle
sound.onclick=()=>{
 if(!playing&&sound.getAttribute('aria-pressed')!=='true'){playing=true;prev=0;labels()}
 music.toggle()
}
if(!document.fullscreenEnabled)full.style.display='none'
full.onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{notify('浏览器未允许全屏显示')}
}
document.addEventListener('fullscreenchange',()=>{
 full.title=document.fullscreenElement?'退出全屏':'全屏';full.setAttribute('aria-label',full.title)
 changes=1
})
by('save').onclick=()=>{
 scene.render(seconds,state)
 const snapshot=document.createElement('canvas')
 const surface=scene.canvas||stage
 snapshot.width=surface.width;snapshot.height=surface.height
 const ctx=snapshot.getContext('2d')
 ctx.drawImage(surface,0,0)
 ctx.drawImage(by('fx'),0,0,surface.width,surface.height)
 snapshot.toBlob(async blob=>{
   if(!blob){notify('请重试保存');return}
   const name='小林的圣诞树-'+Math.round(seconds*1000)+'.png'
   if(touchScreen&&navigator.share&&navigator.canShare&&typeof File!=='undefined'){
     try{
       const files=[new File([blob],name,{type:'image/png'})]
       if(navigator.canShare({files})){await navigator.share({files});return}
     }catch(err){if(err.name==='AbortError')return}
   }
   const url=URL.createObjectURL(blob),a=document.createElement('a')
   a.href=url;a.download=name;a.click()
   setTimeout(()=>URL.revokeObjectURL(url),12000)
 },'image/png')
}
addEventListener('pointermove',reveal,{passive:true})
addEventListener('pointerdown',reveal,{passive:true})
addEventListener('resize',()=>{fitScreen();changes=1;state.ripple=null;fingers.clear()})
addEventListener('focusin',reveal)
window.visualViewport?.addEventListener('resize',()=>{changes=1})
addEventListener('keydown',e=>{
 if(letter.open||!ready)return
 reveal()
 if(e.target.tagName==='BUTTON'&&(e.key===' '||e.key==='Enter'))return
 if(e.key==='Escape'&&!cover){home.click();return}
 if(e.key===' '){e.preventDefault();toggle()}
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){adjustView();turn+=e.key==='ArrowRight'?.22:-.22}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){adjustView();verticalDrag(e.key==='ArrowDown'?.04:-.04)}
 if(e.key==='+'||e.key==='=')magnify(1.2,innerHeight/2)
 if(e.key==='-')magnify(.84,innerHeight/2)
 if(e.key==='0')overview()
 if(e.key==='Enter')cover?openLetter.click():wish()
 if(e.key==='m')sound.click()
 if(e.key==='f')full.click()
})
document.addEventListener('visibilitychange',()=>{
 prev=0
 if(document.hidden){fx.clear();fingers.clear();state.ripple=null}
 music.sync()
})
let ready=false
function interruptLoading(message){
 ready=false
 if(letter.open)letter.close()
 body.classList.remove('ready')
 by('loadingText').textContent=message
 by('loadMeter').hidden=true
 by('retry').hidden=false
}
by('retry').onclick=()=>location.reload()
stage.addEventListener('webglcontextlost',event=>{
 event.preventDefault()
 if(ready&&!lite)interruptLoading('正在恢复画面…')
})
stage.addEventListener('webglcontextrestored',()=>{if(!lite)location.reload()})
const spin=t=>{const a=t*Math.PI/12;return a-.41*(Math.sin(a-2.094395)+.8660254)}
let perfTime=0,perfCount=0,reductions=0
function tick(now){
 if(!ready)return
 const dt=prev?Math.min(.25,(now-prev)/1000):0
 prev=now
 if(document.hidden){requestAnimationFrame(tick);return}
 const step=Math.min(dt,.075),blend=1-Math.exp(-step*9)
 if(playing){
   seconds=music.time()??(seconds+dt)%24
   gift+=dt
   state.breeze=gift<3.65?.93*Math.sin(Math.PI*gift/3.65)**2:0
   state.magic=gift<4.72&&gift>1.14?Math.max(.002,1-(gift-1.14)/3.58):0
 }
 // The opaque letter covers the tree. Keep the music clock but spare the GPU.
 if((playing&&!letter.open)||changes>0){
   state.cover+=((cover?1:0)-state.cover)*(reduced?1:blend*.76)
   if(Math.abs(state.cover-Number(cover))<.002)state.cover=Number(cover)
   // Keep the greeting readable and let the 4.72s wish finish before the dolly.
   // A manual stop during the wish cancels the tour immediately and persistently.
   const tour=cinema&&!cover?clamp(0,1,(gift-4.72)/1.5):0
   state.auto+=(tour-state.auto)*blend*.64
   // Ease temporary framing back to the tour without undoing tree rotation.
   if(cinema&&!cover&&!fingers.size){
     hold=Math.max(0,hold-dt)
     if(!hold){
       const decay=Math.exp(-step*3)
       zoom=1+(zoom-1)*decay;lift*=decay;slide*=decay;tilt*=decay
     }
   }
   for(const [k,v] of [['turn',turn],['tilt',tilt],['lift',lift],['zoom',zoom],['slide',slide]])state[k]+=(v-state[k])*blend
   // Apply limits to the combined framing, including a moving close-up.
   const lens=cinema&&!cover?tourLens():{zoom:1,y:0}
   const visibleZoom=boundZoom(state.zoom*lens.zoom)
   state.zoom=visibleZoom/lens.zoom
   state.lift=boundLift(state.lift+lens.y,visibleZoom)-lens.y
   if(lite)state.slide=boundSlide(state.slide,visibleZoom)
   scene.render(seconds,state)
   changes=Math.max(0,changes-dt)
 }
 if(playing&&!letter.open&&dt>0&&reductions<2){
   perfTime+=dt;perfCount++
   if(perfTime>3.6){
     if(perfCount/perfTime<25){scene.reduce();reductions++}
     perfTime=perfCount=0
   }
 }
 requestAnimationFrame(tick)
}
// Yield after a frame's worth of work, not once per branch or shader.
let lastPaint=0
async function progress(value,paint=false){
 window.cardProgress(value)
 if(paint||performance.now()-lastPaint>=14){
   await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
   lastPaint=performance.now()
 }
}
async function start(){
 try{
   await progress(35,true)
   try{
     scene=await display(stage,progress)
     await progress(92,true)
     scene.render(0,state)
   }catch(error){
     console.warn('使用轻量飘雪模式',error)
     lite=true
     stage.setAttribute('aria-label','成都圣诞树飘雪，轻触播放音符和星光，许愿后拖动平移，双指缩放')
     const poster=by('back')
     await progress(68,true)
     if(!poster.complete)await poster.decode()
     if(!poster.naturalWidth)throw Error('无法读取圣诞树封面')
     scene=snowfall(stage,poster)
     await progress(93,true)
     scene.render(0,state)
   }
   await progress(96,true)
   await document.fonts?.ready
   labels()
   music.sync()
   window.cardProgress(100)
   ready=true;body.classList.add('ready')
   requestAnimationFrame(tick)
 }catch(e){
   console.error(e);interruptLoading('贺卡没能打开，请再试一次')
 }
}
start()
