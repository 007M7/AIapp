import {loadWallpaper,saveWallpaper,deleteWallpaper} from './wallpaper-storage.mjs';
import {cropToOriginal,resizeCropHeight} from './crop-math.mjs';
import {createVoicePlayer} from './voice-player.mjs';
const stage=document.querySelector('.stage');
const isEn=new URLSearchParams(location.search).get('lang')==='en';
// meu-first default: only an explicit ?character=xiaojing selects the figure theme.
let character=new URLSearchParams(location.search).get('character')==='xiaojing'?'xiaojing':'meu';
let partnerName=character==='meu'?'meu':(isEn?'Xiaojing':'小鲸');
const native=window.nativePilot === true;
const nativeSend=(type,extras={})=>window.webkit?.messageHandlers?.pilot?.postMessage({type,...extras});
const chatButton=document.querySelector('[data-dock="chat"],.dock-item[aria-label="聊天"]');
const overlay=document.createElement('section');overlay.className='chat-preview';overlay.hidden=true;overlay.setAttribute('aria-label',isEn?`${partnerName} Chat`:`${partnerName}聊天`);
overlay.innerHTML=isEn
?`<div class="chat-safe"></div><header class="chat-top"><button class="chat-return" aria-label="Back to living room">‹</button><div class="chat-person"><strong>${partnerName}</strong></div><button class="chat-history-btn" aria-label="Chat settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16M4 12h16M4 19h16"/></svg></button></header>
<div class="chat-conversation"><div class="chat-feed-preview"></div><div class="chat-hint" role="status" aria-live="polite"></div><div class="chat-composer"><textarea class="chat-input" aria-label="Message" placeholder="Write something…" rows="1"></textarea><button class="chat-send-preview">Send</button></div></div>
<section class="chat-settings" hidden><div class="history-title"><button class="settings-back" aria-label="Back to chat">‹</button><strong>Chat Settings</strong><span></span></div><div class="chat-options"><button class="open-history">Chat History <span>›</span></button><button class="wallpaper-upload">Change Wallpaper <span>›</span></button><button class="wallpaper-reset">Reset Default Wallpaper <span>›</span></button><button class="chat-clear-history">Clear Chat History <span>›</span></button><input class="wallpaper-file" type="file" accept="image/*" hidden><p class="wallpaper-status" role="status"></p></div></section><section class="chat-history" hidden><div class="history-title"><button class="history-back" aria-label="Back to chat settings">‹</button><strong>Chat History</strong><span></span></div><div class="history-content"><input class="history-search" type="search" aria-label="Search chat history" placeholder="Search chat history"><div class="history-date-row"><label for="history-day">Date</label><input id="history-day" class="history-date" type="date" aria-label="Pick a date"><button class="history-date-clear" type="button">All</button></div><div class="history-results"></div></div></section><section class="crop-editor" hidden><div class="crop-header"><span></span><strong>Crop Wallpaper</strong><span></span></div><div class="crop-area"><div class="crop-viewport"><canvas class="crop-canvas" aria-label="Drag box up or down"></canvas></div><p class="crop-error" role="status"></p></div><div class="crop-footer"><label class="crop-height-label">Height<input class="crop-height" type="range" min="10" max="100" value="80" aria-label="Crop height"></label><div class="crop-actions"><button class="crop-back">Cancel</button><button class="crop-confirm">Apply</button></div></div></section>`
:`<div class="chat-safe"></div><header class="chat-top"><button class="chat-return" aria-label="返回客厅">‹</button><div class="chat-person"><strong>${partnerName}</strong></div><button class="chat-history-btn" aria-label="聊天设置"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16M4 12h16M4 19h16"/></svg></button></header>
<div class="chat-conversation"><div class="chat-feed-preview"></div><div class="chat-hint" role="status" aria-live="polite"></div><div class="chat-composer"><textarea class="chat-input" aria-label="输入消息" placeholder="写点什么…" rows="1"></textarea><button class="chat-send-preview">发送</button></div></div>
<section class="chat-settings" hidden><div class="history-title"><button class="settings-back" aria-label="返回聊天">‹</button><strong>聊天设置</strong><span></span></div><div class="chat-options"><button class="open-history">聊天记录 <span>›</span></button><button class="wallpaper-upload">更换壁纸 <span>›</span></button><button class="wallpaper-reset">恢复默认壁纸 <span>›</span></button><button class="chat-clear-history">清空聊天记录 <span>›</span></button><input class="wallpaper-file" type="file" accept="image/*" hidden><p class="wallpaper-status" role="status"></p></div></section><section class="chat-history" hidden><div class="history-title"><button class="history-back" aria-label="返回聊天设置">‹</button><strong>聊天记录</strong><span></span></div><div class="history-content"><input class="history-search" type="search" aria-label="搜索聊天记录" placeholder="搜索聊天记录"><div class="history-date-row"><label for="history-day">查看日期</label><input id="history-day" class="history-date" type="date" aria-label="选择日期"><button class="history-date-clear" type="button">全部</button></div><div class="history-results"></div></div></section><section class="crop-editor" hidden><div class="crop-header"><span></span><strong>裁剪壁纸</strong><span></span></div><div class="crop-area"><div class="crop-viewport"><canvas class="crop-canvas" aria-label="拖动选框上下移动"></canvas></div><p class="crop-error" role="status"></p></div><div class="crop-footer"><label class="crop-height-label">裁剪高度<input class="crop-height" type="range" min="10" max="100" value="80" aria-label="裁剪框高度"></label><div class="crop-actions"><button class="crop-back">取消</button><button class="crop-confirm">应用壁纸</button></div></div></section>`;
stage.append(overlay);
const feed=overlay.querySelector('.chat-feed-preview'),history=overlay.querySelector('.chat-history'),input=overlay.querySelector('.chat-input'),send=overlay.querySelector('.chat-send-preview'),hint=overlay.querySelector('.chat-hint');
const settings=overlay.querySelector('.chat-settings'),fileInput=overlay.querySelector('.wallpaper-file'),wallpaperStatus=overlay.querySelector('.wallpaper-status'),clearHistoryBtn=overlay.querySelector('.chat-clear-history');
let clearArmed=false;
function resetClearBtn(){clearArmed=false;clearHistoryBtn.classList.remove('danger');clearHistoryBtn.innerHTML=isEn?'Clear Chat History <span>›</span>':'清空聊天记录 <span>›</span>';}
clearHistoryBtn.addEventListener('click',()=>{if(!clearArmed){clearArmed=true;clearHistoryBtn.classList.add('danger');clearHistoryBtn.innerHTML=isEn?'Confirm Clear <span>›</span>':'确认清空 <span>›</span>';return;}resetClearBtn();if(native)nativeSend('history-delete',{all:true,character_id:character});else feed.replaceChildren();wallpaperStatus.textContent=isEn?'Chat history cleared':'聊天记录已清空';});
let openTimer;
function localDate(date){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`}
function attachTime(row,date){row.dataset.day=localDate(date);const time=document.createElement('time');time.className='message-time';time.dateTime=date.toISOString();time.textContent=`${String(date.getMonth()+1).padStart(2,'0')}/${String(date.getDate()).padStart(2,'0')} ${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`;row.append(time)}
if(native)feed.replaceChildren();
const demoNow=new Date(),demoMidnight=new Date(demoNow.getFullYear(),demoNow.getMonth(),demoNow.getDate());feed.querySelectorAll('.chat-message').forEach((row,index)=>{let date;if(index<2){date=new Date(demoMidnight);date.setDate(date.getDate()-1);date.setHours(21,index*3,0,0)}else{date=new Date(Math.max(demoMidnight.getTime(),demoNow.getTime()-(4-index)*60000))}attachTime(row,date)});
chatButton.addEventListener('click',()=>{clearTimeout(openTimer);openTimer=setTimeout(()=>{overlay.hidden=false;history.hidden=true;settings.hidden=true;overlay.querySelector('.chat-return').focus();feed.scrollTop=feed.scrollHeight},500)});
overlay.querySelector('.chat-return').addEventListener('click',()=>{player?.stop();overlay.hidden=true;hint.textContent='';chatButton.focus()});
overlay.querySelector('.chat-history-btn').addEventListener('click',()=>{resetClearBtn();wallpaperStatus.textContent='';settings.hidden=false;overlay.querySelector('.settings-back').focus()});
overlay.querySelector('.settings-back').addEventListener('click',()=>{settings.hidden=true;overlay.querySelector('.chat-history-btn').focus()});
const historySearch=overlay.querySelector('.history-search'),historyDate=overlay.querySelector('.history-date'),results=overlay.querySelector('.history-results');
function updateHistory(){const query=historySearch.value.trim().toLowerCase();results.replaceChildren();const rows=[...feed.querySelectorAll('.chat-message')];let count=0;for(const row of rows){const voice=row.querySelector('.voice-bubble'),text=voice?voice.dataset.transcript:row.querySelector('.chat-balloon')?.textContent||'';if(!text.toLowerCase().includes(query)||(historyDate.value&&row.dataset.day!==historyDate.value))continue;count++;const item=document.createElement('button');item.className='history-message';const who=document.createElement('strong'),body=document.createElement('span');who.textContent=row.classList.contains('mine')?(isEn?'Me':'我'):partnerName;body.textContent=voice?(isEn?'Voice · ':'语音 · ')+text:text;const time=document.createElement('time');time.className='history-message-time';time.textContent=row.querySelector('.message-time')?.textContent||'';item.append(who,time,body);item.addEventListener('click',()=>{history.hidden=true;settings.hidden=true;row.scrollIntoView({block:'center'});row.classList.add('history-highlight');setTimeout(()=>row.classList.remove('history-highlight'),1500)});results.append(item)}if(!count){const empty=document.createElement('p');empty.className='history-empty';empty.textContent=isEn?'No matching messages':'没有找到相关记录';results.append(empty)}}
overlay.querySelector('.open-history').addEventListener('click',()=>{historySearch.value='';historyDate.value='';updateHistory();history.hidden=false;historySearch.focus()});
overlay.querySelector('.history-back').addEventListener('click',()=>{history.hidden=true;overlay.querySelector('.open-history').focus()});historySearch.addEventListener('input',updateHistory);historyDate.addEventListener('change',updateHistory);overlay.querySelector('.history-date-clear').addEventListener('click',()=>{historyDate.value='';updateHistory()});
const WALLPAPER_KEY='xiaojing.chat.wallpaper.demo.v1';
let wallpaperURL='';
function applyWallpaper(value){if(wallpaperURL){URL.revokeObjectURL(wallpaperURL);wallpaperURL=''}if(value instanceof Blob){wallpaperURL=URL.createObjectURL(value);value=wallpaperURL}feed.style.backgroundImage=value?`linear-gradient(#f5fbff55,#f5fbff55),url("${value}")`:''}
loadWallpaper().then(blob=>{if(blob)applyWallpaper(blob);else{try{const old=localStorage.getItem(WALLPAPER_KEY);if(old)applyWallpaper(old)}catch{}}}).catch(()=>{try{const old=localStorage.getItem(WALLPAPER_KEY);if(old)applyWallpaper(old)}catch{}});
overlay.querySelector('.wallpaper-upload').addEventListener('click',()=>fileInput.click());
const cropEditor=overlay.querySelector('.crop-editor'),cropCanvas=overlay.querySelector('.crop-canvas'),cropContext=cropCanvas.getContext('2d'),cropError=overlay.querySelector('.crop-error'),cropConfirm=overlay.querySelector('.crop-confirm'),cropHeight=overlay.querySelector('.crop-height'),cropViewport=overlay.querySelector('.crop-viewport');let cropImage=null,cropRect=null,cropStart=null;
function paintCrop(){if(!cropImage)return;cropContext.clearRect(0,0,cropCanvas.width,cropCanvas.height);cropContext.drawImage(cropImage,0,0,cropCanvas.width,cropCanvas.height);if(!cropRect)return;cropContext.fillStyle='rgba(15,29,42,.5)';cropContext.fillRect(0,0,cropCanvas.width,cropCanvas.height);cropContext.save();cropContext.beginPath();cropContext.rect(cropRect.x,cropRect.y,cropRect.w,cropRect.h);cropContext.clip();cropContext.drawImage(cropImage,0,0,cropCanvas.width,cropCanvas.height);cropContext.restore();cropContext.strokeStyle='#fff';cropContext.lineWidth=2;cropContext.strokeRect(1,cropRect.y+1,cropRect.w-2,Math.max(0,cropRect.h-2));cropContext.fillStyle='#fff';for(const y of [cropRect.y,cropRect.y+cropRect.h])cropContext.fillRect(cropCanvas.width/2-18,Math.max(0,Math.min(cropCanvas.height-4,y-2)),36,4)}
function point(e){const r=cropCanvas.getBoundingClientRect();return {y:Math.max(0,Math.min(cropCanvas.height,(e.clientY-r.top)*cropCanvas.height/r.height)),scale:cropCanvas.height/r.height}}
function updateHeight(value){if(!cropRect)return;cropRect=resizeCropHeight(cropRect,cropCanvas.height,value);cropHeight.value=String(Math.round(cropRect.h/cropCanvas.height*100));paintCrop()}
cropHeight.addEventListener('input',()=>updateHeight(Number(cropHeight.value)));
cropCanvas.addEventListener('pointerdown',e=>{e.preventDefault();cropCanvas.setPointerCapture(e.pointerId);const p=point(e),threshold=20*p.scale;const mode=Math.abs(p.y-cropRect.y)<threshold?'top':Math.abs(p.y-(cropRect.y+cropRect.h))<threshold?'bottom':'move';cropStart={y:p.y,rect:{...cropRect},mode}});
cropCanvas.addEventListener('pointermove',e=>{if(!cropStart)return;const p=point(e),delta=p.y-cropStart.y,base=cropStart.rect,min=cropCanvas.height*.1;if(cropStart.mode==='top'){const bottom=base.y+base.h;cropRect.y=Math.max(0,Math.min(bottom-min,base.y+delta));cropRect.h=bottom-cropRect.y}else if(cropStart.mode==='bottom'){cropRect.y=base.y;cropRect.h=Math.max(min,Math.min(cropCanvas.height-base.y,base.h+delta))}else{cropRect.y=Math.max(0,Math.min(cropCanvas.height-base.h,base.y+delta));cropRect.h=base.h}cropHeight.value=String(Math.round(cropRect.h/cropCanvas.height*100));paintCrop()});
cropCanvas.addEventListener('pointerup',()=>{cropStart=null});cropCanvas.addEventListener('pointercancel',()=>{cropStart=null});
fileInput.addEventListener('change',()=>{const file=fileInput.files?.[0];if(!file)return;if(!file.type.startsWith('image/')){wallpaperStatus.textContent='请选择图片';fileInput.value='';return}const reader=new FileReader();reader.onload=()=>{const image=new Image();image.onload=()=>{if(image.naturalWidth*image.naturalHeight>40000000){wallpaperStatus.textContent='图片过大，请选择较小的图片';return}cropImage=image;cropError.textContent='';cropConfirm.disabled=false;cropEditor.hidden=false;requestAnimationFrame(()=>{const box=cropViewport.getBoundingClientRect(),scale=Math.min(1,Math.max(1,box.width)/image.naturalWidth,Math.max(1,box.height)/image.naturalHeight);const width=Math.max(1,Math.floor(image.naturalWidth*scale)),height=Math.max(1,Math.floor(image.naturalHeight*scale));cropCanvas.width=width;cropCanvas.height=height;cropCanvas.style.width=width+'px';cropCanvas.style.height=height+'px';cropRect={x:0,y:height*.1,w:width,h:height*.8};cropHeight.value='80';paintCrop()})};image.onerror=()=>{wallpaperStatus.textContent='图片无法打开'};image.src=reader.result};reader.onerror=()=>{wallpaperStatus.textContent='图片读取失败'};reader.readAsDataURL(file);fileInput.value=''});
overlay.querySelector('.crop-back').addEventListener('click',()=>{cropEditor.hidden=true;cropImage=null});
cropConfirm.addEventListener('click',()=>{if(!cropImage||!cropRect||cropRect.w<8||cropRect.h<8)return;let selected;try{selected=cropToOriginal(cropRect,cropCanvas.width,cropCanvas.height,cropImage.naturalWidth,cropImage.naturalHeight)}catch{cropError.textContent='请选择图片区域';return}const out=document.createElement('canvas');out.width=selected.width;out.height=selected.height;const context=out.getContext('2d');if(!context){cropError.textContent='图片过大，无法裁剪';return}context.drawImage(cropImage,selected.x,selected.y,selected.width,selected.height,0,0,selected.width,selected.height);cropConfirm.disabled=true;cropError.textContent='正在保存…';out.toBlob(async blob=>{if(!blob){cropError.textContent='图片处理失败';cropConfirm.disabled=false;return}try{await saveWallpaper(blob);try{localStorage.removeItem(WALLPAPER_KEY)}catch{}applyWallpaper(blob);wallpaperStatus.textContent='壁纸已更换';cropEditor.hidden=true;cropImage=null}catch{cropError.textContent='保存失败，请检查本机存储';cropConfirm.disabled=false}},'image/png')});
overlay.querySelector('.wallpaper-reset').addEventListener('click',async()=>{try{await deleteWallpaper();try{localStorage.removeItem(WALLPAPER_KEY)}catch{}applyWallpaper('');wallpaperStatus.textContent='已恢复默认壁纸'}catch{wallpaperStatus.textContent='暂时无法保存设置'}});
const voiceButtons=[...overlay.querySelectorAll('.voice-bubble')];
for(const button of voiceButtons)button.dataset.originalLabel=button.getAttribute('aria-label');
const player='speechSynthesis' in window?createVoicePlayer({engine:window.speechSynthesis,makeUtterance:text=>{const u=new SpeechSynthesisUtterance(text);u.lang='zh-CN';return u},onState:(active,state)=>{for(const button of voiceButtons){const current=button===active;button.classList.toggle('voice-playing',current&&state==='playing');button.classList.toggle('voice-paused',current&&state==='paused');button.setAttribute('aria-label',current?(state==='playing'?'暂停示例语音':'继续播放示例语音'):button.dataset.originalLabel)}},onError:()=>{hint.textContent='示例语音播放失败'}}):null;
let voiceTimer=null,voiceLong=false,voiceStart=null;
function closeVoiceMenus(){overlay.querySelectorAll('.voice-menu').forEach(menu=>menu.remove())}
function voiceMenu(button){closeVoiceMenus();const menu=document.createElement('button');menu.className='voice-menu';menu.textContent='转文字';button.parentElement.append(menu);menu.addEventListener('click',()=>{let transcript=button.parentElement.querySelector('.voice-transcript');if(!transcript){transcript=document.createElement('div');transcript.className='voice-transcript';button.parentElement.append(transcript)}transcript.textContent=button.dataset.transcript||'暂无识别文字';menu.remove()});menu.focus()}
for(const voice of overlay.querySelectorAll('.voice-bubble')){
 voice.addEventListener('pointerdown',e=>{voiceLong=false;voiceStart={x:e.clientX,y:e.clientY};clearTimeout(voiceTimer);voiceTimer=setTimeout(()=>{voiceLong=true;voiceMenu(voice)},550)});
 voice.addEventListener('pointermove',e=>{if(voiceStart&&Math.hypot(e.clientX-voiceStart.x,e.clientY-voiceStart.y)>12)clearTimeout(voiceTimer)});
 for(const event of ['pointerup','pointercancel','pointerleave'])voice.addEventListener(event,()=>{clearTimeout(voiceTimer);voiceStart=null});
 voice.addEventListener('contextmenu',e=>{e.preventDefault();voiceLong=true;clearTimeout(voiceTimer);voiceMenu(voice)});
 voice.addEventListener('click',()=>{if(voiceLong){voiceLong=false;return}closeVoiceMenus();if(!player){hint.textContent='当前设备不支持示例语音播放';return}hint.textContent='';player.toggle(voice,voice.dataset.transcript)});
}
function makeIdem(){if(globalThis.crypto?.randomUUID)return globalThis.crypto.randomUUID();return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=(Math.random()*16)|0;return (c==='x'?r:(r&0x3)|0x8).toString(16);});}
let isReadOnly=false;
// WK switches accounts by reloading. In a local art review the gallery remains mounted.
const drafts=new Map();
let scope='';
stage.addEventListener('house-user',({detail:d})=>{
 const key=JSON.stringify([d.accountId,d.characterId]);
 if(scope!==key){
  if(!native&&scope)drafts.set(scope,{pending:input.value,nodes:[...feed.childNodes]});
  scope=key;character=d.characterId;
  const saved=!native&&drafts.get(key);
  feed.replaceChildren(...(saved?.nodes||[]));input.value=saved?.pending||'';
  hint.textContent='';delete input.dataset.sentValue;
 }
 partnerName=d.name;
 overlay.setAttribute('aria-label',partnerName+'聊天');
 overlay.querySelector('.chat-person strong').textContent=partnerName;
 if(!native){
  isReadOnly=d.readOnly;send.disabled=input.disabled=isReadOnly;
  if(isReadOnly)hint.textContent='手办已解绑，聊天记录只读';
 }
});
function sendText(){if(isReadOnly){window.pilotTextReadOnly?.();return}const value=input.value.trim();if(!value)return;if(native){const idem=makeIdem();input.dataset.sentValue=value;nativeSend('text',{text:value,idem});return;}const line=document.createElement('div');line.className='chat-message mine';const wrap=document.createElement('div'),bubble=document.createElement('div'),state=document.createElement('small'),avatar=document.createElement('div');bubble.className='chat-balloon';bubble.textContent=value;state.className='chat-unsent';state.textContent=isEn?'Not sent':'未发送';avatar.className='chat-self';avatar.textContent=isEn?'Me':'我';wrap.append(bubble,state);line.append(wrap,avatar);attachTime(line,new Date());feed.append(line);input.value='';feed.scrollTop=feed.scrollHeight;}
send.addEventListener('click',sendText);input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();sendText()}});
overlay.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!cropEditor.hidden)cropEditor.hidden=true;else if(!history.hidden)history.hidden=true;else if(!settings.hidden)settings.hidden=true;else{player?.stop();overlay.hidden=true;chatButton.focus()}}});

