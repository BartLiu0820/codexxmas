import {makeChime} from './chime.mjs'

// Keep "muted by choice" separate from "waiting for a browser gesture".
export function makeMusic(song,button,getTime,running,notify){
 const chime=makeChime()
 // Open quietly, including on browsers that allow autoplay.
 let muted=false,blocked=true,busy=false,version=0
 song.volume=.84
 function labels(){
   const active=!muted&&!blocked
   button.setAttribute('aria-pressed',String(active))
   button.title=active?'关闭音乐和音效':'开启音乐和音效'
   button.setAttribute('aria-label',button.title)
   document.body.classList.toggle('needs-audio',blocked&&!muted&&running())
   button.classList.toggle('sounding',active&&!song.paused)
 }
 function sync(gesture=false){
   if(muted||!running()||document.hidden){
     version++;busy=false;song.pause();chime.mute();labels();return
   }
   if(!gesture&&(blocked||busy)){labels();return}
   if(!song.paused&&!blocked&&!busy){labels();return}
   const id=++version
   busy=true
   function rejected(error){
     if(version!==id)return
     busy=false;blocked=true;labels()
     if(gesture&&error.name!=='AbortError')notify('音乐未能启动，请再轻触一次')
   }
   // iOS needs play() directly in the gesture handler, before any await.
   try{
     if(song.readyState>=1)song.currentTime=getTime()
     Promise.resolve(song.play()).then(()=>{
       if(version!==id)return
       busy=false;blocked=false;labels()
     },rejected)
   }catch(err){rejected(err)}
 }
 song.addEventListener('pause',()=>{
   if(!muted&&running()&&!document.hidden&&song.paused&&!busy)blocked=true
   labels()
 })
 song.addEventListener('playing',labels)
 function touch(x,y,k){
   if(muted)return
   sync(true)
   chime.play(x,y,k)
 }
 function toggle(){
   muted=!muted&&!blocked
   blocked=false;sync(true)
 }
 return {sync,touch,toggle,time:()=>!song.paused&&song.readyState>=2&&!blocked&&!busy?song.currentTime%24:null}
}
