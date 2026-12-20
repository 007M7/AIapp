/*
 * RoomV2 — seasonal object layer. No requests for dates, location or account data.
 * The 393 × 852 projection is shared with the room, not the device viewport.
 * These furniture and hanging props live under the character and above weather.
 */
const festivals = new Set(['newyear','eve','spring','lantern'])
const scenes = new Set(['room','sofa','bed','sleep'])
const newMoons = new Map([
  [2024,210],[2025,129],[2026,217],[2027,206],[2028,126],[2029,213],
  [2030,203],[2031,123],[2032,211],[2033,131],[2034,219],[2035,208],
  [2036,128],[2037,215],[2038,204],[2039,124],[2040,212]
])
// Civil dates in the device's time zone. The table above wins over ICU differences.
// https://www.hko.gov.hk/en/gts/time/conversion.htm  2027-02-06 = day 1.
function realDate(value) {
  if(typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value)){
    const d=new Date(value+'T12:00:00')
    if(d.getMonth()+1===Number(value.slice(5,7)) && d.getDate()===Number(value.slice(8)))return d
  }else if(value instanceof Date || Object.prototype.toString.call(value)==='[object Date]'){
    if(Number.isFinite(value.getTime()))return value
  }
  return null
}

// Outside the curated range only, use a Chinese calendar if the OS has one.
// Find the first day in local civil time. A missing calendar must never trigger a holiday.
function firstMonth(y) {
  if(newMoons.has(y))return newMoons.get(y)
  if(y<1901 || y>2100)return
  try {
    const calendar=new Intl.DateTimeFormat('en-u-ca-chinese',{month:'numeric',day:'numeric'})
    if(calendar.resolvedOptions().calendar!=='chinese')return
    for(let n=21;n<=51;n++){
      const d=new Date(y,0,n,12)
      const parts=calendar.formatToParts(d)
      const first=k=>parts.some(p=>p.type===k && +p.value===1)
      if(first('month') && first('day')){
        const md=(d.getMonth()+1)*100+d.getDate()
        newMoons.set(y,md)
        return md
      }
    }
  }catch{}
}

export function festivalForDate(value = new Date()) {
  const date=realDate(value)
  if (!date) return 'none'
  const y=date.getFullYear(),m=date.getMonth()+1,d=date.getDate()
  if ((m===12 && d>=29) || (m===1 && d<=3)) return 'newyear'
  if (m>3) return 'none'
  const start=firstMonth(y)
  if (!start) return 'none'
  const delta=(Date.UTC(y,m-1,d)-Date.UTC(y,Math.floor(start/100)-1,start%100))/86400000
  if (delta>=-4 && delta<0) return 'eve'
  if (delta>=0 && delta<7) return 'spring'
  if (delta===14) return 'lantern'
  return 'none'
}

export function festivalYearForDate(value = new Date()) {
  const d=realDate(value) || new Date()
  return d.getFullYear() + (d.getMonth()===11 ? 1 : 0)
}

