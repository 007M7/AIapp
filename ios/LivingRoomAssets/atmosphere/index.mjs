import {conditions,daylightKey,clamp} from './solar.mjs'
import {makeSky,skyFiles,viewports} from './sky.mjs'
export {conditions,actorFilter,WEATHER} from './solar.mjs'

const moduleURL=import.meta.url
const place=(node,x=0,y=0,w=1179,h=2556)=>{
 const layout={
   position:'absolute',top:y/25.56+'%',left:x/11.79+'%',right:'auto',bottom:'auto',
   width:w/11.79+'%',height:h/25.56+'%',display:'block',margin:'0',padding:'0',
   'pointer-events':'none','max-width':'none','max-height':'none','border-radius':'0',
   'object-fit':'fill',transform:'none','box-shadow':'none','mix-blend-mode':'normal'
 }
 for(const [k,v] of Object.entries(layout))node.style.setProperty(k,v,'important')
 return node
}
function decodeImage(path){
 const image=new Image()
 image.decoding='async'
 return new Promise((resolve,reject)=>{
   const done=()=>resolve(image)
   image.onload=()=>{
     image.onload=image.onerror=null
     if(image.decode)image.decode().then(done,()=>image.naturalWidth?done():reject(new Error(path)))
     else done()
   }
   image.onerror=()=>reject(new Error(path))
   image.src=new URL(path,moduleURL).href
 })
}
function composeInterior(s,source,entries){
 const plate=place(document.createElement('canvas'))
 plate.className='bay-exposure'
 const native=(globalThis.devicePixelRatio||1)>2&&source.get(entries[0][0])?.naturalWidth>=1179
 const scale=s.lowPower?1.5:native?3:2
 plate.width=Math.round(393*scale)
 plate.height=Math.round(852*scale)
 const p=plate.getContext('2d',{alpha:false})
 if(!p)throw new Error('2d canvas')
 for(const [file,alpha] of entries){
   p.globalAlpha=clamp(alpha)
   p.drawImage(source.get(file),0,0,plate.width,plate.height)
 }
 // Light from the bedside window and the practical outside the sofa crop.
 // The exterior is composited separately, always above these indoor passes.
 const fill=(style,alpha)=>{
   p.fillStyle=style;p.globalAlpha=clamp(alpha);p.fillRect(0,0,plate.width,plate.height)
 }
 if(s.scene==='bed'&&s.day>.005){
   const skylight=p.createLinearGradient(0,0,plate.width,plate.height*.85)
   skylight.addColorStop(0,'#f8f5ed');skylight.addColorStop(1,'#a7bdea')
   p.globalCompositeOperation='screen'
   fill(skylight,(s.lamp?.154:.13)*s.day*(1-.49*s.grey))
   p.globalCompositeOperation='source-over'
 }
 if(s.scene==='sofa'&&s.lamp){
   const amber=p.createRadialGradient(-.13*plate.width,.47*plate.height,0,-.13*plate.width,.47*plate.height,1.18*plate.width)
   amber.addColorStop(0,'#ffc47d');amber.addColorStop(.51,'#ffae6370');amber.addColorStop(1,'#ffae6300')
   p.globalCompositeOperation='screen'
   fill(amber,.095+.36*(1-s.day)+.07*s.grey)
   p.globalCompositeOperation='source-over'
 }
 const tint=s.scene==='bed'?0:s.grey*s.day
 if(tint>.01){
   const wash=p.createLinearGradient(0,0,plate.width,plate.height)
   if(s.weather==='mist'||s.weather==='snow'){
     wash.addColorStop(0,'rgba(224,240,255,.24)')
     wash.addColorStop(1,'rgba(207,228,246,.16)')
   }else{
     wash.addColorStop(0,'rgba(52,78,124,.18)')
     wash.addColorStop(1,'rgba(33,51,97,.38)')
   }
   fill(wash,tint)
 }
 return plate
}
function composeSky(s,source){
 const r=viewports[s.scene]
 const canvas=place(document.createElement('canvas'),r.x,r.y,r.w,r.h)
 canvas.className='bay-seascape'
 const density=s.lowPower?.5:Math.min(1,Math.max(2/3,(globalThis.devicePixelRatio||1)/3))
 canvas.width=Math.round(r.w*density);canvas.height=Math.round(r.h*density)
 return {canvas,...makeSky(canvas,s,source)}
}
function release(layer){
 if(!layer)return
 layer.root.remove()
 layer.sky?.destroy()
 for(const node of layer.root.querySelectorAll('canvas'))node.width=node.height=1
}
const skyKey=s=>[s.scene,s.clock,s.weather,s.wind,s.rain,s.snow,s.reduced,s.lowPower].join('|')
const preset=s=>[skyKey(s),s.theme,s.lamp].join('|')
const ease=x=>{const k=clamp(x);return k*k*(3-2*k)}

