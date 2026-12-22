import {moods} from './format.mjs';

// Stable sticker IDs are separate from both the localized label and the art atlas index.
export const stickerIds=['hug','wave','goodnight','laugh','cry','cheer','shy','idea','flower','croissant'].map(x=>'meu-'+x);
export const stickerIndex=id=>{const index=stickerIds.indexOf(id);return index<0?null:index};
export function buildStickerCatalog(list){
  const map=new Map();
  if(!Array.isArray(list))return map;
  for(const item of list){
    if(!item||typeof item.sticker_id!=='string'||!item.sticker_id.trim())continue;
    if(item.enabled===false)continue;
    map.set(item.sticker_id,item);
  }
  return map;
}
export const turnAnchor=(id,mine)=>'t:'+encodeURIComponent(String(id))+':'+(mine?'user':'assistant');
export const localAnchor=idem=>'l:'+encodeURIComponent(String(idem));
const messageTime=n=>{
  const v=Number(n),ms=v>1e11?v:v*1000;
  return Number.isFinite(ms)&&ms>0&&ms<=8640000000000000?ms:0;
};
export function scopedTurns(turns,{accountId,characterId}){
  // Never infer ownership from the displayed name, selected device or a previous login.
  if(!accountId||!characterId||!Array.isArray(turns))return [];
  return turns.filter(t=>t&&typeof t.turn_id==='string'&&t.turn_id.length>0&&t.character_id===characterId&&
    (t.account_id==null||String(t.account_id)===accountId)&&messageTime(t.at));
}
export function packet(batch,rows){
  const refs=new Map(rows.map(m=>[m.id,m]));
  const reply=refs.get(batch.replyToId);
  const data={idem:batch.primaryIdem,account_id:batch.accountId,character_id:batch.characterId,
    text:batch.messages.map(m=>m.text).filter(Boolean).join('\n')};
  if(reply?.turnId)data.reply_to_id=reply.turnId;
  if(batch.stickerId)data.sticker_id=batch.stickerId;
  return data;
}
function outboxRow(m,turnId,readOnly,catalog){
  const rawStickerId=typeof m.stickerId==='string'&&m.stickerId.trim()?m.stickerId.trim():'';
  const idx=rawStickerId?stickerIndex(rawStickerId):null;
  const label=rawStickerId?(catalog?.get(rawStickerId)?.label||(idx!=null?moods[idx]:'')):'';
  return {mine:true,id:localAnchor(m.idem),idem:m.idem,time:m.at,source:'phone',text:m.text,
    sticker:idx,stickerId:rawStickerId||null,stickerLabel:label,turnId:turnId||m.turnId||null,quote:m.replyToId||null,
    status:turnId?'sent':m.code==='offline'?'offline':m.status==='uncertain'?'unknown':m.status,
    canRetry:!readOnly&&m.code!=='figure_unbound'};
}
function fromTurn(t,mine,catalog){
  const side=mine?'user':'assistant';
  const raw=t[side+'_text'];
  const text=typeof raw==='string'?raw:'';
  const src=t.source==='board_voice'?'board':t.source==='app_text'?'phone':'other';
  const clip=src==='board'&&(t['has_'+side+'_audio']===true||Number(t[side+'_audio_bytes'])>0);
  const duration=Number(t[side+'_audio_ms']);
  const reply=t[side+'_reply_to_id']??(mine?t.reply_to_id:null);
  const baseTime=messageTime(t[side+'_at'])||messageTime(t.at);
  const quote=reply?turnAnchor(reply,t.reply_to_side?t.reply_to_side==='user':!mine):null;

  if(!mine){
    const rawAst=(src==='phone'&&typeof t.assistant_sticker_id==='string')?t.assistant_sticker_id.trim():'';
    const astIdx=rawAst?stickerIndex(rawAst):null;
    const astMatched=Boolean(rawAst&&(astIdx!=null||catalog?.has(rawAst)));
    const astLabel=astMatched?(catalog?.get(rawAst)?.label||(astIdx!=null?moods[astIdx]:'')):'';
    const hasMain=Boolean(text.trim()||clip);
    if(!hasMain&&!astMatched)return null;
    if(!hasMain&&astMatched){
      return {id:turnAnchor(t.turn_id,false),turnId:t.turn_id,time:baseTime,
        mine:false,text:'',source:src,clip:false,sticker:astIdx,stickerId:rawAst,stickerLabel:astLabel,
        seconds:null,quote};
    }
    const textRow={id:turnAnchor(t.turn_id,false),turnId:t.turn_id,time:baseTime,
      mine:false,text,source:src,clip,sticker:null,stickerId:null,stickerLabel:'',
      seconds:clip&&duration>0&&Number.isFinite(duration)?Math.ceil(duration/1000):null,quote};
    if(!astMatched)return textRow;
    const stickerRow={id:turnAnchor(t.turn_id,false)+':sticker',turnId:t.turn_id,time:baseTime,
      mine:false,text:'',source:src,clip:false,sticker:astIdx,stickerId:rawAst,stickerLabel:astLabel,
      seconds:null,quote:null,isCompanionSticker:true};
    return [textRow,stickerRow];
  }

  const candidateSticker=src==='phone'?(t.user_sticker_id??t.sticker_id):null;
  const rawStickerId=typeof candidateSticker==='string'&&candidateSticker.trim()?candidateSticker.trim():'';
  const sticker=rawStickerId?stickerIndex(rawStickerId):null;
  const isStickerTurn=!!rawStickerId||(src==='phone'&&t.msg_type==='sticker');
  const resolvedStickerId=rawStickerId||(isStickerTurn?'unknown-sticker':'');
  const stickerLabel=rawStickerId?(catalog?.get(rawStickerId)?.label||(sticker!=null?moods[sticker]:'')):(isStickerTurn?'表情':'');
  // A reply in progress never gets a placeholder chat bubble. Unknown/retired user stickers gracefully degrade instead of vanishing.
  if(!text.trim()&&!clip&&sticker==null&&!isStickerTurn)return null;
  return {id:turnAnchor(t.turn_id,true),turnId:t.turn_id,time:baseTime,
    mine:true,text,source:src,clip,sticker,stickerId:resolvedStickerId||null,stickerLabel,
    seconds:clip&&duration>0&&Number.isFinite(duration)?Math.ceil(duration/1000):null,quote};
}

