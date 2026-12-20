import {mix,clamp,smooth} from './solar.mjs'
import {tau,seed,makePrecipitation} from './weather.mjs'
const gradient=(a,b,k)=>a.map((x,i)=>Math.round(mix(x,b[i],clamp(k))))
const rgb=a=>'rgb('+a.join(',')+')'
const tone=(a,b,k)=>rgb(gradient(a,b,k))
const points=Array.from({length:175},(_,i)=>Array.from({length:5},(_,j)=>seed(i+345,j)))
export const viewports={
 room:{x:0,y:0,w:495,h:1098,skyline:595,waterline:838,seaCut:616,folder:'room'},
 bed:{x:0,y:108,w:738,h:870,skyline:694,folder:'bed'},
 sofa:{x:1050,y:129,w:129,h:1071,skyline:917,waterline:911,seaCut:864,folder:'sofa'}
}
export function skyFiles(scene,s){
 const list=['window.png','coast.webp','cloud.webp']
 if(!s||s.air>.025)list.push('mist.png')
 if(scene!=='bed')list.push('water.png')
 if(scene==='room')list.push('boat.webp')
 if(scene==='room'&&(!s||s.snow))list.push('frost.png')
 return list.map(f=>'baked/'+scene+'/'+f)
}
function surface(w,h,scale=1){
 const c=document.createElement('canvas')
 c.width=Math.round(w*scale);c.height=Math.round(h*scale)
 if(scale!==1)c.getContext('2d').scale(c.width/w,c.height/h)
 return c
}
function grade(image,multiply,screen,scale){
 const {width:w,height:h}=image
 const c=surface(w,h,scale),p=c.getContext('2d')
 p.drawImage(image,0,0)
 p.globalCompositeOperation='multiply';p.fillStyle=rgb(multiply);p.fillRect(0,0,w,h)
 p.globalCompositeOperation='screen';p.fillStyle=rgb(screen);p.fillRect(0,0,w,h)
 p.globalCompositeOperation='destination-in';p.drawImage(image,0,0)
 return c
}
function wash(target,mask,colour,scale){
 const c=surface(mask.width,mask.height,scale),p=c.getContext('2d')
 p.drawImage(mask,0,0)
 p.globalCompositeOperation='source-in';p.fillStyle=colour;p.fillRect(0,0,mask.width,mask.height)
 target.drawImage(c,0,0,mask.width,mask.height)
 c.width=c.height=1
}
function colors(s){
 const room=s.scene==='room', bed=s.scene==='bed'
 const clear=1-s.grey, warm=s.twilight+.14*s.gold*(1-s.sun)
 const soft=s.snow*.33+s.air*(s.weather==='mist'?.68:.14)
 const sky=(a,b,dawn,dusk)=>{
   let base=gradient(a,b,s.day)
   base=gradient(base,s.morning?dawn:dusk,warm)
   const grey=gradient([167,181,194],[80,100,136],s.rain*s.rain)
   base=gradient(base,gradient([36,48,83],grey,s.day),s.grey*.92)
   base=gradient(base,gradient([102,120,166],[236,245,249],s.day),soft)
   return base
 }
 const zenith=sky([29,49,105],room?[109,177,236]:[99,162,226],[164,168,225],[113,105,184])
 const shelf=sky([74,95,173], [166,215,250],[249,199,192],[232,148,166])
 const horizon=sky([185,131,172],[227,246,248],[255,229,175],[255,192,124])
 const cold=gradient([99,132,189],[126,139,184],1-clear)
 const sun=mix(.5,1,s.sun)
 function factor(night,day,under){
   let color=gradient(night,day,s.day)
   color=gradient(color,s.morning?[252,188,181]:[251,164,156],warm*.84)
   return gradient(color,gradient(cold,under,s.day),s.grey*.76)
 }
 const coast=factor([61,77,137],[255,255,255],[96,125,160])
 const fog=gradient(gradient([77,95,140],[175,196,217],s.day),gradient([139,143,183],[243,248,253],s.day),soft)
 const lower=gradient([18,21,54],[0,0,0],s.day)
 const scatter=gradient(gradient(lower,[73,45,78],warm*.68),gradient([32,31,59],[39,59,74],s.day),s.grey*.58)
 const cloud=bed?gradient([213,219,245],[240,251,255],s.day):factor([53,63,102],[255,255,255],[132,144,161])
 const head=bed?gradient([10,16,25],gradient([206,229,244],[95,116,139],s.grey),s.day):gradient(scatter,[42,42,57],1-sun)
 return {zenith,shelf,horizon,coast,fog,scatter,cloud,head}
}
function background(s,bounds,pal,scale){
 const {w,h,skyline}=bounds
 const c=surface(w,h,scale),p=c.getContext('2d')
 const ramp=p.createLinearGradient(0,-10,0,skyline+44)
 ramp.addColorStop(0,rgb(pal.zenith))
 ramp.addColorStop(.56,rgb(pal.shelf))
 ramp.addColorStop(1,rgb(pal.horizon))
 p.fillStyle=ramp;p.fillRect(0,0,w,h)
 if(s.lowPower)return c
 const h0=Math.min(h,skyline+30)
 const grain=surface(81,81),q=grain.getContext('2d'),v=q.createImageData(81,81)
 for(let i=0;i<81*81;i++){
  let value=seed(i,81)*255
  v.data.set([value,value,value,7],i*4)
 }
 q.putImageData(v,0,0)
 p.fillStyle=p.createPattern(grain,'repeat');p.fillRect(0,0,w,h0)
 p.fillStyle='#000'
 grain.width=grain.height=1
 return c
}
function flare(ctx,x,y,r,tone,a){
 if(a<.005)return
 const g=ctx.createRadialGradient(x,y,0,x,y,r)
 // Transparent black in a radial gradient puts a dark ring around a bright sun.
 g.addColorStop(0,tone);g.addColorStop(1,tone+'00')
 ctx.globalAlpha=clamp(a);ctx.fillStyle=g
 ctx.fillRect(x-r,y-r,2*r,2*r)
 ctx.globalAlpha=1
}
function glimmer(p,x,y,r){
 p.beginPath()
 p.moveTo(x,y-r*1.48)
 p.quadraticCurveTo(x+.12*r,y-.14*r,x+r,y)
 p.quadraticCurveTo(x+.14*r,y+.13*r,x,y+r*1.5)
 p.quadraticCurveTo(x-.13*r,y+.12*r,x-r,y)
 p.quadraticCurveTo(x-.13*r,y-.11*r,x,y-r*1.48)
 p.fill()
}
function globes(p,s,view,t,fade){
 const {skyline:height,w}=view
 const bed=s.scene==='bed'
 const v=s.moon>.01
 if(v){
   p.fillStyle='#fff7db'
   for(let i=0;i<(s.lowPower?24:47);i++){
    const [a,b,c,d,e]=points[i]
    const x=w*a,y=height*b
    const r=(bed?4.52:3.43)*(.37+c*c)
    p.globalAlpha=(.65+.21*Math.cos(t*(1.08+e)+tau*d)+.08*Math.cos(t*1.5+tau*c))*s.moon*fade
    if((i%7)===2)glimmer(p,x,y,r*1.62)
    else{p.beginPath();p.arc(x,y,r*.52,0,tau);p.fill()}
   }
   p.globalAlpha=1
 }
 const alpha=(v?s.moon:s.glare)*fade
 const phase=clamp(v?((s.clock+6)%24)/12:(s.clock-6)/12)
 const x=bed?mix(613,117,phase):w*mix(.87,.11,phase)
 const y=(height-40)*(1-(bed?.785:.88)*Math.sin(phase*Math.PI))
 if(alpha>.005&&s.scene!=='sofa'){
  const r=bed?(v?81:58):v?40:32
  flare(p,x,y,5*r,'#ffdfab',alpha*(v?.29:.38))
  flare(p,x,y,2.65*r,'#ffeaac',alpha*.27)
  p.fillStyle=v?'#fff2c1':'#fffbe4'
  p.globalAlpha=alpha
  p.beginPath()
  if(v){
   const a=-.59,cut=1.12*r,shift=.6*r
   const outer=Math.acos((r*r+shift*shift-cut*cut)/(2*r*shift))
   const inner=Math.acos((cut*cut+shift*shift-r*r)/(2*cut*shift))
   p.arc(x,y,r,a+outer,a+tau-outer)
   p.arc(x+Math.cos(a)*shift,y+Math.sin(a)*shift,cut,a+Math.PI+inner,a+Math.PI-inner,true)
  }else p.arc(x,y,r,0,tau)
  p.fill()
  p.globalAlpha=1
 }
 return x
}
const cloudBank=(p,base,w,h,t,s)=>{
 const wind=s.wind
 const drift=Math.sin(t*.069*wind)*157
 const y=Math.sin(t*.09)*4,span=w+480
 const cover=clamp((s.cloud-.12)/.72)
 p.save()
 if(cover>.01&&s.scene!=='bed'){
  if(!s.lowPower){
   p.globalAlpha=cover*.48
   p.drawImage(base,-373+drift*.51,-h*.117,span*1.3,h*1.14)
  }
  p.globalAlpha=cover*.68
  p.drawImage(base,-285+drift*.7,-h*.21,span*1.1,h*.95)
 }else if(cover>.01){
  p.globalAlpha=cover*.36
  p.drawImage(base,-530+drift*.53,-h*.318,span*1.64,h*1.23)
 }
 p.globalAlpha=(.89+.11*s.sun)*(1-.5*s.air)*(s.scene==='bed'?1-.58*s.grey:1)
 p.drawImage(base,-240+drift,y,span,h)
 p.restore()
}
function flash(p,s,t,v,fade){
 if(s.reduced||!s.storm||!s.rain||fade<=0)return
 const phase=(t+2.76)%11.92
 if(phase>2)return
 const amp=Math.sin(phase*Math.PI/2)**2*fade*s.rain
 const x=v.w*.65,y=v.skyline*.35
 flare(p,x,y,242,'#dce7ff',amp*.26)
 p.strokeStyle='#e6f2ff';p.lineWidth=2.1
 p.globalAlpha=.32*amp
 p.beginPath();p.moveTo(x,y-56)
 for(const [dx,dy] of [[-13,-15],[-48,1],[-21,-2],[-54,26],[-65,53],[-75,60],[-91,92]])p.lineTo(x+dx,y+dy)
 p.stroke()
 p.globalAlpha=1
}
// The far sea extends beyond the ridge in the original projection. Its upper
// strip lies at rows 584..601 (room) and 840..843 (sofa), separated from real
// channels below. Use the exact water matte so the lighthouse and hills survive.
export function trimSeaAboveRidge(p,mask,view){
 if(!view.seaCut)return
 const {w,seaCut}=view
 p.save();p.globalAlpha=1
 p.globalCompositeOperation='destination-out'
 p.drawImage(mask,0,0,w,seaCut,0,0,w,seaCut)
 p.restore()
}
function headland(coast,s,files,pal,scale){
 const c=grade(coast,pal.coast,pal.scatter,scale),p=c.getContext('2d')
 p.globalCompositeOperation='source-over'
 if(s.snow&&files.frost){
  p.globalAlpha=s.snow*.88
  wash(p,files.frost,tone([183,207,248],[255,255,250],s.day),scale)
 }
 if(s.air>.025){
  p.globalAlpha=clamp(s.air*1.03)
  wash(p,files.mist,rgb(pal.fog),scale)
 }
 trimSeaAboveRidge(p,files.water,viewports[s.scene])
 return c
}
function mistTexture(pal){
 const tex=surface(192,48),p=tex.getContext('2d')
 p.scale(1,.25)
 const g=p.createRadialGradient(96,96,0,96,96,96)
 g.addColorStop(0,rgb(pal.fog));g.addColorStop(1,'rgba('+pal.fog.join(',')+',0)')
 p.fillStyle=g;p.fillRect(0,0,192,192)
 return tex
}
function fogBank(p,s,w,h,t,veil){
 const weight=s.air*s.air
 p.save()
 for(let i=0;i<3;i++){
  const y=h*(.63+i*.21)+12*Math.sin(i+t*.32)
  const x=w*(.27+.28*i)+w*.58*Math.sin(t*.25+i*2.09)
  p.globalAlpha=weight*(.23+i*.084)
  p.drawImage(veil,x-w*1.13,y-w*.2,w*2.26,w*.4)
 }
 p.restore()
}
function waves(ctx,water,mask,settings,t,view,sunX,fade){
 const {w,h,waterline}=view,s=settings
 const p=water.getContext('2d')
 p.clearRect(0,0,w,h-waterline)
 p.save();p.translate(0,-waterline)
 const gold=s.twilight
 const night=1-s.day
 p.lineCap='round'
 p.strokeStyle=tone([171,204,255],[251,255,248],s.day)
 const length=h-waterline
 const strength=.37+.55*s.sun+.1*s.day
 const budget=(s.lowPower?.6:1)*(s.scene==='sofa'?.4:1)
 for(let i=0;i<96*budget;i++){
  const [a,b,c,d,e]=points[i]
  const dx=t*3.73*s.wind+8*Math.sin(t*1.12+e*tau)
  const x=(a*w+dx+w)%w,y=waterline+b*length+1.7*Math.sin(d*tau+t*1.67)
  const z=.85+Math.sin(d*tau+t*(1+c))*.36
  const span=z*(4+c*20)
  const twinkle=.52+.47*Math.cos(e*tau+t*(1.8+d))
  p.globalAlpha=clamp((twinkle**3)*strength*(.49+.32*c))
  p.lineWidth=(.26+b)*2+1.17
  p.beginPath();p.moveTo(x,y);p.quadraticCurveTo(x+span*.45,y-2*b,x+span,y);p.stroke()
 }
 if(gold>.015||night>.32||s.sun>.26){
  p.strokeStyle=tone([199,226,255],[255,220,129],s.day)
  const light=(.063+.15*s.sun+gold*.54+.37*night)*(.1+.9*s.sun)
  for(let i=0;i<48*budget;i++){
   const [a,b,c,d,e]=points[i]
   const y=waterline+d*length+2.2*Math.sin(t*.9+b*tau),cx=sunX+(a-.5)*(49+108*d)+8*Math.cos(t+b*tau)
   const w=(5+12*e+33*c*d)*(.76+.31*Math.cos(t*1.5+d*tau))
   p.globalAlpha=clamp(light*(.69+.31*Math.sin(t*1.74+c*tau)))*fade
   p.lineWidth=1.2+3.1*e
   p.beginPath();p.moveTo(cx-w*.5,y);p.lineTo(cx+w*.5,y);p.stroke()
  }
 }
 if(s.rain>.01){
  p.strokeStyle='#effbff';p.lineWidth=1.45
  for(let i=24;i<24+54*s.rain*budget;i++){
   const [a,b,c,d,e]=points[i]
   const q=(d+t*(1.1+e*.81))%1
   p.globalAlpha=.52*(1-q)*s.rain*fade
   p.beginPath();p.ellipse(a*w,waterline+b*length,1+q*(9+11*c),.5+q*(2+3*c),0,0,tau);p.stroke()
  }
 }
 p.restore()
 p.globalCompositeOperation='destination-in';p.drawImage(mask,0,-waterline);p.globalCompositeOperation='source-over'
 ctx.drawImage(water,0,waterline,w,h-waterline)
}
function sailboat(p,s,t,boat){
 const x=186+Math.sin(t*.148)*14+14*Math.sin(.057*t)+s.wind*6
 const speed=.94+.85*Math.abs(s.wind)
 const y=1009+Math.sin(t*1.88*speed)*1.2+Math.sin(t*1.07*speed)*1.7
 const angle=(Math.sin(t*1.17*speed)*.017+Math.cos(t*.96*speed)*.011)*(.85+Math.abs(s.wind))
 p.save();p.translate(x,y);p.rotate(angle)
 p.globalAlpha=.23*(1-s.air*.45);p.fillStyle='#0d3855'
 p.beginPath();p.ellipse(0,6,52,4,0,0,tau);p.fill()
 p.globalAlpha=1-.59*s.air
 p.drawImage(boat,-78,-154)
 p.globalAlpha=(.23+.26*s.day)*(.78+.18*Math.cos(t*1.96));p.fillStyle='#fafefc'
 p.fillRect(-48,7,65,1.7);p.fillRect(27,6,34,2)
 p.restore()
}
function beacon(p,s,t){
 const night=1-s.day
 if(night<.04&&s.air<.23)return
 const x=200,y=544
 const turn=.66+.34*Math.cos(.62*t)
 const f=.9-.65*s.day
 const strength=clamp(.91*night+.6*s.air)*turn
 if(night+s.air>.46){
  p.save();p.translate(x,y);p.rotate(-.09+.047*Math.sin(.5*t))
  const grad=p.createLinearGradient(0,0,234,0)
  grad.addColorStop(0,'#ffe09c');grad.addColorStop(1,'#ffe09c00')
  p.fillStyle=grad
  p.globalAlpha=clamp(.27*strength)
  const d=233*Math.cos(.31*t)
  p.scale(d/233,1)
  p.beginPath();p.moveTo(0,-4);p.lineTo(235,-34);p.lineTo(235,35);p.lineTo(0,4);p.closePath();p.fill()
  p.restore()
 }
 flare(p,x,y,75,'#ffe5af',strength*.73)
 flare(p,x,y,24,'#fff4c4',strength*f)
 p.save()
 p.fillStyle='#ffe8a7';p.globalAlpha=clamp(strength*1.26)
 for(const dx of [-16,-7,2,11])p.fillRect(x+dx,y-11,5.55,21)
 p.restore()
}