const unit = v=>Math.max(0,Math.min(1,v))
const smooth = (start,end,x)=>{ const a=unit((x-start)/(end-start));return a*a*(3-2*a) }
const percent = (v,size)=> (100*v/size).toFixed(5)+'%'
const defaults = {scene:'room',theme:'bay',hour:12,lamp:false,reduced:false,paused:false}
function options(src) {
  const scene=scenes.has(src.scene)?src.scene:'room'
  const festival=src.festival===undefined && src.date!==undefined ? festivalForDate(src.date) : src.festival
  const year=Number.isInteger(+src.year) && +src.year>=1000 && +src.year<=9999 ? +src.year : festivalYearForDate(src.date)
  return {...src,scene,year,lamp:scene==='sleep'?false:src.lamp,
          festival:festivals.has(festival)?festival:'none',
          hour:Number.isFinite(+src.hour)?(+src.hour%24+24)%24:12}
}
function exposure(o) {
  const light = smooth(4.71,7.21,o.hour)*(1-smooth(16.79,19.29,o.hour))
  // The mobile hangs just inside the bedroom curtain. The window still
  // contributes daylight when the nightstand is off for an afternoon nap.
  const sun = o.scene==='bed'||o.scene==='sleep' ? light*(o.lamp?.78:.48) : light
  return [sun,(1-sun)*(o.lamp?0:1),(1-sun)*(o.lamp?1:0)]
}
function swatch(o) {
  const [day,blue,warm]=exposure(o)
  const tint=[Math.round(day*46+blue*46+warm*79),Math.round(day*66+blue*55+warm*54),Math.round(day*115+blue*94+warm*71)]
  return 'rgb('+tint.join(',')+')'
}
// Hand-formed outlines in the calendar's own UV plane, embossed into the two-tone page.
// Every glyph has the same cap height. Transform comes from the four projected corners.
const numbers=[
 'M4 0C.8 0 .7 3.35 .7 6S.8 12 4 12 7.3 8.65 7.3 6 7.2 0 4 0Z',
 'M1 2.6L4.65 0V12M1.4 12H7.45',
 'M.4 2.6C.8 -.95 7.4 -1.12 7.4 2.78 7.4 5.9 2.4 8.1 .5 12H7.6',
 'M.65 1.65C2.95 -1.25 7.17 -.16 7.17 2.56 7.17 4.6 5.8 5.51 3.48 5.51 6.17 5.51 7.41 6.79 7.41 8.65 7.41 12.15 3 13.28 .36 10.44',
 'M6.02 12V0L.06 8.1H7.84',
 'M7 0H1.71L.93 5.21C8.97 2.15 9.87 13.25 3.15 11.93 1.66 11.76 .85 11 .4 10.54',
 'M6.81 .3C2.87 -1.24 .47 3.53 .52 7.36 .63 13.8 7.55 13 7.55 8.53 7.55 3.65 1.4 4.44 .52 7.43',
 'M.31 0H7.53C4.96 4.13 3.04 7.61 2.29 12',
 'M4 5.69C9.1 5.95 8.85 12 4 12S-1.1 5.95 4 5.69C-.85 5.49 -.31 0 4 0S8.85 5.49 4 5.69Z',
 'M1.08 11.63C5.1 13.22 7.56 8.56 7.48 4.64 7.34 -1.8 .43 -1.1 .43 3.57 .43 8.18 6.6 7.55 7.48 4.64'
]
function yearPage(ctx,card,o) {
  const markers=card.points.filter(p=>p[4]>=10).sort((a,b)=>a[4]-b[4])
  if(markers.length!==4) return
  const [a,b,c,d]=markers, [x,y]=card.box
  ctx.save()
  const year=String(o.year)
  for(let n=0;n<4;n++){
    const u=n/4
    // Local affine chart for each letter; even the small perspective of the desk page is retained.
    const horiz=(i)=>((b[i]-a[i])+(c[i]-d[i]))/2/44
    const vert=(i)=>((d[i]-a[i])*(1-u)+(c[i]-b[i])*u)/12
    const start=(i)=>a[i]*(1-u)+b[i]*u
    ctx.save()
    ctx.transform(horiz(0),horiz(1),vert(0),vert(1),start(0)-x,start(1)-y)
    ctx.translate(1.5,0)
    ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=1.86
    const path=new Path2D(numbers[Number(year[n])])
    ctx.save();ctx.translate(0,.52);ctx.strokeStyle='rgba(255,235,183,.64)';ctx.stroke(path);ctx.restore()
    ctx.strokeStyle=swatch(o);ctx.stroke(path);ctx.restore()
  }
  ctx.restore()
}

function prepare(el,css) {
  el.style.cssText='position:absolute;display:block;margin:0;border:none;padding:0;pointer-events:none;'+css
  return el
}
function sparkle(doc,holder,card,entry,index,o,movements) {
  const [x,y,r,k,type]=entry
  if (type>=10) return
  const [day,night,warm]=exposure(o)
  if (night>.93) return
  const gold=type===2 || type===3
  const size=(type===3?1.94:gold?5:2.8)*r
  const center=type===3?'255,186,70':gold?'255,218,129':'255,252,221'
  const alpha=Math.min(1,k*(type===3?.28:gold?.70:.87)*(.57*day+warm))
  if (alpha<.035) return
  const [left,top,width,height]=card.box
  let css='width:'+percent(size*2,width)+';height:'+percent(size*2,height)+';left:'+percent(x-left-size,width)+';top:'+percent(y-top-size,height)+';'
  css+='background:radial-gradient(ellipse,rgba('+center+',.92),rgba('+center+',.31) 24%,rgba('+center+',0) 70%);opacity:'+alpha+';'
  const el=prepare(doc.createElement('span'),css)
  if (type===1) {
    const star=prepare(doc.createElement('span'),'inset:12%;background:rgb(255,248,205);clip-path:polygon(50% 0,56% 42%,97% 50%,56% 57%,50% 100%,44% 57%,3% 50%,44% 42%);')
    el.append(star)
  }
  holder.append(el)
  if (o.reduced || !el.animate || index>22) return
  const duration=4100+((index*933+1095)%2950)
  const base=type===1?.03:type===3?.76:.46
  const keys=[{opacity:alpha*base},{opacity:alpha*base,offset:.29},{opacity:alpha,offset:.52},{opacity:alpha*base,offset:.77},{opacity:alpha*base}]
  movements.push(el.animate(keys,{duration,delay:-1193*(index+3),iterations:Infinity,easing:'ease-in-out'}))
}

function load(doc,id,card) {
  const image=doc.createElement('img')
  image.decoding='async'
  const url=new URL('./baked/'+id+'.webp',import.meta.url)
  return new Promise((resolve,reject)=>{
    image.onload=()=>resolve({id,card,image})
    image.onerror=()=>reject(new Error('Missing local seasonal asset '+id))
    image.src=url.href
  })
}

