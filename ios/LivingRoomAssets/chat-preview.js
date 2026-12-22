import {icon} from './chat/icons.mjs';
import {moods,backgrounds} from './chat/format.mjs';
import {renderRows,sticker,label,escapeText} from './chat/timeline.mjs';
import {makePanels} from './chat/panels.mjs';
import {mountChat} from './chat/layout.mjs';
import {createSession} from './chat/session.mjs';
import {stickerIndex} from './chat/messages.mjs';
import {nativePlayback} from './chat/audio.mjs';
import {readChatPaper,writeChatPaper} from './wallpaper-storage.mjs';
import {attachEdgeSwipeBack} from './core/edge-swipe-back.mjs';

const stage=document.querySelector('.stage');
const chatButton=stage.querySelector('[data-dock=chat]');
const {host,root}=mountChat(stage);
const native=window.nativePilot===true;
const post=(type,extras={})=>{
  const port=window.webkit?.messageHandlers?.pilot;
  if(!native||!port)return false;
  try{port.postMessage({type,...extras});return true}catch{return false}
};
const q=(s,within=root)=>within.querySelector(s);
const chat=q('#chat'),surface=q('.surface'),feed=q('#feed'),list=q('#entries'),field=q('#entry');
const layer=q('#layer'),tray=q('#tray'),params=new URLSearchParams(location.search);
const sessions=new Map();
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const initialRole=params.get('character')==='xiaojing'?'xiaojing':'meu';
const SCALE=()=>chat.getBoundingClientRect().width/chat.offsetWidth||1;
let anchor=null,measuredWidth=0,openTimer,conv,toastTimer,restoreFocus=null,press,swallow=null,follow=true,previousTop=0,nativeKb=0;
const balloons=nativePlayback(feed,()=>conv,post,id=>{
  conv.missing.add(id);draw({preserve:true});notify('原声暂时无法播放');
});
function notify(text){
  clearTimeout(toastTimer);
  q('#toast').textContent=text;q('#toast').hidden=false;
  toastTimer=setTimeout(()=>q('#toast').hidden=true,1900);
}
const panels=makePanels({chat,notify,get:()=>conv,changeWall,focusRow,stopAudio:balloons.stop,
  onHistory:query=>conv.query(query,true),onQuery:query=>conv.query(query)});
