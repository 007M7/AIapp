// All positions are in the original 393 × 852 optical gate, including contact shadows.
export const ART={width:393,height:852,frameRate:24}
const FRAME_URL = new URL('../', import.meta.url)
export const assets = file => new URL(file,FRAME_URL).href
export const surface = state => state.sceneMode==='sleep'?'bed':state.sceneMode
export const theme = state => state.characterId==='xiaojing'&&state.roomSet!=='bay'?'whale':'bay'
export const lamp = state => surface(state)==='bed'?Boolean(state.bedLampOn):Boolean(state.roomLampOn)
// Lights-off sleep animation is disabled for v1 pending art review; bedroom keeps the verified bed pose.
export const asleep = () => false
export const mapping = Object.freeze({clear:'sun',cloudy:'cloud',overcast:'overcast',fog:'mist',drizzle:'rain',rain:'pour',storm:'storm',snow:'snow'})
export const renderKey = s => [s.characterId,theme(s),surface(s)].join('/')
export const mood = (s,paused=false) => ({
 scene:surface(s), theme:theme(s), weather:mapping[s.weather]||'sun',
 hour:s.minute/60, lamp:lamp(s), festival:s.holiday==='christmas'?'none':s.holiday,
 sleeping:asleep(s), reduced:!!s.reducedMotion, paused:!!paused,
 year:new Date().getFullYear()+(new Date().getMonth()===11?1:0)
})
export function still(s){
 if(s.sceneMode==='room')return assets('cel/'+theme(s)+'/Phone'+(s.roomLampOn?'-lit':'')+'.webp')
 if(s.sceneMode==='sofa')return assets('moments/sofa/hero/set.webp')
 return assets('night/'+(lamp(s)?'lit':'moon')+'.webp')
}
// A sleeping sequence has a one-time entrance and a periodic tail. The final entrance
// sample *is* frame zero of the breathing cycle. A reversal never restarts the clip.
export function film(s){
 const x=s.characterId==='xiaojing', scene=surface(s)
 const seat=scene==='sofa'?192:216
 const cut=x?56:47, total=scene==='room'?144:seat*(x?2:1)
 const place=x?(scene==='room'?[6.5,274,380]:[0,220,393]):
   (scene==='room'?[196.5,625.875,292]:scene==='sofa'?[187,530,292]:[172,527,276])
 const box=x?place:[place[0]-place[2]/2,place[1]-place[2]*650/768,place[2]]
 function sample(track,i){
   let part,area=box,n=i
   if(track==='night'){part='night/'+s.characterId;area=[0,220,393]}
   else if(!x)part='meu/'+scene
   else if(scene==='room')part='media/express'
   else { part='moments/'+scene+'/hero'+(i>=seat?'/rest':'');n=i%seat }
   return {i,track,area,src:assets(part+'/'+String(n).padStart(3,'0')+'.webp')}
 }
 return {scene,cut,total,ground:x&&scene==='room',sample,still:scene==='sofa'?(x?58:72):0}
}
export function nextFrame(track,i,down,reel){
 if(down){
  if(track!=='night')return ['night',0]
  return ['night',i>=reel.cut+143?reel.cut:i+1]
 }
 if(track==='night'){
  if(i>reel.cut)return ['night',reel.cut]
  return i===0?['day',0]:['night',i-1]
 }
 return ['day',(i+1)%reel.total]
}
export function camera(width,height,tx,scene) {
 const fit=Math.max(width/393,height/852)
 // An optical guard band covers the furthest yaw without shifting touch coordinates.
 const scale=Math.max(fit,width/379)
 const room=scene==='room', anchor=room?.50:scene==='sofa'?.50:.53
 const roomY=room?.479:scene==='sofa'?.497:.517
 let x=(width-393*scale)*anchor
 x=Math.max(width-393*scale,Math.min(0,x))
 const y=Math.min(0,Math.max(height-852*scale,(height-852*scale)*roomY))
 const push=Math.min(Math.max(0,-x),Math.max(0,393*scale-width+x),9*scale)
 return {scale,x:x+Math.max(-1,Math.min(1,tx))*push,y}
}