function paint(holder,layer,o,movements) {
  const {card,image,id}=layer
  const doc=holder.ownerDocument
  const [x,y,w,h]=card.box
  const node=prepare(doc.createElement('span'),'left:'+percent(x,393)+';top:'+percent(y,852)+';width:'+percent(w,393)+';height:'+percent(h,852)+';overflow:visible;')
  node.dataset.prop=id
  const canvas=prepare(doc.createElement('canvas'),'inset:0;width:100%;height:100%;')
  const width=image.naturalWidth,height=image.naturalHeight/3
  if(!width || width!==w*3 || height!==h*3) throw new Error('Invalid seasonal raster size '+id)
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d')
  if (!ctx) throw new Error('No 2d canvas for seasonal asset '+id)
  ctx.save()
  ctx.globalCompositeOperation='lighter'
  for(const [i,part] of exposure(o).entries()) {
    if(part<=0)continue
    ctx.globalAlpha=part
    ctx.drawImage(image,0,i*height,width,height,0,0,width,height)
  }
  ctx.restore()
  ctx.scale(width/w,height/h)
  yearPage(ctx,card,o)
  node.append(canvas)
  holder.append(node)
  for(const [i,m] of card.points.entries())sparkle(doc,node,card,m,i,o,movements)
  if(card.swing && !o.reduced && node.animate) {
    const a=card.swing
    node.style.transformOrigin=percent(card.pivot[0]-x,w)+' '+percent(card.pivot[1]-y,h)
    const keys=[-a,a*.62,-a*.56,a,-a].map(v=>({transform:'rotate('+v+'deg)',easing:'ease-in-out'}))
    movements.push(node.animate(keys,{duration:11800,delay:-3100,iterations:Infinity}))
  }
}

// Each instance is disposable. Replaced material packages and pending loads cannot
// restore an older scene. An unloaded holiday keeps the regular room usable.
export function mountHolidays(host,input={}) {
  const doc=host.ownerDocument
  const root=prepare(doc.createElement('span'),'inset:0;overflow:hidden;width:100%;height:100%;z-index:auto;touch-action:none;')
  root.setAttribute('aria-hidden','true')
  root.className='room-holidays'
  const inner=root.attachShadow?root.attachShadow({mode:'open'}):root
  host.append(root)
  let args={...defaults,...input},state,seq=0,dead=false,paintKey='',active='',requested='',ready=Promise.resolve(),art=[]
  let movements=[]
  function halt(){for(const animation of movements)animation.cancel();movements=[]}
  function pause(){
    const paused=state.paused || doc.hidden
    for(const motion of movements) {
      if(paused && motion.playState!=='paused') motion.pause()
      else if(!paused && motion.playState==='paused')motion.play()
    }
  }
  function render(){
    if(!active || dead) return
    const key=[active,state.scene,exposure(state).map(x=>Math.round(x*96)),state.reduced,state.year].join('-')
    if(key!==paintKey){
      const pieces=doc.createDocumentFragment()
      halt()
      for(const layer of art)paint(pieces,layer,state,movements)
      inner.replaceChildren(pieces)
      paintKey=key
      root.dataset.festival=state.festival
      root.dataset.scene=state.scene
      if(state.festival==='newyear')root.dataset.year=String(state.year)
      else delete root.dataset.year
      root.dataset.props=String(art.length)
      root.dataset.ready='true'
    }
    pause()
  }
  function reset(){
    halt()
    art=[];paintKey=active=''
    inner.replaceChildren()
    root.dataset.festival='none'
    root.dataset.scene=state.scene
    delete root.dataset.year
    root.dataset.ready='true'
    root.dataset.props='0'
  }
  function update(value={}) {
    if(dead) return Promise.resolve()
    args={...args,...value}
    state=options(args)
    const camera=state.scene==='sleep'?'bed':state.scene
    const key=state.festival==='none'?'none':camera+'-'+state.festival
    if(key===requested) {
      if(active===key)render()
      else if(key==='none')root.dataset.scene=state.scene
      return ready
    }
    const ticket=++seq
    requested=key
    const sameScene=root.dataset.scene===state.scene
    if(key==='none' || !sameScene)reset()
    if(key==='none') return ready=Promise.resolve()
    root.dataset.ready='false'
    ready=import('./cards.mjs').then(({cards})=>{
      if(ticket!==seq || dead)return []
      const series=Object.entries(cards).filter(([id])=>id.startsWith(key+'-'))
      if(!series.length)throw new Error('Missing local holiday '+key)
      return Promise.all(series.map(([id,card])=>load(doc,id,card)))
    }).then(items=>{
      if(dead || ticket!==seq) return
      art=items;active=key
      render()
    }).catch(error=>{
      if(dead || ticket!==seq)return
      requested=''
      reset()
      root.dataset.ready='error'
      root.dispatchEvent(new CustomEvent('aimeu-holiday-error',{detail:{key,message:error.message},bubbles:true}))
    })
    return ready
  }
  function destroy(){
    if(dead)return
    dead=true
    ++seq
    reset()
    doc.removeEventListener('visibilitychange',pause)
    root.remove()
  }
  doc.addEventListener('visibilitychange',pause)
  update()
  return {update,destroy,get ready(){return ready}}
}
