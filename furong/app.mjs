import {camera,cardView,viewSize,phoneView} from './camera.mjs'
import {snowfall} from './lite.mjs'
import {makeMusic} from './music.mjs'
import {makeTouchFX} from './touch-fx.mjs'
import {display} from './webgl.mjs'
const by=id=>document.getElementById(id),stage=by('stage'), body=document.body, guide=by('guide')
const song=by('song'),sound=by('sound'),play=by('play'),auto=by('auto'),full=by('full')
const letter=by('letter'),openLetter=by('open'),home=by('home')
const clamp=(a,b,x)=>Math.max(a,Math.min(b,x))
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let lite=false,scene,playing=!reduced,cover=true,cinema=false,seconds=0,prev=0
let turn=0,zoom=1,lift=0,slide=0,hold=0,gift=50,changes=1,autoWeight=0
const state={pan:0,orbit:0,turn:0,lift:0,slide:0,zoom:1,auto:0,breeze:0,magic:0,cover:1}
const touchScreen=matchMedia('(any-pointer:coarse)').matches||navigator.maxTouchPoints>0
function fitScreen(){
 Object.assign(state,viewSize(innerWidth,innerHeight))
 state.card=cardView(innerWidth,innerHeight)
 state.mobile=phoneView(innerWidth,innerHeight,touchScreen)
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
     const drag=lite?'拖动平移':'左右拖动旋转 · 上下移动'
     notify(drag+' · '+(touchScreen?'双指缩放':'滚轮缩放'),4000)
   }else guide.classList.add('fade')
 },t)
 reveal()
}
function labels(){
 play.classList.toggle('still',!playing)
 play.title=playing?'暂停':'播放';play.setAttribute('aria-label',play.title)

 auto.setAttribute('aria-pressed',cinema)
}
function toggle(){
 playing=!playing;prev=0;reveal();labels();music.sync(true);changes=1
}
function manual(){
 showHint=false
 if(cinema){
   const view=camera(seconds,state)
   zoom=view.base/view.scale
   lift=view.y
   state.pan=view.pan;state.orbit=view.pitch
   cinema=false;autoWeight=state.auto=0
   state.zoom=zoom;state.lift=lift
   labels();guide.classList.add('fade')
 }
 changes=1
}
function overview(){
 zoom=1;lift=0;slide=0;turn=0;hold=0;changes=1
}
function showCard(value){
 if(cover===value)return
 cover=value
 body.classList.toggle('cover',cover)
 clearTimeout(toast)
 guide.classList.remove('blessing');guide.classList.add('fade')
 if(cover){
   showHint=false;cinema=false;gift=50;state.breeze=state.magic=0
   state.turn=Math.atan2(Math.sin(state.turn),Math.cos(state.turn))
   overview();fx.clear();state.ripple=null
 }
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
 overview();state.turn=Math.atan2(Math.sin(state.turn),Math.cos(state.turn));cinema=!cinema;labels();notify(cinema?'已开启自动运镜':'已切换至全景')
}
function wish(){
 showHint=cover
 showCard(false)
 if(!playing){playing=true;prev=0;labels()}
 const span=Math.max(state.minSpan,8.14*innerHeight/innerWidth)
 const view=camera(seconds,state)
 const star=lite ? .5-.31*Math.min(1,innerWidth*2.08/innerHeight)*state.zoom :
   clamp(.12,.88,.5-(4.55-state.offset-view.y)/(span*view.scale))
 sparkle(innerWidth*.5,innerHeight*star,3)
 if(lite){
   slide=0;zoom=1;lift=0
 }else if(cinema&&state.mobile&&view.scale>=.95&&seconds<4.2){
   manual()
 }else if(zoom>1.15||Math.abs(lift)>.3||state.auto>.05&&seconds>1&&seconds<13){
   cinema=false;zoom=1;lift=0;labels()
 }
 gift=0;notify('小林，愿你心想事成。',5500,true)
}
function magnify(factor,where){
 const span=Math.max(state.minSpan,8.14*innerHeight/innerWidth)
 if(cover){
   // Carry the cover's apparent tree size into the zoomable full view.
   zoom=lite ? innerHeight*14.8/state.card.span/Math.min(innerHeight,innerWidth*2.08) : span/state.card.span
   showCard(false)
 }
 manual()
 const old=zoom
 zoom=clamp(state.mobile ? .64 : .84,4.9,zoom*factor)
 lift=clamp(-4.7,4.8,lift+(.5-where/innerHeight)*span*(1/old-1/zoom))
 if(zoom<=1.03)lift=0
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
 manual()
 if(d>4){
   const [p,q]=[...fingers.values()]
   magnify(measure()/d,(p.y+q.y)*.5)
 }else{
   if(!lite)turn+=dx*5/Math.min(innerWidth,innerHeight)
   else if(!cover)slide=clamp(-.42,.42,slide+dx/(Math.min(innerHeight,innerWidth*2.08)*zoom*9/16))
   if(!cover)lift=clamp(-4.7,4.8,lift+dy/innerHeight*12/zoom)
 }
 hold=1.85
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
 hold=1.4;reveal()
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
 if(letter.open||!scene)return
 reveal()
 if(e.target.tagName==='BUTTON'&&(e.key===' '||e.key==='Enter'))return
 if(e.key==='Escape'&&!cover){home.click();return}
 if(e.key===' '){e.preventDefault();toggle()}
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){manual();turn+=e.key==='ArrowRight'?.22:-.22;hold=2}
 if(!cover&&(e.key==='ArrowDown'||e.key==='ArrowUp')){manual();lift=clamp(-4.7,4.8,lift+(e.key==='ArrowUp'?.38:-.38))}
 if(e.key==='+'||e.key==='=')magnify(1.2,innerHeight/2)
 if(e.key==='-')magnify(.84,innerHeight/2)
 if(e.key==='0'){manual();overview()}
 if(e.key==='Enter')cover?openLetter.click():wish()
 if(e.key==='m')sound.click()
 if(e.key==='f')full.click()
})
document.addEventListener('visibilitychange',()=>{
 prev=0
 if(document.hidden){fx.clear();fingers.clear();state.ripple=null}
 music.sync()
})
stage.addEventListener('webglcontextlost',event=>{event.preventDefault();body.classList.remove('ready');by('loading').textContent='正在恢复画面…'})
stage.addEventListener('webglcontextrestored',()=>location.reload())
const spin=t=>{const a=t*Math.PI/12;return a-.41*(Math.sin(a-2.094395)+.8660254)}
let perfTime=0,perfCount=0,reductions=0
function tick(now){
 const dt=prev?Math.min(.25,(now-prev)/1000):0
 prev=now
 if(document.hidden){requestAnimationFrame(tick);return}
 const step=Math.min(dt,.075),blend=1-Math.exp(-step*9)
 if(playing){
   const t=seconds
   seconds=music.time()??(seconds+dt)%24
   if(!cinema&&(hold>0||fingers.size)){
    const v=spin(seconds)-spin(t)
    turn-=Math.atan2(Math.sin(v),Math.cos(v));hold=Math.max(0,hold-dt)
   }
   gift+=dt
   state.breeze=gift<3.65?.93*Math.sin(Math.PI*gift/3.65)**2:0
   state.magic=gift<4.72&&gift>1.14?Math.max(.002,1-(gift-1.14)/3.58):0
 }
 // The opaque letter covers the tree. Keep the music clock but spare the GPU.
 if((playing&&!letter.open)||changes>0){
   state.cover+=((cover?1:0)-state.cover)*(reduced?1:blend*.76)
   if(Math.abs(state.cover-Number(cover))<.002)state.cover=Number(cover)
   autoWeight+=((cinema?1:0)-autoWeight)*blend*.64
   state.auto=autoWeight
   state.orbit*=1-blend;state.pan*=1-blend
   for(const [k,v] of [['turn',turn],['lift',lift],['zoom',zoom],['slide',slide]])state[k]+=(v-state[k])*blend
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
async function start(){
 try{
   try{
     scene=display(stage)
     scene.render(0,state)
   }catch(error){
     console.warn('使用轻量飘雪模式',error)
     lite=true;auto.style.display='none'
     stage.setAttribute('aria-label','成都圣诞树飘雪，轻触播放音符和星光，许愿后拖动平移，双指缩放')
     const poster=by('back')
     if(!poster.complete)await poster.decode()
     scene=snowfall(stage,poster)
     scene.render(0,state)
   }
   labels();body.classList.add('ready')
   music.sync()
   requestAnimationFrame(tick)
 }catch(e){
   console.error(e);body.classList.add('error');by('loading').textContent='请在浏览器中重新打开动画'
 }
}
requestAnimationFrame(()=>setTimeout(start,0))
