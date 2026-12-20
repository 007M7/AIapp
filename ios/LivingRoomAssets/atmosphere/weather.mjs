import {clamp,mix,smooth} from './solar.mjs'

export const tau=2*Math.PI
const frac=x=>x-Math.floor(x)
const wrap=(x,r)=>x-Math.floor(x/r)*r
export const seed=(i,c=0)=>frac(Math.sin(i*17.338+c*78.622+113.7)*4354.231)
function canvas(w,h){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c
}
function droplet(){
 const tex=canvas(52,72)
 const p=tex.getContext('2d')
 p.translate(26,40)
 const shell=new Path2D('M-17 3 C-17 -7 -12 -19 -3 -25 C3 -30 17 -15 17 0 C18 13 10 19 -1 19 C-12 19 -17 13 -17 3Z')
 const shade=p.createLinearGradient(6,-24,-8,23)
 shade.addColorStop(0,'#1d385a88')
 shade.addColorStop(.25,'#10324a61')
 shade.addColorStop(.56,'#4481ac24')
 shade.addColorStop(.83,'#ebfcff78')
 shade.addColorStop(.91,'#ffffffad')
 shade.addColorStop(1,'#a0cbf04d')
 p.shadowColor='#17384966';p.shadowOffsetY=3;p.shadowOffsetX=1;p.shadowBlur=5
 p.fillStyle=shade;p.fill(shell);p.shadowColor='transparent'
 p.beginPath();p.moveTo(-12,-6);p.quadraticCurveTo(-7,-23,1,-21)
 p.strokeStyle='#ffffffda';p.lineCap='round';p.lineWidth=4;p.stroke()
 p.beginPath();p.arc(12,-4,1.65,0,tau);p.fillStyle='#ffffffcc';p.fill()
 return tex
}
function crystal(){
 const tex=canvas(64,64),p=tex.getContext('2d')
 p.translate(32,32)
 const glow=p.createRadialGradient(0,0,1,0,0,31)
 glow.addColorStop(0,'#ffffffd9');glow.addColorStop(.65,'#d9ecff5c');glow.addColorStop(1,'#dceaff00')
 p.fillStyle=glow;p.fillRect(-32,-32,64,64)
 p.strokeStyle='#fffdf6';p.lineWidth=2.6;p.lineCap='round';p.beginPath()
 for(let i=0;i<6;i++){
  p.moveTo(0,0);p.lineTo(0,-25)
  p.moveTo(-7,-20);p.lineTo(0,-14);p.lineTo(7,-20)
  p.rotate(tau/6)
 }
 p.stroke()
 return tex
}
function softSnow(){
 const pearl=canvas(36,36),q=pearl.getContext('2d')
 const bokeh=q.createRadialGradient(18,18,0,18,18,18)
 bokeh.addColorStop(0,'#fff');bokeh.addColorStop(.52,'#ffffffea');bokeh.addColorStop(.75,'#fbf9fdad');bokeh.addColorStop(1,'#d6eefe00')
 q.fillStyle=bokeh;q.fillRect(0,0,36,36)
 return pearl
}
const dropSeeds=Array.from({length:256},(_,i)=>Array.from({length:8},(_,j)=>seed(i+519,j)))
export function makePrecipitation(W,H,lowPower=false){
 const scale=clamp(Math.sqrt(W*H/520000),.44,1.1)*(lowPower?.66:1)
 let bead,flake,pearl
 function rain(p,s,t,fade=1){
  const q=s.rain
  if(!q||fade<=0)return
  p.save()
  const n=Math.min(dropSeeds.length-136,Math.round(scale*q*64))
  const gust=s.wind*(.87+.095*Math.sin(.73*t)+.14*Math.sin(.346*t))
  p.lineCap='round'
  for(let k=0;k<3;k++){
   const rate=360+366*k+q*220
   const slant=gust*(.29+.11*k),len=24+12*k+13*q
   p.lineWidth=[1.55,2.1,2.85][k]
   p.strokeStyle=['#daf1ff','#deeeff','#fbfcff'][k]
   p.globalAlpha=(.135+.123*k)*(.92+q*.19)*fade
   p.beginPath()
   for(let i=0;i<n;i++){
    const [a,b,c,d,e,f]=dropSeeds[i+68*k]
    const h=len*(.5+c*.72)
    const y=wrap(b*H+(1+.24*d)*rate*t,H+len*1.8)-len
    const x=wrap(a*W+(y+.7*H*e)*slant+f*t*38,W+126)-63
    p.moveTo(x,y);p.lineTo(x+h*slant,y+h)
   }
   p.stroke()
  }
  p.restore()
 }
 function snow(p,s,t,fade=1){
  if(s.snow<=0||fade<=0)return
  pearl??=softSnow()
  const count=Math.min(dropSeeds.length,Math.round(173*scale*s.snow))
  p.save()
  for(let i=0;i<count;i++){
   const [a,b,c,d,e,f,g,h]=dropSeeds[i]
   const z=c*c
   const x=wrap(W*a+t*(15+79*s.wind)*(1+z)+Math.sin(.63*t+e*tau)*(16+28*f)+Math.sin(1.7*t+d*tau)*7,W+58)-29
   const y=wrap(H*b+(34+94*z)*(1+.23*d)*t+Math.cos(t*.9+f*tau)*9,H+65)-30
   const r=2.7+z*(5.4+g*4.2)
   const flicker=.68+.17*Math.sin(t*.85+tau*d)+.14*Math.cos(t*1.5+tau*h)
   p.globalAlpha=clamp((.51+.6*z)*flicker)*fade
   if(z>.73&&h>.71){
    flake??=crystal()
    p.save();p.translate(x,y);p.rotate(d*tau+.43*t)
    p.drawImage(flake,-r,-r,2*r,2*r);p.restore()
   }else p.drawImage(pearl,x-r,y-r,2*r,2*r)
  }
  p.restore()
 }
 function glass(p,wet,t,s,fade=1){
  if(wet<.01||fade<=0)return
  bead??=droplet()
  p.save()
  const n=Math.min(dropSeeds.length,Math.round(scale*(92+120*wet)))
  p.lineCap='round'
  for(let i=0;i<n;i++){
   const [a,b,c,d,e,f,g,h]=dropSeeds[i]
   const run=i%8===0&&wet>.12
   const phase=frac(a+t*(.033+.06*f)*(run?1.35:.6))
   const appear=smooth(0,.13,phase)*smooth(1,.82,phase)
   const progress=run?smooth(.17,.26+.12*f,phase)*.34+smooth(.34,.64,phase)*.48+smooth(.65,.9,phase)*.18:0
   const delta=progress*(140+246*d)*wet
   const baseX=c*W
   const y=b*H+delta
   if(y>H+30)continue
   const pathY=y=>baseX+Math.sin(y*.064+tau*g)*1.32+Math.sin(y*.022)*2.5
   const x=pathY(y)
   const r=(run?6.8+4*g:1.4+4.6*e*e)*(.72+.33*wet)*(.4+.53*appear+.14*progress)
   const k=clamp((.23+.62*h)*wet*1.48*appear)*fade
   if(r<.85||k<.03)continue
   if(delta>5){
    const length=Math.min(111+35*h,delta)
    p.beginPath()
    for(let j=0;j<9;j++){const v=y-length*(1-j/8);p.lineTo(pathY(v),v)}
    p.globalAlpha=k*.12;p.strokeStyle='#284355';p.lineWidth=Math.max(1.2,r*.65);p.stroke()
    p.globalAlpha=k*.32;p.strokeStyle='#e6faff';p.lineWidth=Math.max(.8,r*.26);p.stroke()
    p.globalAlpha=k*.51
    p.drawImage(bead,pathY(y-length*.69)-r*.59,y-length*.69-r*.89,r*1.18,r*1.6)
   }
   p.globalAlpha=k*(.87+.11*s.day)
   p.drawImage(bead,x-r*1.52,y-r*2.27,r*3.04,r*4.17)
  }
  p.restore()
 }
 function destroy(){
  for(const tex of [bead,flake,pearl])if(tex)tex.width=tex.height=1
  bead=flake=pearl=null
 }
 return {rain,snow,glass,destroy}
}
