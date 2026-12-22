import {camera,renderKey,surface,assets,lamp,asleep,theme,still,mood} from './story.mjs'
import {makeActor} from './actor.mjs'
import {mountHolidays} from '../holidays/index.mjs'
import {mountAtmosphere,actorFilter} from '../atmosphere/index.mjs'

export const rendererId='roomv2-cel-25d'
const styleURL=new URL('./stage.css',import.meta.url).href
const node=(tag,klass,container)=>{
 const el=document.createElement(tag)
 el.className=klass
 if(container)container.append(el)
 return el
}
const clickable=(parent,css,label,callback)=>{
 const b=node('button',css,parent)
 b.type='button';b.setAttribute('aria-label',label)
 b.addEventListener('click',callback)
 return b
}
const stop=action=>{
 if(!action)return
 action.onfinish=action.oncancel=null
 action.cancel()
}
const between=x=>Math.min(1,Math.max(-1,Number(x)||0))
const styleOnce=()=>{
 if(document.querySelector('link[data-aimeu-art]'))return
 const link=node('link','',document.head)
 link.dataset.aimeuArt=rendererId;link.rel='stylesheet';link.href=styleURL
}
// Time, weather and holiday data may change while the first frame decodes.
// A superseded sky resolves false, just like a missing image. Only the current
// layer pair can confirm or reject this shot. Actor readiness is per shot.
export async function waitForCelLayers(bg,props,reel){
 for(;;){
   const sky=bg.ready,season=props.ready
   const result=await Promise.all([sky,season,reel.ready])
   if(sky===bg.ready&&season===props.ready)return result
 }
}
// The shell owns identity, binding, persistence, menus and navigation. This adapter
// sees only the public stage state. UI requests go through the supplied callbacks.
export function createCelRenderer(options={}){
 let stage,root,glass,live,next,state,observer,target=0,tilt=0,tiltId=0,visibility
 let curtain=null,flight=null,dormant=false,open=true,token=0,lastWidth=0,lastHeight=0
 let power=!!options.lowPower,pause=false,boot=Promise.resolve(false)
 const isPaused=()=>!!(pause||dormant||!open||document.hidden)
 const report=(kind,detail)=>options.onChange?.(kind,detail)
 const projection=()=>{
   if(!root||!lastWidth||!lastHeight)return
   let view
   for(const shot of [live,next]){
     if(!shot)continue
     const pose=camera(lastWidth,lastHeight,tilt,shot.scene)
     const transform='translate3d('+pose.x+'px,'+pose.y+'px,0) scale('+pose.scale+')'
     shot.gate.style.transform=transform
     // Only the projection moves. The subject and its contact shadow share a pass.
     shot.actor.style.translate=(tilt*(shot.scene==='room'?1.8:.85))+'px 0'
     if(shot===live)view={...pose,transform}
   }
   if(view)options.onProjection?.(view)
 }
 function measure(){
   lastWidth=root?.clientWidth||stage?.clientWidth||393
   lastHeight=root?.clientHeight||stage?.clientHeight||852
   projection()
 }
 function ease(){
   tiltId=0
   if(!state||isPaused())return
   tilt=tilt*.76+target*.24
   if(Math.abs(tilt-target)<.001)tilt=target
   projection()
   if(tilt!==target)tiltId=requestAnimationFrame(ease)
 }
 function setTilt(nx){
   if(!state)return
   target=state.reducedMotion||power?0:between(nx)
   if(!tiltId&&target!==tilt&&!isPaused())tiltId=requestAnimationFrame(ease)
 }
 function make(s){
   const gate=node('div','cel-gate',root)
   const key=renderKey(s),scene=surface(s)
   gate.dataset.scene=scene;gate.dataset.set=theme(s)
   gate.style.backgroundImage='url("'+still(s)+'")'
   gate.style.visibility='hidden';gate.inert=true
   const air=node('div','cel-air',gate)
   const season=node('div','cel-season',gate)
   const actor=node('canvas','cel-cast',gate)
   actor.setAttribute('aria-hidden','true')
   const bg=mountAtmosphere(air,{...mood(s,true),lowPower:power})
   const props=mountHolidays(season,mood(s,true))
   let current=s,action,light,trace,glow,gone=false
   const reel=makeActor(actor,s,(track)=>{
      if(gone)return
      actor.style.filter=actorFilter({...mood(current),sleeping:track==='night'})
   })
   if(scene==='bed'){
     glow=node('div','cel-lamp-bloom',gate)
     light=clickable(gate,'cel-bed-switch','关灯',()=>{
       if(gone||gate.inert)return
       const on=!lamp(current)
       if(!current.reducedMotion&&!power&&trace.animate){
         stop(action)
         action=trace.animate([
           {transform:'rotate(0) translateY(0)'},{transform:'rotate(3deg) translateY(6px)',offset:.18},
           {transform:'rotate(-10deg) translateY(-1px)',offset:.37},
           {transform:'rotate(6deg)',offset:.54},{transform:'rotate(-3deg)',offset:.7},
           {transform:'rotate(1.8deg)',offset:.84},{transform:'rotate(0)'}],
           {duration:710,easing:'ease-out'})
       }
       options.onBedLamp?.(on)
     })
     trace=node('span','cel-pendant',light)
     trace.setAttribute('aria-hidden','true')
     for(const name of ['moon','lit']){
       const img=node('img','cel-charm-'+name,trace)
       img.src=assets('night/pull-'+name+'.webp')
       img.alt='';img.draggable=false
     }
   }
   if(scene==='room'&&options.onNavigate){
     clickable(gate,'cel-seat-target','坐到沙发上',()=>options.onNavigate('sofa'))
   }
   const initial=waitForCelLayers(bg,props,reel)
   const shot={gate,key,actor,scene,initial,
     apply(s,off){
       if(gone)return Promise.resolve()
       current=s
       gate.dataset.lamp=lamp(s)?'on':'off'
       gate.dataset.sleep=String(asleep(s))
       gate.classList.toggle('cel-quiet',off||s.reducedMotion||power)
       if(light){
          light.setAttribute('aria-label',lamp(s)?'关灯':'开灯')
          light.setAttribute('aria-pressed',String(lamp(s)))
          light.title=lamp(s)?'关灯':'开灯'
       }
       const config={...mood(s,off),lowPower:power}
       reel.update(s,off)
       actor.style.filter=actorFilter({...config,sleeping:asleep(s)||reel.stats().track==='night'})
       return Promise.all([bg.update(config),props.update(config)])
     },
     stats:()=>reel.stats(),
     destroy(){
        if(gone)return
        gone=true;stop(action)
        reel.destroy();bg.destroy();props.destroy();gate.remove()
     }
   }
   shot.apply(s,true)
   return shot
 }
 function resetMotion(){
   stop(curtain);stop(flight)
   curtain=flight=null
   if(glass)glass.style.opacity='0'
   if(live)live.gate.inert=false
 }
 function show(shot){
   const old=live
   live=shot;next=null
   shot.gate.style.visibility='visible';shot.gate.inert=false
   old?.destroy()
   root.dataset.scene=state.sceneMode;root.dataset.character=state.characterId
   root.dataset.ready='true'
   projection()
   const ready=shot.apply(state,isPaused())
   report('scene',state)
   return ready
 }
 async function change(shot,id){
   const [air,,cast]=await shot.initial
   if(id!==token||shot!==next)return false
   if(!air||!cast){
      root.dataset.ready='degraded'
      report('artError',{scene:shot.scene,air,cast})
   }
   if(!live||state.reducedMotion||power||isPaused()||!glass.animate){
      await show(shot);return true
   }
   // Use a short shutter between the two registered camera cuts. Neither limb
   // silhouettes nor furniture are stretched across the intervening space.
   glass.style.background=shot.scene==='bed'||state.minute>1139||state.minute<350?'#272f55':'#fff1da'
   const side=shot.scene==='sofa'?-1:live.scene==='bed'?-1:1
   live.gate.inert=true
   curtain=glass.animate([{opacity:0},{opacity:1}],{duration:158,fill:'forwards',easing:'ease-in'})
   await curtain.finished.catch(()=>{})
   if(id!==token||shot!==next)return false
   glass.style.opacity='1';stop(curtain)
   const settled=show(shot)
   flight=shot.gate.animate([{translate:8*side+'px 0'},{translate:'0px 0'}],{duration:390,easing:'cubic-bezier(.18,.77,.13,1)'})
   curtain=glass.animate([{opacity:1},{opacity:0}],{duration:283,fill:'forwards',easing:'ease-out'})
   const local=curtain
   await Promise.all([settled,curtain.finished.catch(()=>{})])
   if(local===curtain)resetMotion()
   return true
 }
 function applyState(s){
   if(!root)return
   state=s
   if(s.reducedMotion||power){tilt=target=0;projection()}
   const key=renderKey(s)
   if(next&&next.key!==key){
     ++token;next.destroy();next=null
     resetMotion()
   }
   if(next){
     next.apply(s,true)
     return
   }
   if(key===live?.key){
     if(root.dataset.ready==='pending')root.dataset.ready='true'
     root.dataset.scene=s.sceneMode
     boot=Promise.resolve(live.apply(s,isPaused())).then(()=>true)
     return
   }
   resetMotion()
   root.dataset.ready='pending'
   next=make(s)
   projection()
   boot=change(next,++token).catch(e=>{
     report('artError',{message:String(e)})
     if(root)root.dataset.ready='error'
     return false
   })
 }
 function resync(){
   if(live&&state&&live.key===renderKey(state))live.apply(state,isPaused())
   if(!isPaused())setTilt(target)
 }
 function mount(host,initial){
   if(root)destroy()
   styleOnce()
   stage=host
   root=node('div','cel-space')
   root.dataset.aimeuRenderer=rendererId
   stage.prepend(root)
   glass=node('div','cel-shutter',root)
   glass.setAttribute('aria-hidden','true')
   measure()
   observer=new ResizeObserver(measure);observer.observe(root)
   if('IntersectionObserver'in window){
     visibility=new IntersectionObserver(entries=>{
       open=entries[entries.length-1].isIntersecting
       resync()
     });visibility.observe(root)
   }
   document.addEventListener('visibilitychange',resync)
   window.addEventListener('pagehide',hide)
   window.addEventListener('pageshow',reveal)
   applyState(initial)
 }
 function hide(){dormant=true;resync()}
 function reveal(){dormant=false;resync()}
 function destroy(){
   ++token
   document.removeEventListener('visibilitychange',resync)
   window.removeEventListener('pagehide',hide)
   window.removeEventListener('pageshow',reveal)
   visibility?.disconnect();observer?.disconnect()
   cancelAnimationFrame(tiltId);tiltId=0;tilt=target=0
   resetMotion()
   next?.destroy();live?.destroy()
   root?.remove()
   next=live=state=root=glass=stage=observer=visibility=null
   dormant=pause=false;open=true
 }
 return {id:rendererId,mount,applyState,setTilt,destroy,
   setPaused(value){pause=!!value;resync()},
   setLowPower(value){power=!!value;if(state)applyState(state)},
   get ready(){return boot},
   inspect(){return live?.stats()||null}}
}

export function registerCelStage(host=window,options={}){
 const bridge=host.aimeuStageBridge
 if(!bridge||typeof host.registerStageRenderer!=='function')throw new Error('Aimeu Stage Bridge required')
 return host.registerStageRenderer(createCelRenderer({
   onBedLamp:value=>bridge.setBedLamp(value),
   onNavigate:sceneMode=>bridge.setState({sceneMode}),
   ...options
 }))
}