if(native){
 const pendingDiscard=document.createElement('button');pendingDiscard.className='pending-discard';pendingDiscard.textContent='移除未确认消息';pendingDiscard.hidden=true;hint.after(pendingDiscard);pendingDiscard.addEventListener('click',()=>{if(pendingDiscard.dataset.confirm!=='yes'){pendingDiscard.dataset.confirm='yes';pendingDiscard.textContent='确认移除未确认消息';return}nativeSend('dismiss-pending');delete input.dataset.sentValue;pendingDiscard.dataset.confirm='';pendingDiscard.textContent='移除未确认消息'});
 const homeStatus=document.querySelector('.pilot-home-status');
 const energyTrack=document.querySelector('.status-track.energy .status-fill');
 const energyValue=energyTrack?.parentElement?.nextElementSibling||null;
 const batteryTrack=document.querySelector('.status-track.battery .status-fill');
 const batteryValue=batteryTrack?.parentElement?.nextElementSibling||null;
 let lastRows='',lastStatus='';
 function formatTurnSource(turn){const src=turn.source==='board_voice'?'手办语音':turn.source==='app_text'?'手机文字':'';return [src,turn.byok?'自有 Key':''].filter(Boolean).join(' · ');}
 function addLive(row,side,text,date,source){if(!text)return;const line=document.createElement('div');line.className='chat-message '+side;const avatar=document.createElement('div');avatar.className=side==='mine'?'chat-self':'chat-face';if(side==='mine')avatar.textContent='我';const wrap=document.createElement('div'),bubble=document.createElement('div');bubble.className='chat-balloon';bubble.textContent=text;wrap.append(bubble);if(source){const label=document.createElement('small');label.className='live-source';label.textContent=source;wrap.append(label)}if(side==='mine')line.append(wrap,avatar);else line.append(avatar,wrap);attachTime(line,date);feed.append(line)}
 window.receivePilotState=(data)=>{
  pendingDiscard.hidden=!(data.pendingText && data.pendingUncertain);
  if(data.pendingText&&!input.value){input.value=data.pendingText;input.dataset.sentValue=data.pendingText}
  const sig=JSON.stringify([data.turns,data.hasOlder]);
  if(sig!==lastRows){lastRows=sig;const nearBottom=feed.scrollHeight-feed.scrollTop-feed.clientHeight<100;feed.replaceChildren();if(data.hasOlder){const older=document.createElement('button');older.className='live-older';older.textContent='查看更早记录';older.onclick=()=>nativeSend('history');feed.append(older)}
   for(const turn of data.turns||[]){const ts=turn.at??turn.created??(Date.now()/1000);const date=new Date(ts*1000);const uText=turn.user_text??turn.userText??'';const aText=turn.assistant_text??turn.assistantText??'';const srcBadge=formatTurnSource(turn);addLive(turn,'mine',uText||((turn.userAudioBytes||0)>0?'（暂无文字）':''),date,srcBadge);if(turn.assistantStatus!=='waiting')addLive(turn,'theirs',aText||((turn.assistantAudioBytes||0)>0?'（暂无文字）':''),date,'')}
   if(!(data.turns||[]).length){const empty=document.createElement('p');empty.className='live-empty';empty.textContent='还没有聊天记录';feed.append(empty)}if(nearBottom)feed.scrollTop=feed.scrollHeight;
  }
  const herName=data.herName||partnerName;
  if(herName) partnerName=herName;
  overlay.querySelector('.chat-person strong').textContent=(data.thinking?'对方正在思考…':herName);
  if(batteryValue){batteryValue.textContent=data.batteryText||'--';}
  if(energyTrack&&energyValue&&data.usage){
   if(data.usage.byok_active===true){
    energyTrack.style.width='100%';
    energyValue.textContent=isEn?'Own Key':'自有 Key';
    energyTrack.dataset.grade='byok';
   }else if(Number.isFinite(Number(data.usage.left_ratio))&&data.usage.left_ratio!==null&&data.usage.left_ratio!==undefined){
    const pct=Math.max(0,Math.min(100,Math.round(Number(data.usage.left_ratio)*100)));
    energyTrack.style.width=`${pct}%`;
    energyValue.textContent=data.usage.grade==='blocked'?'0%':`${pct}%`;
    energyTrack.dataset.grade=data.usage.grade||'full';
   }else{
    // Unknown quota: never fabricate a percentage. Show pending receipt until the API reports left_ratio.
    energyTrack.style.width='0%';
    energyValue.textContent=isEn?'Pending receipt':'待接口回执';
    energyTrack.dataset.grade='unknown';
   }
  }
  for(const b of feed.querySelectorAll('.live-voice')){const current=data.audioKey===b.dataset.id+':'+b.dataset.side;b.classList.toggle('voice-playing',current&&data.audioState==='playing');b.classList.toggle('voice-paused',current&&data.audioState==='paused');b.setAttribute('aria-label',current?(data.audioState==='playing'?'暂停语音':data.audioState==='paused'?'继续播放语音':'正在加载语音'):(Number(b.dataset.bytes)>0?'播放语音':'语音不可回放'))}
  homeStatus.textContent=data.recording?'正在听':data.preparing?'准备中…':data.state||'未连接';document.querySelector('.figure-status').classList.toggle('is-connected',!!data.connected);
  const readOnlyMsg=isEn?'Figure unbound — history is read-only until re-paired':'小鲸手办已解绑，历史记录保持只读；重新绑定后恢复聊天';
  isReadOnly=data.readOnly===true;
  input.disabled=isReadOnly;
  send.disabled=isReadOnly;
  const byokTip=data.usage?.byok_active===true?'正在使用你的 key':data.usage?.grade==='minimal'?'今日额度偏低':data.usage?.grade==='blocked'?'今日对话额度已用完，明天再来或切换自带 API Key':'';
  const disconnectedTip=data.figureActive===true&&!data.connected&&!isReadOnly?'请在设置中连接手办':'';
  const message=isReadOnly?readOnlyMsg:(data.message||byokTip||disconnectedTip);if(message!==lastStatus){lastStatus=message;hint.textContent=message}
  const state=document.querySelector('.live-device-state');if(state)state.textContent=data.state||'未连接';
  window.syncCharacterSwitcherFromPilot?.(data);
  window.syncSettingsFromPilot?.(data);
 };
 window.pilotTextReadOnly=()=>{hint.textContent=isEn?'Figure unbound — history is read-only until re-paired':'小鲸手办已解绑，历史记录保持只读；重新绑定后恢复聊天'};
 window.pilotTextAccepted=()=>{if(input.value.trim()===input.dataset.sentValue)input.value='';delete input.dataset.sentValue};
 window.pilotTextUnavailable=()=>{hint.textContent='文字聊天暂未接入，请稍后再试'};
 window.pilotLocalSaveFailed=()=>{hint.textContent='手机本地保存失败，请重试'};
 window.pilotPendingMessage=()=>{hint.textContent='上一条消息尚未确认，请查看连接'};
 window.pilotAudioFailed=()=>{hint.textContent='语音暂时无法播放，请检查服务连接'};
 nativeSend('ready');
}