function paintPaper(type){
  conv.wall=type;
  const wall=q('.wall');
  wall.dataset.paper=type;
  wall.style.backgroundImage=type==='photo'&&conv.photo?'url("'+conv.photo+'")':'';
  chat.classList.toggle('photo',type!=='sky');chat.classList.toggle('darkWall',type==='lighthouse');
}
async function restorePaper(c){
  const version=c.paperRevision||0;
  try{
    const saved=await readChatPaper(c.id);
    if((c.paperRevision||0)!==version||!saved||sessions.get(c.id)!==c)return;
    if(saved.photo instanceof Blob&&saved.photo.type.startsWith('image/')){
      c.photoBlob=saved.photo;c.photo=URL.createObjectURL(saved.photo);
    }
    c.wall=backgrounds.some(([id])=>saved.wall===id)||saved.wall==='photo'&&c.photo?saved.wall:'sky';
    if(c===conv)paintPaper(c.wall);
  }catch{/* A missing store never blocks chat. */}
}
async function changeWall(type){
  const c=conv;
  const rev=c.paperRevision=(c.paperRevision||0)+1;
  paintPaper(type);
  try{
    await writeChatPaper(c.id,{wall:type,photo:c.photoBlob||null});
    if(conv===c&&rev===c.paperRevision)notify('壁纸已更换');
  }catch{if(conv===c&&rev===c.paperRevision)notify('已应用，本机未能保存壁纸')}
}
function syncComposerHeight(){
  const bottom=q('.bottom');
  if(bottom)surface.style.setProperty('--composer-h',Math.max(56,bottom.offsetHeight||72)+'px');
}
function applyKeyboardInset(px,durationMs=0){
  const safePx=Math.max(0,Math.round(Number(px)||0));
  const dur=motion.matches?0:Math.max(0,Math.min(450,Math.round(Number(durationMs)||0)));
  chat.style.setProperty('--kb',safePx+'px');
  chat.style.setProperty('--kb-dur',dur+'ms');
  chat.classList.toggle('keyboard',safePx>60);
  syncComposerHeight();
  panels.resize();
  requestAnimationFrame(()=>{
    syncComposerHeight();
    if(follow&&!host.hidden)toEnd();
  });
}
function dimensions(){
  if(host.hidden)return;
  if(native){
    syncComposerHeight();
    panels.resize();
    return;
  }
  const vv=window.visualViewport;
  const bounds=stage.getBoundingClientRect();
  const bottom=vv?Math.max(0,bounds.bottom-vv.height-vv.offsetTop):0;
  const typing=root.activeElement?.matches('input,textarea');
  applyKeyboardInset(typing&&bottom>60?bottom:0,0);
}
function syncTitle(){
  const title=q('#title');
  const busy=Boolean(conv.thinking||conv.waitingBurst);
  title.classList.toggle('thinking',busy);
  title.textContent=busy?'对方正在输入':conv.name;
  title.setAttribute('aria-label',busy?'对方正在输入…':conv.name);
}
function atEnd(){return feed.scrollHeight-feed.clientHeight-feed.scrollTop<26}
function syncEdge(){
  feed.classList.toggle('scrolled',feed.scrollTop>1);
}
function toEnd(){
  anchor=null;feed.scrollTop=feed.scrollHeight;previousTop=feed.scrollTop;follow=true;
  conv.unread=0;q('#latest').hidden=true;syncEdge();
}
function showTail(){
  syncEdge();
  const btn=q('#latest');
  btn.hidden=atEnd()||(!conv.unread && feed.scrollHeight-feed.clientHeight-feed.scrollTop<170);
  const hasUnread=conv.unread>0;
  btn.classList.toggle('is-icon-only',!hasUnread);
  btn.innerHTML=(hasUnread?'<span>'+conv.unread+' 条新消息</span>':'')+icon.down;
}
function remember(){
  const box=feed.getBoundingClientRect();
  const first=Array.from(list.children).find(el=>el.dataset.id && el.getBoundingClientRect().bottom>box.top);
  return {id:first?.dataset.id,offset:first?(first.getBoundingClientRect().top-box.top)/SCALE():0,top:feed.scrollTop};
}
function rewind(read){
  const entry=read?.id&&q('article[data-id="'+read.id+'"]',feed);
  if(entry){
    const rect=entry.getBoundingClientRect(),scale=SCALE();
    const offset=Math.max(read.offset,-rect.height/scale+8);
    feed.scrollTop+=(rect.top-feed.getBoundingClientRect().top)/scale-offset;
  }
  else feed.scrollTop=read?.top||0;
  previousTop=feed.scrollTop;follow=atEnd();showTail();anchor=follow?null:remember();
}
function focusRow(id,search=false){
  const row=q('article[data-id="'+id+'"]',feed);
  if(!row){notify('原消息不可用');return}
  if(search)q('#restoreSearch').hidden=false;
  follow=false;
  feed.scrollTo({top:feed.scrollTop+(row.getBoundingClientRect().top-feed.getBoundingClientRect().top)/SCALE()-(search?58:Math.max(48,feed.clientHeight*.32)),behavior:motion.matches?'instant':'smooth'});
  row.classList.remove('highlight');void row.offsetWidth;row.classList.add('highlight');
}
function updateCompose(){
  const box=q('.replyBox');
  const ref=conv.rows.find(m=>m.id===conv.quote);
  box.hidden=!ref;
  q('p',box).textContent=ref?(ref.mine?'我':conv.name)+'　'+label(ref):'';
  if(field.value!==conv.draft)field.value=conv.draft;
  field.style.height='auto';field.style.height=Math.min(142,Math.max(46,field.scrollHeight))+'px';
  field.disabled=conv.readonly;
  q('#send').disabled=!conv.draft.trim()||conv.readonly||conv.clearing;
  q('#emote').disabled=conv.readonly||conv.clearing;
  syncComposerHeight();
}
function draw({preserve=false,newId='',goEnd=false}={}){
  const read=preserve?remember():null;
  const pinned=goEnd||(!preserve&&follow);
  list.innerHTML=conv.rows.length?renderRows(conv,newId):
    (!conv.readonly?'<div class="hello" aria-hidden="true">'+sticker(1)+'</div>':'');
  balloons.refresh();
  const older=q('#older');
  older.hidden=!conv.serverHasOlder||panels.searching();
  older.disabled=!!conv.loadingHistory;
  older.textContent=conv.loadingHistory?'正在加载…':conv.historyError?'重新加载':'加载更早记录';
  q('#appNote').hidden=!conv.clearing;
  q('#appNote').textContent=conv.clearing?'正在清空手机聊天记录…':'';
  if(!host.hidden){panels.resize();panels.update()}
  q('.draftBox').hidden=conv.readonly;
  q('.readonly').hidden=!conv.readonly;
  syncTitle();renderTray();updateCompose();
  if(pinned)toEnd();else if(read)rewind(read);else showTail();
}
function showTray(open){
  if(conv.readonly)open=false;
  const end=follow;
  if(open)field.blur();
  tray.hidden=!open;q('#emote').setAttribute('aria-expanded',String(open));
  q('#emote').innerHTML=open?icon.keyboard:icon.head;
  q('#emote').setAttribute('aria-label',open?'切回键盘':'meu 表情');
  if(end)toEnd();else showTail();
}function onChange({own=false,arrived=false}={}){
  if(host.hidden)return;
  if(arrived&&!follow&&!own)conv.unread++;
  draw({preserve:!own&&!follow,newId:arrived||own?conv.rows.at(-1)?.id:'',goEnd:own});
}
function renderTray(){
  const list=(native&&Array.isArray(conv?.stickers)&&conv.stickers.length)?conv.stickers:null;
  const sig=list?list.map(s=>s.sticker_id+':'+(s.label||'')).join('|'):'__default__';
  if(tray.dataset.sig===sig)return;
  tray.dataset.sig=sig;
  if(list){
    tray.innerHTML=list.map(s=>{
      const idx=stickerIndex(s.sticker_id);
      const lbl=escapeText(s.label||s.sticker_id);
      const body=idx!=null?sticker(idx):'<span class="stickerArt stickerFallback"><span class="text">'+lbl+'</span></span>';
      return '<button type="button" data-sticker-id="'+escapeText(s.sticker_id)+'" aria-label="'+lbl+'">'+body+'</button>';
    }).join('');
    return;
  }
  tray.innerHTML=[1,0,3,8,9,4,5,6,7,2].map(n=>'<button type="button" data-mood="'+n+'" aria-label="'+moods[n]+'">'+sticker(n)+'</button>').join('');
}
function send(n,stickerId=''){
  const isSticker=n!=null||!!stickerId;
  const text=isSticker?'':field.value.trim();
  if(!conv||conv.readonly||conv.clearing||(!isSticker&&!text))return;
  if(!native){notify('请在 App 登录后发送');return}
  if(!conv.enqueue({text,sticker:n,stickerId}))return;
  if(!isSticker){
    conv.notifyTyping?.({focused:root.activeElement===field,hasText:false,composing:false,typed:false});
    field.focus({preventScroll:true});
  }
}
function setScope(d){
  const accountId=String(d.accountId||'local');
  const characterId=d.characterId==='xiaojing'?'xiaojing':'meu';
  const id=JSON.stringify([accountId,characterId]);
  const name=String(d.herName||d.name||(characterId==='xiaojing'?'小鲸':'meu'));
  if(id===conv?.id){
    conv.name=name;
    syncTitle();return;
  }
  const old=conv;
  if(old){
    if(!host.hidden)old.read=follow?null:remember();
    balloons.stop();cancelPress();closeLayer(false);panels.close(true);
    field.blur();q('#toast').hidden=true;
    if(old.accountId!==accountId){
      for(const s of sessions.values())s.destroy();
      sessions.clear();
    }
  }
  if(!sessions.has(id)){
    const next=createSession({accountId,characterId,name,readOnly:d.readOnly},{
      active:c=>conv===c,post,changed:onChange,notice:notify
    });
    sessions.set(id,next);restorePaper(next);
  }
  conv=sessions.get(id);conv.name=name;
  if(old&&old.accountId===accountId)old.deactivate();
  if(!native)conv.publish({...d,characterId,accountId});
  host.setAttribute('aria-label',name+'聊天');
  q('#restoreSearch').hidden=true;paintPaper(conv.wall);follow=!conv.read;anchor=conv.read;
  showTray(false);draw({goEnd:follow});
  if(!host.hidden){dimensions();if(conv.read)rewind(conv.read)}
}
function enter(){
  if(!host.hidden||stage.querySelector('.pilot-settings:not([hidden]),.house-settings:not([hidden])'))return;
  const toggle=stage.querySelector('.dock-toggle[aria-expanded=true]');
  toggle?.click();
  host.hidden=false;
  follow=!conv.read;anchor=conv.read;
  paintPaper(conv.wall);dimensions();draw({goEnd:follow});
  if(conv.read)rewind(conv.read);
  q('#back').focus({preventScroll:true});
}
function exitChat(rebind=false){
  conv.read=follow?null:remember();
  cancelPress();field.blur();balloons.stop();closeLayer(false);panels.close(true);
  host.hidden=true;showTray(false);q('#toast').hidden=true;
  if(rebind){
    stage.querySelector('[data-dock=settings]')?.click();return;
  }
  stage.querySelector('.dock-toggle')?.focus({preventScroll:true});
  const reaction=conv.consumeReaction();
  if(reaction)stage.dispatchEvent(new CustomEvent('chat-reaction',{detail:reaction}));
}
function closeLayer(returnFocus=true){
  if(layer.hidden)return;
  layer.hidden=true;layer.innerHTML='';surface.inert=false;q('#panel').inert=false;
  q('#more').setAttribute('aria-expanded','false');
  if(returnFocus&&restoreFocus?.isConnected)restoreFocus.focus({preventScroll:true});
  restoreFocus=null;
}
function openLayer(kind,content,act,trigger=null){
  closeLayer(false);restoreFocus=trigger||root.activeElement;
  layer.hidden=false;layer.className=kind;
  layer.innerHTML='<div class="dim"></div>'+content;
  layer.onclick=e=>{
    const el=e.target.closest('[data-op]');
    if(!el){if(e.target.classList.contains('dim'))closeLayer();return}
    const op=el.dataset.op;closeLayer(false);act(op);
  };
  surface.inert=true;q('#panel').inert=true;
  const btn=q('button',layer);btn?.focus({preventScroll:true});
}
function openMore(){
  cancelPress();field.blur();showTray(false);
  const items=[['find',icon.search,'查找记录'],['wall',icon.art,'聊天壁纸'],['clear',icon.bin,'清空手机聊天记录']];
  openLayer('moreLayer','<div class="menu moreMenu" role="menu" aria-label="聊天选项">'+items.map(([act,glyph,title])=>'<button role="menuitem" data-op="'+act+'">'+glyph+title+'</button>').join('')+'</div>',op=>{
    if(op==='find')panels.find(false);
    if(op==='wall')panels.wallpaper();
    if(op==='clear')confirmClear();
  },q('#more'));
  const right=(chat.getBoundingClientRect().right-q('#more').getBoundingClientRect().right)/SCALE();
  q('.moreMenu').style.right=Math.max(12,right)+'px';
  q('#more').setAttribute('aria-expanded','true');
  const clear=q('[data-op=clear]',layer);
  if(clear)clear.hidden=conv.readonly;
}
function confirmClear(){
  const current=conv;
  const actions='<div class="choices"><button data-op="cancel">取消</button><button data-op="clear" class="danger">清空</button></div>';
  openLayer('dialogLayer','<section class="alert" role="alertdialog" aria-labelledby="clearTitle" aria-describedby="clearRange"><h2 id="clearTitle">清空与'+escapeText(current.name)+'的手机聊天记录？</h2><p id="clearRange">你和'+escapeText(current.name)+'在手机上发过的<br>文字、表情和回复都会清除。<br>手办对话、记忆和日记会保留。</p>'+actions+'</section>',op=>{
    if(op!=='clear'||current!==conv)return;
    current.requestClear();
  },q('#more'));
}
function contextMenu(article){
  if(!article?.isConnected||!layer.hidden)return;
  const item=conv.rows.find(m=>m.id===article.dataset.id);
  if(!item||item.sticker!=null||item.stickerId)return;
  const voice=article.classList.contains('audio');
  const ops=voice?[['convert',icon.text,conv.seen.has(item.id)?'收起文字':'转文字']]:
     [['copy',icon.copy,'复制'],...(!conv.readonly?[['quote',icon.reply,'引用']]:[])];
  const block=q('.bubble',article);
  openLayer('contextLayer','<div role="menu" aria-label="消息操作" class="menu contextMenu">'+ops.map(([op,g,t])=>'<button role="menuitem" data-op="'+op+'">'+g+t+'</button>').join('')+'</div>',async op=>{
    if(op==='convert'){
      if(!item.text){notify('暂时没有对应文字');return}
      if(conv.seen.has(item.id))conv.seen.delete(item.id);else conv.seen.add(item.id);
      const pinned=atEnd(),place=(block.getBoundingClientRect().top-feed.getBoundingClientRect().top)/SCALE();
      draw({preserve:true});
      const bubble=q('article[data-id="'+item.id+'"] .bubble',feed);
      if(bubble){
        const r=bubble.getBoundingClientRect(),f=feed.getBoundingClientRect();
        const proposed=feed.scrollHeight-feed.clientHeight;
        const visibleEnd=(r.top-f.top)/SCALE()-(proposed-feed.scrollTop);
        if(pinned&&visibleEnd>=2){toEnd();return}
        const target=Math.max(8,Math.min(place,feed.clientHeight-r.height/SCALE()-10));
        feed.scrollTop+=(r.top-f.top)/SCALE()-target;follow=atEnd();showTail();
      }
    }
    if(op==='copy'){
      try{await navigator.clipboard.writeText(item.text);notify('已复制')}
      catch{notify('无法访问剪贴板')}
    }
    if(op==='quote'){
      conv.quote=item.id;showTray(false);updateCompose();
      field.focus({preventScroll:true});if(follow)toEnd();
    }
  },voice?q('.sound',article):block);
  const menu=q('.contextMenu',layer),rect=block.getBoundingClientRect(),box=chat.getBoundingClientRect(),scale=SCALE();
  const left=Math.min(chat.clientWidth-menu.offsetWidth-12,Math.max(12,item.mine?(rect.right-box.left)/scale-menu.offsetWidth:(rect.left-box.left)/scale));
  const above=(rect.top-box.top)/scale-menu.offsetHeight-8;
  menu.style.left=left+'px';
  menu.style.top=(above>q('.navbar').offsetTop?above:Math.min(chat.clientHeight-menu.offsetHeight-19,(rect.bottom-box.top)/scale+8))+'px';
}
function cancelPress(){if(press)clearTimeout(press.timer);press=null}
function hold(e){
  const row=e.target.closest('.entry');
  if(!row||e.target.closest('.cite,.delivery,.playOriginal')||!e.target.closest('.bubble')||e.button!==0)return;
  cancelPress();
  press={x:e.clientX,y:e.clientY,id:e.pointerId,timer:setTimeout(()=>{
    swallow={row,until:performance.now()+750};contextMenu(row);cancelPress();
  },480)};
}function setup(){
  q('#back').innerHTML=icon.back;q('#more').innerHTML=icon.dots;
  q('#emote').innerHTML=icon.head;q('#send').innerHTML='<i>'+icon.up+'</i>';q('#unquote').innerHTML=icon.close;
  q('#restoreSearch').innerHTML=icon.search+'返回查找结果';
  renderTray();
  chatButton.addEventListener('click',()=>{
    clearTimeout(openTimer);openTimer=setTimeout(enter,motion.matches?0:270);
  });
  q('#back').onclick=()=>exitChat();
  q('#rebind').onclick=()=>exitChat(true);
  q('#older').onclick=()=>conv.query({},true);
  q('#more').onclick=openMore;
  q('#panel').addEventListener('pointerdown',()=>{if(!tray.hidden)showTray(false)});
  q('#emote').onclick=()=>{if(!tray.hidden){showTray(false);field.focus({preventScroll:true})}else showTray(true)};
  tray.onclick=e=>{
    const sBtn=e.target.closest('[data-sticker-id]');
    if(sBtn){send(null,sBtn.dataset.stickerId);return}
    const b=e.target.closest('[data-mood]');
    if(b)send(Number(b.dataset.mood));
  };
  q('#unquote').onclick=()=>{conv.quote=null;updateCompose();if(follow)toEnd()};
  q('#latest').onclick=toEnd;
  q('#restoreSearch').onclick=()=>panels.find(true);
  q('#compose').onsubmit=e=>{e.preventDefault();send()};
  q('#send').addEventListener('pointerdown',e=>{if(root.activeElement===field)e.preventDefault()});
  let composing=false;
  field.oncompositionstart=()=>{composing=true;conv?.notifyTyping?.({focused:true,hasText:true,composing:true,typed:true})};
  field.oncompositionupdate=()=>{composing=true;conv?.notifyTyping?.({focused:true,hasText:true,composing:true,typed:true})};
  field.oncompositionend=()=>{composing=false;conv?.notifyTyping?.({focused:true,hasText:!!field.value.trim(),composing:false,typed:true})};
  field.onkeydown=e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!composing&&!e.isComposing&&e.keyCode!==229&&!matchMedia('(pointer: coarse)').matches){e.preventDefault();send()}
  };
  field.oninput=()=>{conv.draft=field.value;conv?.notifyTyping?.({focused:true,hasText:!!field.value.trim(),composing,typed:true});updateCompose();if(follow)toEnd()};
  field.onfocus=()=>{showTray(false);conv?.notifyTyping?.({focused:true,hasText:!!field.value.trim(),composing,typed:false})};
  field.onblur=()=>{composing=false;conv?.notifyTyping?.({focused:false,hasText:!!field.value.trim(),composing:false,typed:false})};
  feed.addEventListener('scroll',()=>{
    if(Math.abs(previousTop-feed.scrollTop)>2)cancelPress();
    if(feed.clientWidth!==measuredWidth)return;
    follow=atEnd();if(follow)conv.unread=0;showTail();previousTop=feed.scrollTop;
    anchor=follow?null:remember();
  },{passive:true});
  feed.addEventListener('pointerdown',hold);
  feed.addEventListener('pointermove',e=>{if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>8)cancelPress()});
  for(const event of ['pointerup','pointercancel','blur'])window.addEventListener(event,cancelPress);
  feed.addEventListener('contextmenu',e=>{
    const row=e.target.closest('.entry');
    if(row){e.preventDefault();cancelPress();contextMenu(row)}
  });
  feed.onkeydown=e=>{
    const entry=e.target.closest('article');
    if(entry&&((e.shiftKey&&e.key==='F10')||e.key==='ContextMenu'||(e.key==='Enter'&&e.target.matches('.textual,.bubble')))){
      e.preventDefault();contextMenu(entry);
    }
  };
  feed.onclick=e=>{
    const row=e.target.closest('.entry');
    if(swallow&&swallow.row===row&&swallow.until>performance.now()){swallow=null;return}
    const action=e.target.closest('[data-act]')?.dataset.act;
    const item=conv.rows.find(m=>m.id===row?.dataset.id);
    if(item&&action==='play')balloons.toggle(item);
    else if(item&&action==='jump')focusRow(item.quote);
    else if(item&&action==='retry')conv.retry(item);
    else{field.blur();showTray(false)}
  };
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      e.preventDefault();
      if(!layer.hidden)closeLayer();
      else if(!q('#panel').hidden&&!panels.split())panels.back();
      else if(!tray.hidden)showTray(false);
      else if(conv.quote){conv.quote=null;updateCompose()}
      else if(panels.split()&&q('#panel').contains(root.activeElement))panels.back();
      else if(root.activeElement===field)field.blur();else exitChat();
    }
    if(!layer.hidden&&['Tab','ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();
      const items=[...layer.querySelectorAll('button')];
      const sign=e.shiftKey||e.key==='ArrowUp'||e.key==='ArrowLeft'?-1:1;
      items[(items.indexOf(root.activeElement)+items.length+sign)%items.length]?.focus({preventScroll:true});
    }
  });
  window.addEventListener('resize',dimensions);
  window.visualViewport?.addEventListener('resize',dimensions);
  window.visualViewport?.addEventListener('scroll',dimensions);
  window.addEventListener('pagehide',balloons.stop);
  // Retain a message anchor across rotations and split resizing, not an obsolete pixel offset.
  new ResizeObserver(()=>{
    if(!conv||host.hidden)return;
    const changed=measuredWidth!==feed.clientWidth;
    measuredWidth=feed.clientWidth;
    if(changed)updateCompose();
    if(follow)toEnd();
    else if(changed&&anchor)rewind(anchor);
    else showTail();
  }).observe(feed);
  new ResizeObserver(()=>{if(!host.hidden)panels.resize()}).observe(chat);
  const bottomBar=q('.bottom');
  if(bottomBar)new ResizeObserver(()=>{if(!host.hidden)syncComposerHeight()}).observe(bottomBar);
  attachEdgeSwipeBack(chat,{
    canStart:e=>!host.hidden&&layer.hidden&&!e.target?.closest?.('.cropCanvas,input[type="range"]'),
    getTarget:()=>(!q('#panel').hidden&&!panels.split())?q('#panel'):host,
    onEngage:()=>{cancelPress();field.blur()},
    onCommit:()=>{if(!q('#panel').hidden&&!panels.split())panels.back();else exitChat()},
  });
  root.addEventListener('focusout',()=>requestAnimationFrame(dimensions));
  stage.addEventListener('house-user',({detail})=>setScope(detail));
  setScope({accountId:params.get('account')||'local',characterId:initialRole,readOnly:native});
}
setup();

