import {createStageBridge,normalizeWeather,normalizeHoliday,normalizeSceneMode,normalizeMinute,allowedScenesForMinute,pickScheduledScene,scheduleSlotForMinute} from '../core/stage-bridge.mjs?v=20261220d'
import {registerCelStage} from './stage.mjs'
import {theme,lamp,asleep,surface} from './story.mjs'
import {festivalForDate} from '../holidays/index.mjs'
import {mountControls,icon} from './controls.mjs'
import {initDiary} from '../diary-ui.mjs?v=20261223a'
import {mountShelf} from '../room-v2/house-shelf.mjs'
import {mountDiaryCards} from '../room-v2/house-cards.mjs'
import {createRoleDiary} from '../core/diary-day-adapter.mjs'
import {attachEdgeSwipeBack} from '../core/edge-swipe-back.mjs'
import '../dock.js?v=20261222p'
import '../chat-preview.js?v=20261223b'

const $=key=>document.querySelector(key)
const stage=$('.stage'),plane=$('#stage-plane'),picker=$('.space-picker')
const params=new URLSearchParams(location.search)
const isEn=params.get('lang')==='en'
const native=window.nativePilot===true
const embed=params.get('embed')==='1'
if(embed)document.body.classList.add('embed-stage')
if(native)document.body.classList.add('is-native')
const local=!native&&['127.0.0.1','localhost','[::1]'].includes(location.hostname)
const dual=local&&(params.get('pack')==='whale'||params.get('set')==='whale'||params.get('character')==='xiaojing')
const motion=matchMedia('(prefers-reduced-motion:reduce)')
const today=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()}
const load=key=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}}
function save(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
const prefKey=dual?'aimeu:cel:dual:v2':'aimeu:cel:home:v2'
const prior=native?{}:load(prefKey)
const initialCharacter=native?(params.get('character')==='xiaojing'?'xiaojing':'meu'):dual?(params.get('character')==='meu'?'meu':params.get('character')==='xiaojing'||params.get('set')==='whale'?'xiaojing':prior.characterId||'meu'):'meu'
const prefs={
 auto:native||(!params.has('minute')&&prior.auto!==false),byDate:native||(!params.has('holiday')&&prior.byDate!==false),
 lean:prior.lean===true,saving:prior.saving===true,
 reduced:params.has('quiet')?params.get('quiet')==='1':prior.reduced===true
}
const autoSchedule=native||!params.has('scene')
const startMinute=native?today():prefs.auto?today():normalizeMinute(params.get('minute')??prior.minute??720)??720
const initialScene=(!native&&params.has('scene'))?normalizeSceneMode(params.get('scene')):pickScheduledScene(startMinute)
let lastSlot=scheduleSlotForMinute(startMinute)
const assist=()=>motion.matches||prefs.reduced
const names={meu:'meu',xiaojing:'小鲸'}
const roleDiary=native?createRoleDiary({
  post(type,fields){
    const port=window.webkit?.messageHandlers?.pilot
    if(!port)return false
    port.postMessage({type,...fields})
    return true
  },
  onChange(day,changed){diary.roleChanged(day,changed)}
}):null
if(roleDiary)window.receiveDiaryResult=result=>roleDiary.finish(result)
const person={accountId:native?String(params.get('account')||'device'):dual?'art-pair':'art-guest',characterId:initialCharacter,
  unlockedCharacters:native?(initialCharacter==='xiaojing'?['meu','xiaojing']:['meu']):dual?['meu','xiaojing']:['meu'],name:names[initialCharacter],
  readOnly:dual&&params.get('history')==='1'&&initialCharacter==='xiaojing',
  roleDiary,revision:day=>roleDiary?.get(day)?.revision,pages:day=>roleDiary?.get(day)?.pages}
const start={
 characterId:initialCharacter,
 sceneMode:initialScene,
 roomLampOn:params.get('roomLamp')==='on'||(!params.has('roomLamp')&&!!prior.roomLampOn),
 bedLampOn:params.get('lamp')!=='off',
 minute:startMinute,
 weather:normalizeWeather(params.get('weather')||prior.weather||'clear'),
 holiday:native?festivalForDate():prefs.byDate?festivalForDate():normalizeHoliday(params.get('holiday')||prior.holiday||'none'),
 reducedMotion:assist()
}
const bridge=window.aimeuStageBridge||createStageBridge(start)
if(!window.aimeuStageBridge){
 bridge.attachStage(stage)
 window.aimeuStageBridge=bridge
 window.setLivingRoomStageState=patch=>bridge.setState(patch)
 window.registerStageRenderer=adapter=>bridge.registerRenderer(adapter)
}
const state=bridge.getState,set=bridge.setState
function persist(){
 if(native)return
 const s=state()
 save(prefKey,{...prefs,characterId:s.characterId,weather:s.weather,minute:s.minute,holiday:s.holiday,roomLampOn:s.roomLampOn})
}
function signal(name,detail){stage.dispatchEvent(new CustomEvent(name,{detail,bubbles:true}))}
let noticeTimer
function note(value){
 const node=$('.house-note');clearTimeout(noticeTimer)
 node.textContent=value;node.hidden=false
 noticeTimer=setTimeout(()=>node.hidden=true,2250)
}
function roomProps(s,changed){
 stage.dataset.set=theme(s)
 stage.dataset.look=s.characterId==='meu'?'meu':'cel'
 stage.dataset.character=s.characterId
 stage.dataset.scene=s.sceneMode
 stage.dataset.lamp=s.roomLampOn?'on':'off'
 stage.dataset.reduced=String(s.reducedMotion)
 stage.dataset.light=s.minute>=390&&s.minute<1120?'day':'night'
 document.body.dataset.light=stage.dataset.light
 document.body.dataset.scene=surface(s)
 document.body.classList.toggle('bed-dark',asleep(s))
 const tool=$('#wall-lamp')
 tool.title=s.roomLampOn?'关灯':'开灯'
 tool.setAttribute('aria-label',tool.title)
 tool.setAttribute('aria-pressed',String(s.roomLampOn))
 if(changed?.roomSet!==undefined)signal('room-set',{set:theme(s)})
 if(changed?.roomLampOn!==undefined)signal('room-lamp',{lamp:s.roomLampOn})
 const button=$('.status-avatar img'),x=s.characterId==='xiaojing'
 const src=x?'media/express/000.webp':'assets/aimeu-appicon-1024.png'
 if(button.getAttribute('src')!==src)button.src=src
 button.alt=person.name
 $('.friend-name').textContent=person.name
 $('.status-avatar').title=person.name
 $('#diary-title').textContent=person.name+' 的手记'
}
roomProps(state())
const diary=initDiary(person)
const shelf=mountShelf(stage,plane,isEn)
const cards=mountDiaryCards(stage,isEn,undefined,person)
function fold(){
 const icon=$('.status-avatar')
 if(icon.getAttribute('aria-expanded')==='true')icon.click()
 const dock=$('.dock-toggle')
 if(dock.getAttribute('aria-expanded')==='true')dock.click()
}
function leaveShelf(){
 if(stage.classList.contains('at-shelf'))$('.shelf-back').click()
}
function select(scene){
 if(!$('#diary-panel').hidden||$('.shelf-photo')?.open)return
 leaveShelf();fold()
 const mode=normalizeSceneMode(scene)
 if(mode==='bed'&&surface(state())==='bed')return
 set(mode==='bed'?{sceneMode:'bed',bedLampOn:true}:{sceneMode:mode})
}
function switchLight(){
 if(surface(state())==='bed')bridge.setBedLamp(!lamp(state()))
 else set({roomLampOn:!state().roomLampOn})
}
$('#wall-lamp').addEventListener('click',()=>set({roomLampOn:!state().roomLampOn}))
let minuteFrame=0,lastMinute=0
const controls=mountControls($('#spaces'),picker,{
 choosePlace:select,toggleLight:switchLight,
 rerollScene:()=>{const m=state().minute;const picked=pickScheduledScene(m);lastSlot=scheduleSlotForMinute(m);set({sceneMode:picked});refresh()},
 setWeather:weather=>set({weather}),
 setFestival:holiday=>{prefs.byDate=false;set({holiday});refresh()},
 now(){prefs.auto=true;cancelAnimationFrame(minuteFrame);minuteFrame=0;const m=today();lastSlot=scheduleSlotForMinute(m);set({minute:m,sceneMode:pickScheduledScene(m)});refresh()},
 calendar(){prefs.byDate=true;set({holiday:festivalForDate()});refresh()},
 hour(minute){
   prefs.auto=false;lastMinute=minute
   if(!minuteFrame)minuteFrame=requestAnimationFrame(()=>{minuteFrame=0;set({minute:lastMinute});refresh()})
 },
 quiet:()=>setQuiet(!state().reducedMotion)
})
function setQuiet(v){
 prefs.reduced=v
 set({reducedMotion:assist()});refresh()
 if(!v&&motion.matches)note('系统已开启减弱动态效果')
}
function refresh(){controls.render(state(),prefs);persist()}
function publish(){
 person.name=names[person.characterId]||person.characterId
 stage.dataset.multi=person.unlockedCharacters.length>1?'true':'false'
 window.syncCharacterSwitcherFromPilot?.({...person,characterNames:names})
 signal('house-user',person)
 roomProps(state())
}
function chooseCharacter(characterId,readOnly=false){
 if(!person.unlockedCharacters.includes(characterId))return
 if(!$('#diary-panel').hidden||$('.shelf-photo')?.open)return
 const changed=characterId!==person.characterId
 if(changed)roleDiary?.reset()
 person.characterId=characterId
 person.readOnly=!!readOnly
 if(changed){fold();leaveShelf();diary.switchUser()}
 set({characterId})
 publish()
 if(local&&dual){
   const url=new URL(location.href)
   url.searchParams.set('pack','whale')
   url.searchParams.set('character',characterId)
   history.replaceState(null,'',url)
 }
}
$('.figure-status').addEventListener('click',e=>{
 const b=e.target.closest('.character-switch-btn')
 if(b&&local&&dual)chooseCharacter(b.dataset.characterId,params.get('history')==='1'&&b.dataset.characterId==='xiaojing')
})
$('.status-avatar').addEventListener('click',()=>{
 if($('.dock.is-expanded'))$('.dock-toggle').click()
})
stage.addEventListener('pointerdown',e=>{
 if(!e.target.closest('.figure-status')&&$('.status-avatar').getAttribute('aria-expanded')==='true')$('.status-avatar').click()
 if(!e.target.closest('.dock')&&$('.dock.is-expanded'))$('.dock-toggle').click()
})
publish()
bridge.subscribe((s,patch)=>{
 if(patch.sceneMode&&s.sceneMode!=='room')leaveShelf()
 roomProps(s,patch)
 refresh()
})
const stageRenderer=registerCelStage(window,{
 lowPower:prefs.saving,onNavigate:select,
 onProjection:({transform})=>{plane.style.transform=transform},
 onChange:(kind,detail)=>{
   if(kind==='artError'){console.warn('Art load incomplete',detail);note('画面未加载完整，请重新打开')}
   if(kind==='scene')signal('house-shot',{scene:detail.sceneMode})
 }
})
refresh()
function active(){
 const blocked=stage.classList.contains('at-shelf')||!!stage.querySelector('.chat-preview:not([hidden]),.pilot-settings:not([hidden]),.house-settings:not([hidden])')
 stageRenderer.setPaused(blocked)
 document.body.classList.toggle('inside',blocked)
}
stage.addEventListener('room-shelf',e=>{if(e.detail.open)fold();active()})
const watch=new MutationObserver(active)
watch.observe(stage.querySelector('.chat-preview'),{attributes:true,attributeFilter:['hidden']})
function updateTime(reopened=false){
 if(document.hidden)return
 roleDiary?.refresh(reopened)
 const patch={}
 if(native||prefs.auto){
   const nowMin=today()
   const slot=scheduleSlotForMinute(nowMin)
   patch.minute=nowMin
   if(autoSchedule&&(reopened||slot!==lastSlot||!allowedScenesForMinute(nowMin).includes(state().sceneMode))){
     patch.sceneMode=pickScheduledScene(nowMin)
     lastSlot=slot
   }
 }
 if(native||prefs.byDate)patch.holiday=festivalForDate()
 set(patch)
}
window.setLivingRoomEnvironment=({weather,minute,holiday,decor,followClock,sceneMode}={})=>{
 const patch={}
 if(typeof followClock==='boolean')prefs.auto=followClock
 if(minute!==undefined){const m=normalizeMinute(minute);if(m!==null){prefs.auto=false;patch.minute=m;lastSlot=scheduleSlotForMinute(m)}}
 if(weather!==undefined)patch.weather=normalizeWeather(weather)
 if(holiday!==undefined||decor!==undefined){prefs.byDate=false;patch.holiday=normalizeHoliday(holiday??decor)}
 if(sceneMode!==undefined)patch.sceneMode=normalizeSceneMode(sceneMode)
 set(patch)
 refresh()
}
const clock=setInterval(()=>updateTime(false),15000)
document.addEventListener('visibilitychange',()=>updateTime(true))
motion.addEventListener('change',()=>set({reducedMotion:assist()}))

// Horizontal tilt only. A touch never drags the room or requests sensor access.
let baseRoll=null, listening=false
function sensor(event){
 if(!Number.isFinite(event.gamma)||!Number.isFinite(event.beta)||document.hidden)return
 const orientation=screen.orientation?.angle??window.orientation??0
 const raw=orientation===90?-event.beta:orientation===270||orientation===-90?event.beta:event.gamma
 if(baseRoll===null)baseRoll=raw
 bridge.setTilt((raw-baseRoll)/14,0,0)
}
function tiltSensor(on){
 if(listening!==on){
   listening=on;baseRoll=null
   if(on)window.addEventListener('deviceorientation',sensor,{passive:true})
   else{window.removeEventListener('deviceorientation',sensor);bridge.setTilt(0,0)}
 }
}
if(!native&&prefs.lean&&typeof DeviceOrientationEvent!=='undefined'&&!DeviceOrientationEvent.requestPermission)tiltSensor(true)
window.setHandheldTilt=nx=>bridge.setTilt(nx,0,0)
stage.addEventListener('pointermove',e=>{
 if(e.pointerType==='mouse'&&!e.buttons&&!document.body.classList.contains('inside')){
   const box=stage.getBoundingClientRect();bridge.setTilt((e.clientX-box.left)/box.width*2-1,0,0)
 }
})
stage.addEventListener('pointerleave',()=>{if(!listening)bridge.setTilt(0,0)})
function settingRow(label,pressed,sym='next'){
 return '<button type="button" data-pref="'+label+'"><span>'+label+'</span>'+(pressed==null?icon(sym):'<i class="pref-knob" aria-hidden="true"></i>')+'</button>'
}
if(!native){
 const pane=document.createElement('section')
 pane.className='house-settings';pane.hidden=true
 pane.setAttribute('aria-label','设置')
 pane.innerHTML='<header><button type="button" class="prefs-back" aria-label="返回">'+icon('back')+'</button><h2>设置</h2></header>'+
   '<div class="pref-scroll"><div class="pref-user"><img alt=""><strong></strong></div>'+
   '<h3>房间</h3><div class="pref-group">'+settingRow('跟随本机时间',true)+settingRow('节日随日期更新',true)+settingRow('轻轻倾斜看房间',true)+'</div>'+
   '<h3>显示</h3><div class="pref-group">'+settingRow('低功耗',true)+settingRow('减弱动态效果',true)+'</div>'+
   '<h3>手办</h3><div class="pref-group">'+settingRow('连接手办',null)+'</div><p class="prefs-native" hidden>请在 iPhone App 的设置中连接手办。</p></div>'
 stage.append(pane)
 const button=label=>pane.querySelector('[data-pref="'+label+'"]')
 const write=()=>{
    for(const [label,value] of Object.entries({'跟随本机时间':prefs.auto,'节日随日期更新':prefs.byDate,'轻轻倾斜看房间':listening,'低功耗':prefs.saving,'减弱动态效果':state().reducedMotion})){
      const row=button(label);row.setAttribute('role','switch');row.setAttribute('aria-checked',String(!!value))
    }
    pane.querySelector('img').src=$('.status-avatar img').src
    pane.querySelector('strong').textContent=person.name
 }
 watch.observe(pane,{attributes:true,attributeFilter:['hidden']})
 const back=()=>{pane.hidden=true;$('.dock-toggle').focus({preventScroll:true})}
 $('.prefs-back').onclick=back
 attachEdgeSwipeBack(pane,{canStart:()=>!pane.hidden,getTarget:()=>pane,onCommit:back})
 pane.onkeydown=e=>{if(e.key==='Escape')back()}
 $('[data-dock="settings"]').addEventListener('click',()=>{
   write();$('.prefs-native').hidden=true;pane.hidden=false;fold();$('.prefs-back').focus({preventScroll:true})
 })
 button('轻轻倾斜看房间').onclick=async()=>{
   if(!listening){
     if(!window.DeviceOrientationEvent||!('ontouchstart'in window)){note('这台设备可以用鼠标轻移视角');return}
     try{
       if(DeviceOrientationEvent.requestPermission&&await DeviceOrientationEvent.requestPermission()!=='granted'){note('未获得动作与方向权限');return}
     }catch{note('动作与方向权限不可用');return}
   }
   prefs.lean=!listening;tiltSensor(prefs.lean);persist();write()
 }
 button('跟随本机时间').onclick=()=>{prefs.auto=!prefs.auto;updateTime();refresh();write()}
 button('节日随日期更新').onclick=()=>{prefs.byDate=!prefs.byDate;updateTime();refresh();write()}
 button('低功耗').onclick=()=>{prefs.saving=!prefs.saving;stageRenderer.setLowPower(prefs.saving);persist();write()}
 button('减弱动态效果').onclick=()=>{setQuiet(!state().reducedMotion);write()}
 button('连接手办').onclick=()=>{$('.prefs-native').hidden=false}
}else{
 const settings=$('.pilot-settings')
 if(settings)watch.observe(settings,{attributes:true,attributeFilter:['hidden']})
 const receive=window.receivePilotState
 window.receivePilotState=data=>{
   const account=String(data.accountId||'device')
   const unlocked=Array.isArray(data.unlockedCharacters)?data.unlockedCharacters:[]
   const previous=person.accountId
   person.accountId=account
   person.unlockedCharacters=unlocked.includes('xiaojing')?['meu','xiaojing']:['meu']
   const cid=data.characterId==='xiaojing'&&unlocked.includes('xiaojing')?'xiaojing':'meu'
   names.meu=data.characterNames?.meu||'meu';names.xiaojing=data.characterNames?.xiaojing||'小鲸'
   if(data.herName)names[cid]=String(data.herName)
   if(previous!==account||person.characterId!==cid){
     roleDiary.reset()
     diary.switchUser()
     if(person.characterId!==cid)$('.shelf-photo')?.close?.()
   }
   if(person.characterId!==cid||previous!==account||!!data.readOnly!==person.readOnly)chooseCharacter(cid,data.readOnly)
   roleDiary.bind(account,cid)
   if(data.diaryDay)roleDiary.accept(data.diaryDay)
   if(data.environment?.weather){
     set({weather:normalizeWeather(data.environment.weather),holiday:festivalForDate(),minute:today()})
   }
   if(data.characterId==='xiaojing'&&cid!=='xiaojing')return
   receive?.(data)
   $('.friend-name').textContent=names[cid]
   $('.status-avatar img').alt=names[cid]
   $('.status-avatar').title=names[cid]
 }
}
attachEdgeSwipeBack(stage,{
 canStart:()=>stage.classList.contains('at-shelf')&&$('#diary-panel').hidden&&!$('.shelf-photo')?.open,
 getTarget:()=>plane?.parentElement||null,
 onCommit:leaveShelf
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!e.defaultPrevented&&!document.body.classList.contains('inside'))fold()
})
window.addEventListener('pagehide',e=>{
 if(!e.persisted){clearInterval(clock);roleDiary?.reset();watch.disconnect();tiltSensor(false);stageRenderer.destroy()}
})
