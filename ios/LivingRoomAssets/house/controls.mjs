import {assets,surface,theme,lamp,asleep} from './story.mjs'
const artwork={
 clear:'<circle cx="12" cy="12" r="4.75"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
 cloudy:'<path d="M12 8a4 4 0 1 0-7 4M9 1v2M1 9h2m.7-5.5 1.2 1.3m8.4.1 1.4-1.3M8.2 20h10.5a3.3 3.3 0 0 0 .5-6.6 5.6 5.6 0 0 0-10.9-.9A3.76 3.76 0 0 0 8.2 20Z"/>',
 overcast:'<path d="M6.2 18h11.9a3.8 3.8 0 1 0 .1-7.6 6.4 6.4 0 0 0-12.4-.5 4.06 4.06 0 0 0 .4 8.1Z"/><path d="M14 5.8a5.23 5.23 0 0 1 7.3 3.4" opacity=".65"/>',
 fog:'<path d="M3 12h18M5 16h13M7 20h14M2 20h1M7 8H4a4.5 4.5 0 0 1 4.7-2A5.7 5.7 0 0 1 19 8h-7"/>',
 drizzle:'<path d="M6 14a3.55 3.55 0 0 1 .1-7 6.1 6.1 0 0 1 11.8.5 3.3 3.3 0 0 1 .4 6.5H6Zm2 4-.7 1.5m9-1.5-.7 1.5M12 20l-.7 1.5"/>',
 rain:'<path d="M5.8 13a3.5 3.5 0 0 1 .35-7 6 6 0 0 1 11.7 1 3.1 3.1 0 0 1 .6 6M8 12.5 4.7 20M13 12.5 9 22m9-9.5L14.6 20"/>',
 storm:'<path d="M6.6 15H6a4 4 0 0 1 .2-8A6 6 0 0 1 18 7.4a3.8 3.8 0 0 1 .1 7.6H17M13 10l-4.5 6H13l-2.25 6 6-8h-5"/>',
 snow:'<path d="M12 2v20m-8.7-5L20.7 7M3.3 7l17.4 10M9 4l3 3 3-3M9 20l3-3 3 3M3.4 10.5l4.5-1.1-1-4M3.4 13.5l4.5 1-1 4M17.1 5.4l-1 4 4.5 1.1m-3.5 8 1-4-1.9.1 4.4-1.1"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
 moon:'<path d="M19.8 14a8.6 8.6 0 0 1-10-10A8.8 8.8 0 1 0 19.8 14Z"/><path d="M17 3v6M14 6h6"/>',
 bulb:'<path d="M9 17c0-3-4-4.2-4-8a7 7 0 1 1 14 0c0 3.8-4 5-4 8zM10 21h4M12 17v-6"/>',
 energy:'<path d="M20.9 3c-.6 4.8 1.8 12.3-5.9 15.1-4 1.5-8.4-.6-9-4.8C5.2 8.2 10.7 6.6 14 6c3.6-.6 5.5-2.3 6.9-3ZM3 21c2.4-4 5.1-6.6 11.2-10"/>',
 cycle:'<path d="M20.6 10a9 9 0 0 0-16-3L3 9M3 4v5h5m-4.6 5a9 9 0 0 0 16 3l1.6-2m0 5v-5h-5"/>',
 done:'<path d="m5 12 4 4 10-10"/>',
 back:'<path d="m15 5-7 7 7 7"/>',
 next:'<path d="m9 5 7 7-7 7"/>',
 home:'<path d="M3 11 12 3l9 8v9h-6v-6H9v6H3Z"/>'
}
export function icon(name){
 return '<svg class="line-icon" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+artwork[name]+'</svg>'
}
const scenes={room:'客厅',sofa:'沙发',bed:'床边'}
const climates={clear:'晴天',cloudy:'多云',overcast:'阴天',fog:'薄雾',drizzle:'小雨',rain:'大雨',storm:'雷雨',snow:'飘雪'}
const holidays={none:'日常',newyear:'跨年',eve:'除夕',spring:'春节',lantern:'元宵'}
const lookup=(parent,selector)=>parent.querySelector(selector)
const buttons=(data,key,body)=>Object.entries(data).map(([value,name])=>'<button type="button" data-'+key+'="'+value+'" aria-pressed="false">'+body(value,name)+'</button>').join('')
export function mountControls(wrapper,picker,api){
 const $=sel=>lookup(wrapper,sel)
 const choose=$('#chooser')
 const shade=document.querySelector('.panel-shade')
 const full=matchMedia('(min-width: 820px) and (min-height: 571px)')
 const stage=document.querySelector('.phone')
 const lean=$('.power')
 lean.innerHTML=icon('energy')
 choose.innerHTML=
  '<div class="block places"><div class="row-head"><h2>在家</h2><button class="little-lamp"></button></div><div class="scene-buttons">'+
  buttons(scenes,'place',(k,n)=>'<span class="photo-place"><img alt=""><i>'+icon('done')+'</i></span><span>'+n+'</span>')+
  '</div><div class="schedule-meta"><span>08–20 客厅/沙发 · 20–24 加床边 · 00–08 床边</span><button class="reroll-scene" type="button">按时段刷新</button></div></div><div class="block sundial"><div class="row-head"><h2>光阴</h2><output for="clock" aria-live="off">12:00</output><button class="follow" type="button">'+icon('clock')+'现在</button></div>'+
  '<div class="horizon">'+icon('moon')+'<input id="clock" type="range" min="0" max="1439" step="1" aria-label="时间">'+icon('moon')+'</div></div>'+
  '<div class="block weather-block"><div class="row-head"><h2>窗外</h2><span class="section-note">定位地同步（预览模拟）</span></div><div class="conditions">'+buttons(climates,'sky',(k,n)=>icon(k)+'<span>'+n+'</span>')+'</div></div>'+
  '<div class="block occasion"><div class="row-head"><h2>节日</h2><span class="section-note">到节日自动开放</span><button class="by-date" type="button">'+icon('cycle')+'随日期</button></div><div class="festivals">'+buttons(holidays,'occasion',(_,n)=>n)+'</div></div>'
 const clock=$('#clock'),power=$('.power')
 const pressed=(el,on)=>el.setAttribute('aria-pressed',String(!!on))
 const sheet=value=>{
   const on=!!value&&!full.matches
   wrapper.classList.toggle('presented',on)
   wrapper.inert=!full.matches&&!on
   wrapper.setAttribute('aria-hidden',String(wrapper.inert))
   if(on){wrapper.setAttribute('role','dialog');wrapper.setAttribute('aria-modal','true')}
   else{wrapper.removeAttribute('role');wrapper.removeAttribute('aria-modal')}
   shade.hidden=!on
   picker.setAttribute('aria-expanded',String(on))
   stage.inert=on
   if(on)$('.panel-close').focus({preventScroll:true})
   else if(!full.matches&&value!==undefined)picker.focus({preventScroll:true})
 }
 sheet()
 full.addEventListener('change',()=>sheet())
 picker.onclick=()=>sheet(true)
 $('.panel-close').onclick=shade.onclick=()=>sheet(false)
 wrapper.onkeydown=e=>{
    if(e.key==='Escape'&&wrapper.classList.contains('presented')){e.preventDefault();sheet(false)}
 }
 wrapper.addEventListener('click',e=>{
   const b=e.target.closest('button')
   if(!b)return
   const {place,sky,occasion}=b.dataset
   if(place){
     api.choosePlace(place)
     if(!full.matches)sheet(false)
   }
   if(sky)api.setWeather(sky)
   if(occasion)api.setFestival(occasion)
 })
 $('.little-lamp').onclick=()=>{
    api.toggleLight()
    if(!full.matches)sheet(false)
 }
 $('.reroll-scene').onclick=()=>api.rerollScene?.()
 $('.follow').onclick=api.now
 $('.by-date').onclick=api.calendar
 clock.oninput=()=>api.hour(+clock.value)
 power.onclick=api.quiet
 let currentTheme,previousLamp
 function render(s,prefs){
   const b=surface(s)==='bed'
   const mode=surface(s)
   picker.firstElementChild.textContent=scenes[mode]
   const txt=b?(lamp(s)?'关灯':'开灯'):(s.roomLampOn?'关灯':'开灯')
   if(txt!==previousLamp){
     $('.little-lamp').innerHTML=icon('bulb')+txt
     previousLamp=txt
   }
   pressed($('.little-lamp'),lamp(s))
   if(currentTheme!==theme(s)){
     currentTheme=theme(s)
     const sources={room:'cel/'+currentTheme+'/Phone.webp',sofa:'moments/sofa/hero/set.webp',bed:'night/lit.webp'}
     for(const [k,path] of Object.entries(sources))$('[data-place="'+k+'"] img').src=assets(path)
   }
   for(const b of wrapper.querySelectorAll('[data-place]'))pressed(b,b.dataset.place===mode)
   for(const b of wrapper.querySelectorAll('[data-sky]'))pressed(b,b.dataset.sky===s.weather)
   for(const b of wrapper.querySelectorAll('[data-occasion]'))pressed(b,b.dataset.occasion===s.holiday)
   const value=[Math.floor(s.minute/60),s.minute%60].map(x=>String(x).padStart(2,'0')).join(':')
   clock.value=s.minute;clock.setAttribute('aria-valuetext',value)
   $('output').textContent=value
   pressed($('.follow'),prefs.auto)
   pressed($('.by-date'),prefs.byDate)
   pressed(power,s.reducedMotion)
   power.title=s.reducedMotion?'恢复动态效果':'减弱动态效果'
   power.setAttribute('aria-label',power.title)
 }
 return {render,close:()=>sheet(false)}
}
