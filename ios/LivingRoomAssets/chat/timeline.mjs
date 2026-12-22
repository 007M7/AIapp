import {icon} from './icons.mjs';
import {avatars,moods,relativeDay,dateKey,stamp} from './format.mjs';

export const escapeText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
export const label=m=>m.sticker!=null?'[meu · '+(m.stickerLabel||moods[m.sticker])+']':(m.stickerId?(m.stickerLabel?'['+m.stickerLabel+']':'[表情]'):m.text);
export function face(key){
  return '<div class="face '+key+'"><img alt="" draggable="false" src="'+avatars[key]+'"></div>';
}
// Non-transparent bounds of the approved artwork (inclusive, 1254 px source).
// Each slot wraps its own image including decorative parts such as the light bulb.
const bounds=[
  [55,59,407,399],[435,75,804,385],[832,97,1205,385],
  [47,448,401,770],[436,482,797,770],[825,440,1221,769],
  [39,858,409,1165],[421,814,802,1166],[838,839,1205,1166],
  [69,261,1163,1174]
];
export function sticker(n){
  const [left,top,right,bottom]=bounds[n],pad=n===9?18:5;
  const w=right-left+1+pad*2,h=bottom-top+1+pad*2;
  const x=(left-pad)/(1254-w)*100,y=(top-pad)/(1254-h)*100;
  const style='--sprite-ratio:'+w+' / '+h+';--sheet-size:'+(1254/w*100)+'%;--sheet-at:'+x+'% '+y+'%';
  return '<span class="stickerArt" style="'+style+'" role="img" aria-label="meu · '+moods[n]+'"><i class="'+(n===9?'bread':'expression')+'"></i></span>';
}
function receipt(m){
  if(m.status==='offline')return '<span class="delivery">未发送</span>';
  if(m.status==='queued')return '<span class="delivery pending">等待发送</span>';
  if(m.status==='failed'&&m.canRetry===false)return '<span class="delivery">发送失败</span>';
  if(m.status==='failed')return '<button class="delivery" data-act="retry">'+icon.retry+'发送失败，重试</button>';
  if(m.status==='unknown')return '<span class="delivery">'+icon.wait+'送达待确认</span>';
  if(m.status==='sending')return '<span class="delivery">'+icon.wait+'发送中</span>';
  return '';
}
function citation(m,index){
  if(!m.quote)return '';
  const origin=index.get(m.quote);
  if(!origin)return '<div class="cite">'+icon.quote+'原消息不可用</div>';
  return '<button type="button" data-act="jump" class="cite" aria-label="查看原消息">'+icon.quote+'<span>'+escapeText(label(origin))+'</span></button>';
}
function renderBubble(m,conv,index){
  const live=m.clip&&!conv.missing.has(m.id);
  const words='<span class="text" dir="auto">'+escapeText(m.text)+'</span>';
  if(m.sticker!=null)return citation(m,index)+sticker(m.sticker);
  if(m.stickerId){
    const fallback=m.stickerLabel?'['+m.stickerLabel+']':'[表情]';
    return citation(m,index)+'<div class="bubble textual stickerFallback" role="img" aria-label="'+escapeText(fallback)+'"><span class="text">'+escapeText(fallback)+'</span></div>';
  }
  if(live && !m.mine){
    return '<div class="bubble"><button class="sound" aria-label="播放原声，'+(m.seconds?m.seconds+' 秒':'语音')+'" aria-expanded="'+conv.seen.has(m.id)+'" data-act="play">'+icon.wave+'<b>'+(m.seconds?m.seconds+'″':'语音')+'</b><i></i></button>'+
      (conv.seen.has(m.id)?'<div class="transcript">'+words+'</div>':'')+'</div>';
  }
  const play=live?'<button class="playOriginal" aria-label="播放我的原声" data-act="play"><i>'+icon.play+'</i></button>':'';
  return '<div class="bubble'+(live?'':' textual')+'" tabindex="0" aria-haspopup="menu">'+citation(m,index)+words+play+'</div>';
}
export function renderRows(conv,arrivedId){
  const index=new Map(conv.rows.map(m=>[m.id,m]));
  const series=(m,n)=>n && m.mine===n.mine && Math.abs(m.time-n.time)<180000 && dateKey(new Date(m.time))===dateKey(new Date(n.time));
  return conv.rows.map((m,i,rows)=>{
    const prev=series(m,rows[i-1]),next=series(m,rows[i+1]);
    const first=i===0||dateKey(new Date(m.time))!==dateKey(new Date(rows[i-1].time));
    const day=first?'<div class="day"><span>'+relativeDay(m.time)+'</span></div>':'';
    const mode=(m.sticker!=null||m.stickerId)?'sticker':m.clip&&!conv.missing.has(m.id)?m.mine?'asr':'audio':'plain';
    const cls=['entry',m.mine?'mine':'hers',mode,prev?'prev':'',next?'next':'',m.id===arrivedId?'arrived':''].filter(Boolean).join(' ');
    return day+'<article data-id="'+escapeText(m.id)+'" class="'+cls+'" aria-label="'+(m.mine?'我':escapeText(conv.name))+'">'+
      (!prev?(m.mine?'<div class="face self" aria-hidden="true"></div>':face(conv.key)):'')+'<div class="content">'+renderBubble(m,conv,index)+
      '<div class="meta"><time datetime="'+new Date(m.time).toISOString()+'">'+stamp(m.time)+'</time>'+receipt(m)+'</div></div></article>';
  }).join('');
}