// The host is a positioned underlay in the camera. Keep a neutral first-paint
// fallback underneath it. Actors, photographs, controls and holiday props are separate.
export function mountAtmosphere(host,options={}){
 if(!host?.append)throw new TypeError('mountAtmosphere needs a host node')
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
 const cache=new Map()
 let args={...options}
 const world=()=>conditions({...args,reduced:args.reduced??args.reducedMotion??reduced?.matches})
 let state=world(),clock=0,raf=0,timer=0,last=0,due=0,sequence=0,closed=false,visible=true
 let layer=null,prior=null,revision='',fade=null,ready=Promise.resolve(false),error=null
 let wet=0,wereWet=0,wetTime=0,reveal=null
 const canMove=s=>!closed&&visible&&!document.hidden&&!s.paused&&!s.reduced
 const animationEnabled=()=>!!layer&&canMove(state)
 function paint(){
   const traces=wereWet*Math.exp(-(clock-wetTime)/14)
   wet=Math.max(state.rain,traces)
   // First fill the window with cloud, then admit rain. Returning to clear
   // weather likewise waits for all falling particles before the sun breaks through.
   const amount=reveal===null?1:fade?0:ease((clock-reveal)/.48)
   if(amount===1)reveal=null
   layer?.sky.frame(clock,wet,amount)
 }
 function tick(now){
   raf=0
   if(!animationEnabled())return
   if(!due||now>=due-1){
     const fps=state.rain||state.snow?(state.lowPower?12:24):(state.lowPower?8:15)
     const period=1000/fps
     if(last)clock+=Math.min(200,Math.max(0,now-last))*.001
     last=now;due=due&&due>now-period?due+period:now+period
     paint()
   }
   // A display at 120 Hz need not wake this layer 120 times per second.
   const wait=due-performance.now()-13
   if(wait>3)timer=setTimeout(()=>{timer=0;if(animationEnabled())raf=requestAnimationFrame(tick)},wait)
   else raf=requestAnimationFrame(tick)
 }
 function endFade(){
   if(fade){fade.onfinish=null;fade.cancel();fade=null}
   release(prior);prior=null
   if(reveal!==null)reveal=clock
 }
 function stop(){
   clearTimeout(timer);timer=0
   cancelAnimationFrame(raf);raf=0;last=0;due=0
 }
 function resync(){
   if(!animationEnabled()){
     stop()
     endFade()
     if(reveal!==null){reveal=null;paint()}
   }else if(!raf&&!timer)raf=requestAnimationFrame(tick)
 }
 function file(key){
   if(!cache.has(key)){
     const pending=decodeImage(key).catch(e=>{if(cache.get(key)===pending)cache.delete(key);throw e})
     cache.set(key,pending)
   }
   return cache.get(key)
 }
 async function refresh(s,id){
   const lamps=daylightKey(s)
   const key=skyKey(s)
   const exposure=JSON.stringify([s.scene,s.theme,s.weather,s.lamp,s.lowPower,s.day,lamps])
   const sameSky=layer?.skyKey===key
   const sameInterior=layer?.exposure===exposure
   const files=[...(sameSky?[]:skyFiles(s.scene,s)),...(sameInterior?[]:lamps.map(e=>e[0]))]
   // The plates are the largest decoded images. After compositing only the
   // current sky's small source maps are worth keeping for time/weather changes.
   const keep=new Set(skyFiles(s.scene,s))
   for(const name of cache.keys())if(!keep.has(name)&&!files.includes(name))cache.delete(name)
   let next=null
   try{
     const source=new Map()
     await Promise.all(files.map(async path=>source.set(path,await file(path))))
     if(closed||id!==sequence)return false
     s.paused=args.paused===true
     const previous=layer
     const sameScene=previous&&state.scene===s.scene&&state.theme===s.theme
     const weatherChange=state.weather!==s.weather
     const transition=sameScene&&canMove(s)&&!sameInterior&&typeof host.animate==='function'
     const phaseChange=weatherChange&&(s.rain||s.snow||s.sun>state.sun)
     const root=place(document.createElement('div'))
     root.className='bay-atmosphere'
     root.style.overflow='hidden'
     root.setAttribute('aria-hidden','true')
     Object.assign(root.dataset,{weather:s.weather,scene:s.scene,theme:s.theme})
     const plate=sameInterior?previous.plate:composeInterior(s,source,lamps)
     next={root,plate,exposure,skyKey:key,sky:null}
     if(!sameSky){
       next.sky=composeSky(s,source)
       const traces=sameScene&&!s.reduced&&!s.snow&&wet>s.rain?wet:0
       next.sky.frame(clock,Math.max(s.rain,traces),transition&&phaseChange?0:1)
       if(s.reduced){
         next.sky.destroy()
         // A still needs only the already composited aperture. Drop all closures
         // retaining its masks until motion is explicitly re-enabled.
         next.sky={canvas:next.sky.canvas,frame(){},destroy(){}}
       }
       wereWet=traces;wetTime=clock;wet=Math.max(s.rain,traces)
     }
     // Everything above is prepared offscreen. Commit only a complete pair.
     endFade()
     if(sameSky){next.sky=previous.sky;previous.sky=null}
     root.append(plate,next.sky.canvas)
     host.append(root);layer=next
     state=s
     reveal=transition&&phaseChange?clock:null
     if(transition){
       prior=previous
       const element=sameSky?plate:root
       fade=element.animate([{opacity:0},{opacity:1}],{duration:sameSky?265:weatherChange?490:330,easing:'ease-in-out'})
       fade.onfinish=endFade
     }else release(previous)
     source.clear()
     for(const name of cache.keys())if(!keep.has(name)||s.lowPower||s.reduced)cache.delete(name)
     error=null
     resync()
     return true
   }catch(e){
     if(next&&next!==layer)release(next)
     if(!closed&&id===sequence){
       error=String(e?.message||e);revision=''
       if(state.scene!==s.scene||state.theme!==s.theme){endFade();release(layer);layer=null}
       host.dispatchEvent(new CustomEvent('atmosphere-error',{detail:{scene:s.scene,file:error}}))
       resync()
     }
     return false
   }
 }
 function update(change={}){
   if(closed)return Promise.resolve(false)
   args={...args,...change}
   const next=world()
   // Theme isolation includes decoding, rapid switches, failed loads and fades.
   if(layer&&state.theme!==next.theme){
     stop();endFade();release(layer);layer=null
     wet=wereWet=0;reveal=null
   }
   state.paused=next.paused||next.reduced&&!state.reduced
   resync()
   const target=preset(next)
   if(target===revision)return ready
   revision=target
   ready=refresh(next,++sequence)
   return ready
 }
 const onMotion=()=>update({})
 const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(records=>{
   visible=records[records.length-1].isIntersecting;resync()
 }):null
 observer?.observe(host)
 document.addEventListener('visibilitychange',resync)
 reduced?.addEventListener?.('change',onMotion)
 update()
 return {
   update,
   get ready(){return ready},
   get error(){return error},
   get active(){return animationEnabled()},
   destroy(){
     if(closed)return
     closed=true;sequence++
     observer?.disconnect()
     reduced?.removeEventListener?.('change',onMotion)
     document.removeEventListener('visibilitychange',resync)
     stop();endFade()
     release(layer);layer=null
     cache.clear()
   }
 }
}