function forwardStatus(data){
  const homeStatus=stage.querySelector('.pilot-home-status');
  if(homeStatus)homeStatus.textContent=data.recording?'正在听':data.preparing?'准备中…':data.state||'未连接';
  stage.querySelector('.figure-status')?.classList.toggle('is-connected',!!data.connected);
  // The settings state owns the selected device and both gauges.
  window.syncCharacterSwitcherFromPilot?.(data);
  window.syncSettingsFromPilot?.(data);
}
if(native){
  window.receivePilotState=data=>{
    if(!data?.accountId||!['xiaojing','meu'].includes(data.characterId))return;
    setScope(data);
    conv.publish(data);
    balloons.update(data);
    forwardStatus(data);
  };
  const findSession=receipt=>sessions.get(JSON.stringify([receipt?.accountId,receipt?.characterId]));
  window.receiveChatSendResult=result=>findSession(result)?.receive(result);
  window.receiveHistorySearchResult=result=>findSession(result)?.found(result);
  window.receiveHistoryDeleteResult=result=>findSession(result)?.removed(result);
  window.pilotAudioFailed=balloons.failed;
  window.pilotLocalSaveFailed=()=>notify('手机本地保存失败，请重试');
  window.setNativeKeyboardInset=(height,durationMs=250)=>{
    nativeKb=Math.max(0,Math.round(Number(height)||0));
    applyKeyboardInset(nativeKb,durationMs);
  };
  queueMicrotask(()=>post('ready'));
}
