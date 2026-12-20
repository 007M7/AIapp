// Civil time -> solar time -> shared practical / sky control values, all portable to WKWebView.
export const WEATHER=Object.freeze({
  sun:'晴朗', cloud:'多云', overcast:'阴天', mist:'薄雾',
  rain:'小雨', pour:'大雨', storm:'雷雨', snow:'飘雪'
})
const curves=Object.freeze({
  // direct sky, cloud cover, air opacity, rain flow, snowfall, wind, warmth, neutral sky
  sun:       [1,    .11,.01,0,   0,  .14,.02,0],
  cloud:     [.54,  .58,.13,0,   0,  .33,.04,.18],
  overcast:  [0,    .97,.36,0,   0,  .35,0,  .68],
  mist:      [0,    .69,.96,0,   0,  .08,.09,.49],
  rain:      [0,    .92,.45,.43, 0,  .24,0,  .77],
  pour:      [0,    1,  .64,.84, 0,  .65,0,  .86],
  storm:     [0,    1,  .73,1,   0,  .92,0, 1],
  snow:      [0,    .88,.46,0,   1,  .29,.03,.36]
})
const fallback=Object.freeze({clear:'sun',cloudy:'cloud',fog:'mist',heavy:'pour',shower:'rain',drizzle:'rain',thunderstorm:'storm'})
export const mix=(a,b,w)=>a+(b-a)*w
export const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x))
export const smooth=(a,b,x)=>{const k=clamp((x-a)/(b-a));return k*k*(3-2*k)}
const number=(n,d)=>Number.isFinite(n)?n:d
const mod=(n,d)=>(n%d+d)%d
export function conditions(options={}){
  const scene=['bed','sofa'].includes(options.scene)?options.scene:'room'
  const theme=options.theme==='bay'?'bay':'whale'
  const input=options.weather
  const weather=typeof input==='string'&&Object.hasOwn(WEATHER,input)?input:
    (typeof input==='string'&&Object.hasOwn(fallback,input)?fallback[input]:'cloud')
  const [sun,cloud,air,rain,snow,wind,peach,grey]=curves[weather]
  const now=new Date()
  const hour=mod(number(options.hour,now.getHours()+now.getMinutes()/60),24)
  const rise=clamp(number(options.sunrise,6),.25,21)
  const set=clamp(number(options.sunset,18),rise+.5,23.75)
  // The opposite half of the orbit includes the local midnight, so this is periodic.
  const span=set-rise,q=mod(hour-rise,24)
  const clock=q<=span?6+12*q/span:mod(18+12*(q-span)/(24-span),24)
  const distance=Math.min(clock-6,18-clock)
  const day=smooth(-1.29,1.21,distance)
  const gold=smooth(-1.25,.14,distance)*smooth(2.71,.58,distance)
  const direct=sun*smooth(.02,2.02,distance)
  // Keep sunset colour in the sky. The hard directional lamp passes must fall
  // away completely when cloud cover removes the solar disc.
  const twilight=gold*sun
  const moon=smooth(-.72,-2.12,distance)*sun
  const glare=sun*smooth(-.26,.51,distance)
  const direction=number(options.windDirection,1)<0?-1:1
  const breeze=direction*clamp(number(options.wind,wind),0,1.2)
  const intensity=clamp(number(options.intensity,1))
  const lamp=options.lamp===true
  const reduced=options.reduced===true||options.reducedMotion===true
  const lowPower=options.lowPower===true
  const paused=options.paused===true
  return {scene,theme,weather,clock,hour,lamp,reduced,paused,lowPower,day,gold,direct,twilight,
    morning:clock<=12,moon,glare,sun,cloud,air,rain:rain*intensity,snow:snow*intensity,
    wind:breeze,peach,grey,storm:weather==='storm',sleeping:options.sleeping===true}
}
export function actorFilter(options){
  const s=conditions(options)
  const k=1-s.day
  if(s.scene==='bed'){
    // The recumbent pass already has moonlight and fabric bounce baked in.
    if(s.sleeping)return s.day<.005?'none':'brightness('+(1+.11*s.day).toFixed(3)+')'
    const value=1+.052*s.day-(s.lamp?0:.20)*(.76+.24*k)-s.grey*.02
    return Math.abs(1-value)<.002?'none':'brightness('+value.toFixed(3)+')'
  }
  const level=1-(s.lamp?.16:.259)*k-.084*s.grey+.015*s.snow-.028*s.twilight
  const chroma=1-.124*s.grey-.047*k
  const warm=.106*s.twilight+.038*(s.lamp?k:0)
  if(level>.999&&chroma>.999&&warm<.001)return 'none'
  return 'brightness('+level.toFixed(3)+') saturate('+chroma.toFixed(3)+')'+(warm>.001?' sepia('+warm.toFixed(3)+')':'')
}

export function daylightKey(world){
  const s=world
  const d=s.scene==='sofa'?'sofa':s.theme==='whale'?'room':'bay'
  const path=k=>'baked/'+d+'/'+k+'.webp'
  const base=s.scene==='room'?'../cel/'+s.theme+'/Phone'+(s.lamp?'-lit':'')+'.webp':'../moments/sofa/hero/set.webp'
  if(s.scene==='bed'){
    const lit=s.lamp?'lit':'moon'
    return [
      ['../night/'+lit+'.webp',1],
      ['baked/bed/day.webp',(.79+.21*s.sun)*s.day],
      ['baked/bed/sun.webp',(.59*s.direct+.58*s.twilight)*s.day]
    ].filter(a=>a[1]>.001)
  }
  const night=s.lamp?'blue-lit':'blue'
  const still=s.lamp?'still-lit':'still'
  // The following are *weights*, rather than source-over opacities.
  const gold=s.twilight
  const day=s.day*(1-gold)
  const evening=(1-s.day)*(1-gold)
  const sun=day*s.sun
  const lamp=s.lamp?(gold+(day-sun))*(.81+.19*(1-s.day)):0
  const levels=[
    [base,sun],
    [path('diffuse'),day-sun],
    [path(s.morning?'dawn':'dusk'),gold],
    [path(still),evening*(1-s.sun)],
    [path(night),evening*s.sun]
  ].filter(a=>a[1]>.001)
  // Convert to normal source-over from back to front so midpoints retain contrast.
  let coverage=0
  for(const entry of levels){coverage+=entry[1];entry[1]/=coverage}
  const practical=s.scene==='sofa'&&s.lamp?(.39+.25*(1-s.day)):lamp
  if(practical>.002)levels.push([path('light'),clamp(practical)])
  return levels
}
