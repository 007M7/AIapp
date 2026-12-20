import {ART,assets,film,asleep,nextFrame} from './story.mjs'
const STEP=1000/ART.frameRate
function load(src,done,failed){
 const im=new Image()
 im.decoding='async'
 im.onload=async()=>{
   try{if(im.decode)await im.decode()}catch{if(!im.naturalWidth)return failed()}
   done(im)
 }
 im.onerror=failed
 im.src=src
 return im
}
// One persistent canvas and a small ring of upcoming frames. Visibility and motion
// changes stop the producer. Network delays hold the previous painted frame.
export function makeActor(canvas,initial,onPaint){
 const ctx=canvas.getContext('2d',{alpha:true})
 const deck=film(initial),cache=new Map()
 let scale=1,dead=false,ready=false,frame=0,track='day',paused=true,reduced=initial.reducedMotion
 let down=asleep(initial),acc=0,tick=0,raf=0,ground,first,retained=0,releaseSoon=0
 let pending=null,painted=0
 const status=new Promise(resolve=>first=resolve)
 const max=globalThis.navigator?.deviceMemory<=4?3:5
 const size=()=>{
   const k=Math.min(3,Math.max(1.7,window.devicePixelRatio||1))
   scale=Math.round(k*393)/393
   canvas.width=Math.round(393*scale);canvas.height=Math.ceil(440*scale)
   ctx.setTransform(scale,0,0,scale,0,-220*scale)
   ctx.imageSmoothingEnabled=true
   ctx.imageSmoothingQuality='high'
 }
 size()
 const wake=()=>{if(!dead&&!paused&&!reduced&&ready&&!raf&&!document.hidden)raf=requestAnimationFrame(advance)}
 function request(key,i){
   const desc=deck.sample(key,i)
   if(cache.has(desc.src))return cache.get(desc.src)
   const rec={...desc,img:null,loader:null}
   cache.set(desc.src,rec)
   function finish(img){
     if(dead||cache.get(rec.src)!==rec)return
     rec.img=img;rec.loader=null
     if(pending===rec)draw(rec)
   }
   function fail(){
     if(dead||cache.get(rec.src)!==rec)return
     rec.error=true
     if(!ready)first(false)
     canvas.dispatchEvent(new CustomEvent('cel-frame-error',{bubbles:true,detail:{file:rec.src}}))
   }
   rec.loader=load(desc.src,finish,fail)
   return rec
 }
 function prune(active){
   for(const [url,r] of cache){
     if(active.has(url))continue
     cache.delete(url)
     if(r.loader){r.loader.onload=r.loader.onerror=null}
     r.img=r.loader=null
   }
 }
 function plan(){
   if(dead)return
   const keep=new Set()
   let t=track,f=frame
   const count=paused||reduced?0:max
   for(let n=0;n<=count;n++){
     const q=request(t,f)
     keep.add(q.src)
     if(n>0&&q.error)break
     ;[t,f]=nextFrame(t,f,down,deck)
   }
   if(pending)keep.add(pending.src)
   prune(keep)
   retained=Math.max(retained,cache.size)
 }
 function draw(rec){
   if(dead||!rec.img)return
   if(pending===rec)pending=null
   const [x,y,w]=rec.area
   ctx.clearRect(0,220,393,440)
   if(ground)ctx.drawImage(ground,(rec.i%9)*380,Math.floor(rec.i/9)*126,380,126,6.5,528,380,126)
   ctx.drawImage(rec.img,x,y,w,w)
   const prev=track,prior=frame
   frame=rec.i;track=rec.track
   canvas.dataset.frame=String(frame)
   canvas.dataset.phase=track==='night'?(down?(frame>=deck.cut?'sleep':'lie'):'wake'):deck.scene
   if(!ready||prev!==track||(frame>=deck.cut)!==(prior>=deck.cut)){
     onPaint?.(track,frame)
   }
   painted++
   if(!ready){ready=true;first(true);wake()}
   plan()
 }
 function cue(t,i){
   const item=request(t,i)
   pending=item
   if(item.img)draw(item)
   else plan()
 }
 function advance(now){
   raf=0
   if(dead||paused||reduced||document.hidden)return
   const elapsed=tick?now-tick:0;tick=now
   const speed=track==='night'&&!down?1.23:1
   acc=Math.min(2.5*STEP,acc+elapsed*speed)
   if(!pending&&acc>=STEP-.35){
     let [t,i]=nextFrame(track,frame,down,deck)
     let next=request(t,i)
     if(acc>=2*STEP&&next.img&&t===track&&t==='day'){
       const second=request(...nextFrame(t,i,down,deck))
       if(second.img){next=second;acc-=STEP}
     }
     if(next.img){acc=Math.max(0,acc-STEP);draw(next)}
     else if(next.error){
       // A single missing frame must not freeze an otherwise valid local bundle.
       const backup=request(...nextFrame(t,i,down,deck))
       if(backup.img){draw(backup);acc=0}
     }
   }
   wake()
 }
 function hold(){
   if(raf)cancelAnimationFrame(raf)
   raf=tick=acc=0
 }
 function sync(){
   if(dead)return
   hold()
   if(reduced||paused||document.hidden){
     clearTimeout(releaseSoon)
     releaseSoon=setTimeout(()=>{if(!dead&&(paused||reduced||document.hidden))plan()},190)
     return
   }
   if(ready)plan()
   wake()
 }
 function update(s,halt=false){
   const target=asleep(s),less=!!s.reducedMotion
   const changed=target!==down,stillChange=less!==reduced
   if(!changed&&!stillChange&&halt===paused)return
   down=target;reduced=less;paused=halt
   if(reduced||!ready)cue(down?'night':'day',down?deck.cut:deck.still)
   else if(changed){
     pending=null
     if(track==='night'&&frame>=deck.cut&&!down)cue('night',deck.cut)
     canvas.dataset.phase=down?'lie':'wake'
     if(track==='day'&&!down)canvas.dataset.phase=deck.scene
   }
   sync()
 }
 if(deck.ground)load(assets('media/footlight.webp'),im=>{
    if(dead)return
    ground=im
    const r=cache.get(deck.sample(track,frame).src)
    if(ready&&r?.img&&!pending)draw(r)
 },()=>{})
 document.addEventListener('visibilitychange',sync)
 cue(down?'night':'day',down?deck.cut:reduced?deck.still:0)
 return {update,ready:status,stats:()=>({painted,retained,current:cache.size,paused,track,frame}),
   destroy(){dead=true;first(false);hold();clearTimeout(releaseSoon)
     document.removeEventListener('visibilitychange',sync);prune(new Set());pending=ground=null;canvas.width=canvas.height=1}
 }
}