export function makeSky(canvas,s,source){
 const view=viewports[s.scene]
 const {w,h}=view
 const file=f=>source.get('baked/'+s.scene+'/'+f)
 const bed=s.scene==='bed'
 const p=canvas.getContext('2d',{alpha:true})
 const files={
  cloud:file('cloud.webp'),window:file('window.png'),lamps:file('coast.webp'),mist:file('mist.png'),
  frost:file('frost.png'),boat:file('boat.webp'),water:file('water.png')
 }
 const scale=Math.min(canvas.width/w,canvas.height/h)
 const water=files.water?surface(w,h-view.waterline,scale):null
 const weather=makePrecipitation(w,h,s.lowPower)
 const pal=colors(s)
 const bg=background(s,view,pal,scale)
 const cirrus=grade(files.cloud,pal.cloud,pal.head,scale)
 const land=headland(files.lamps,s,files,pal,scale)
 const boat=files.boat?grade(files.boat,pal.coast,pal.scatter):null
 const veil=s.air>=.14?mistTexture(pal):null
 const buffers=[water,bg,cirrus,land,boat,veil].filter(Boolean)
 const aperture=files.window,sea=files.water
 // Every particle, reflection and glow is projected inside the very same three-dimensional
 // aperture. Nothing can jump to the wallpaper, curtain ties, pillow or window mullions.
 function frame(t,wet=s.rain,fade=1){
  p.setTransform(canvas.width/w,0,0,canvas.height/h,0,0)
  p.globalCompositeOperation='source-over';p.globalAlpha=1
  p.clearRect(0,0,w,h)
  p.drawImage(bg,0,0,w,h)
  const sunX=globes(p,s,view,t,fade)
  cloudBank(p,cirrus,w,h,t,s)
  flash(p,s,t,view,fade)
  p.drawImage(land,0,0,w,h)
  if(!bed)waves(p,water,sea,s,t,view,sunX,fade)
  if(boat){
    beacon(p,s,t)
    sailboat(p,s,t,boat)
  }
  if(veil)fogBank(p,s,w,h,t,veil)
  weather.rain(p,s,t,fade);weather.snow(p,s,t,fade)
  weather.glass(p,wet,t,s,s.rain?fade:1)
  p.globalCompositeOperation='destination-in';p.drawImage(aperture,0,0);p.globalCompositeOperation='source-over'
 }
 function destroy(){
  for(const buffer of buffers)buffer.width=buffer.height=1
  weather.destroy()
 }
 return {frame,destroy}
}