// The native service may return just one turn for a burst. Retain the original bubbles,
// their individual send times and anchors when that same turn is echoed by history.
export function rowsFor(snapshot,confirmed,catalog){
  const rows=[],aliases=new Map(),emitted=new Set();
  for(const t of snapshot.turns){
    const local=confirmed.get(t.turn_id);
    if(local){
      for(const item of local.items){
        emitted.add(item.idem);
        rows.push(outboxRow(item,t.turn_id,snapshot.readOnly,catalog));
      }
      aliases.set(turnAnchor(t.turn_id,true),localAnchor(local.items.at(-1).idem));
    }else{
      const question=fromTurn(t,true,catalog);
      if(question)rows.push(question);
    }
    const answer=fromTurn(t,false,catalog);
    if(answer){
      const answerRows=Array.isArray(answer)?answer:[answer];
      for(const row of answerRows){
        if(local)row.time=Math.max(row.time,local.received,local.items.at(-1).at);
        rows.push(row);
      }
    }
  }
  for(const m of snapshot.outbox)if(!emitted.has(m.idem))rows.push(outboxRow(m,null,snapshot.readOnly,catalog));
  const ids=new Set(rows.map(m=>m.id));
  for(const row of rows){
    if(!row.quote)continue;
    row.quote=aliases.get(row.quote)||row.quote;
    if(!ids.has(row.quote)&&row.quote.endsWith(':assistant')){
      const key=row.quote.replace(/:assistant$/,':user');
      if(ids.has(key))row.quote=key;
    }
  }
  return rows.sort((a,b)=>a.time-b.time||String(a.turnId||a.id).localeCompare(String(b.turnId||b.id))||(a.mine===b.mine?0:a.mine?-1:1)||((a.isCompanionSticker?1:0)-(b.isCompanionSticker?1:0)));
}
export function stickerLabel(id,catalog){
  const clean=typeof id==='string'?id.trim():'';
  if(!clean)return '';
  const remote=catalog?.get(clean)?.label;
  const index=stickerIndex(clean);
  if(index!=null)return '[meu · '+(remote||moods[index])+']';
  return remote?'['+remote+']':'[表情]';
}
