import {createChatEngine} from '../core/chat-engine.mjs';
import {scopedTurns,rowsFor,stickerIds,buildStickerCatalog,packet} from './messages.mjs';

const waitForReply=45000;
const sameScope=(a,b)=>a.accountId===b?.accountId&&a.characterId===b?.characterId;
const makeId=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);

// One engine per visible identity. An old callback may complete its own conversation,
// but cannot render into a different character. No request is retried by a timer.
export function createSession(scope,{post,active,changed,notice,clock=Date.now,timers={}}){
  const {accountId,characterId}=scope;
  const c={accountId,characterId,id:JSON.stringify([accountId,characterId]),key:characterId,
    readonly:!!scope.readOnly,name:scope.name||characterId,rows:[],seen:new Set(),missing:new Set(),
    draft:'',quote:null,wall:'sky',photo:null,photoBlob:null,unread:0,read:null,
    hasOlder:false,loadingHistory:false,historyError:false,canClear:false,clearing:false,thinking:false,waitingBurst:false,
    stickers:[],stickersVersion:''};
  const history=new Map(),confirmed=new Map(),batches=new Map();
  let disposed=false,search=null,clear=null,searchDelay=null,lastRows='',latestServer='',stickerCatalog=new Map();
  const engine=createChatEngine({...timers,now:clock,onFlush:flush});
  engine.setScope({...scope,readOnly:c.readonly});
  const live=()=>!disposed&&active(c);
  const note=message=>{if(live())notice(message)};
  function update({force=false,own=false}={}){
    if(disposed)return;
    const snap=engine.getSnapshot();
    const rows=rowsFor(snap,confirmed,stickerCatalog);
    const serial=JSON.stringify(rows);
    const thinking=snap.outbox.some(m=>m.status==='sending')||!!c.deviceThinking;
    const waitingBurst=!!snap.waitingBurst;
    if(!force&&serial===lastRows&&c.thinking===thinking&&c.waitingBurst===waitingBurst)return;
    lastRows=serial;c.thinking=thinking;c.waitingBurst=waitingBurst;
    const last=c.rows.at(-1);
    c.rows=rows;
    const arrived=!!last&&rows.length>0&&rows.at(-1).id!==last.id&&rows.at(-1).time>=last.time;
    if(live())changed({own,arrived});
  }
  function sync(flags){
    engine.reconcileServerTurns([...history.values()],scope);
    update(flags);
  }
  function mark(batch,res){
    for(const idem of batch.idems)engine.onSendResult({...res,accountId,characterId,idem});
  }
  function flush(batch){
    if(disposed)return;
    const group={batch,body:packet(batch,c.rows),state:'waiting',timer:null};
    batches.set(batch.primaryIdem,group);
    deliver(group);
  }
  function deliver(group){
    const {batch,body}=group;
    const fail=(code,retryable=false)=>receive({ok:false,accountId,characterId,idem:batch.primaryIdem,code,retryable});
    if(!live()||c.readonly){fail(c.readonly?'figure_unbound':'scope_changed');return}
    group.state='sending';
    group.timer=setTimeout(()=>fail('network',true),waitForReply);
    if(!post('text',body))fail('offline');
    update();
  }
  function enqueue({text='',sticker=null,stickerId=''}){
    if(!live()||c.readonly||c.clearing)return false;
    const resolvedSticker=typeof stickerId==='string'&&stickerId.trim()?stickerId.trim():(stickerIds[sticker]||'');
    const result=engine.enqueueUserMessage({text,stickerId:resolvedSticker,replyToId:c.quote||''});
    if(!result.ok)return false;
    if(!resolvedSticker&&sticker==null)c.draft='';
    c.quote=null;
    update({own:true});
    return true;
  }
  function receive(res){
    if(disposed||!sameScope(c,res))return false;
    const group=batches.get(res.idem);
    if(!group||group.state==='done'||group.state==='failed')return false;
    clearTimeout(group.timer);
    const batch=group.batch;
    if(!res.ok||!res.turnId){
      const uncertain=!!res.retryable||!!res.ok||res.httpStatus>=500||
        ['talk_in_progress','talk_unavailable','network','timeout'].includes(res.code);
      group.state=uncertain?'unknown':'failed';
      mark(batch,{...res,ok:false,retryable:uncertain});
      update();return true;
    }
    const turnId=String(res.turnId);
    const received=clock();
    group.state='done';
    confirmed.set(turnId,{items:batch.messages,received});
    mark(batch,{...res,turnId});
    const assistantStickerRaw=(typeof res.assistantStickerId==='string'&&res.assistantStickerId.trim())?res.assistantStickerId.trim():((typeof res.assistant_sticker_id==='string'&&res.assistant_sticker_id.trim())?res.assistant_sticker_id.trim():'');
    const prior=history.get(turnId);
    history.set(turnId,{turn_id:turnId,character_id:characterId,source:'app_text',
      user_text:group.body.text,at:res.at||received/1000,assistant_text:res.replyText||'',
      assistant_sticker_id:assistantStickerRaw||null,assistant_reply_to_id:res.replyToId||null,...prior});
    const stickerId=assistantStickerRaw||res.stickerId||batch.stickerId;
    if(stickerId)engine.noteStickerExchange({characterId,stickerId,actionId:'greet'});
    for(const idem of batch.idems)if(idem!==batch.primaryIdem)batches.delete(idem);
    batches.delete(batch.primaryIdem);
    sync();return true;
  }
  function retry(row){
    if(!live()||c.readonly||c.clearing)return;
    const group=[...batches.values()].find(g=>g.batch.idems.includes(row.idem));
    if(!group||group.state!=='failed'||!row.canRetry)return;
    // A retry resubmits the exact original group once, never the quote/draft now being edited.
    group.state='sending';
    deliver(group);
  }
  function merge(items){
    for(const turn of items){
      if(turn.idem&&batches.has(turn.idem)&&turn.source==='app_text'){
        receive({ok:true,accountId,characterId,idem:turn.idem,turnId:turn.turn_id,
          at:turn.at,replyText:turn.assistant_text});
      }
      const old=history.get(turn.turn_id);
      history.set(turn.turn_id,old?{...old,...turn}:turn);
    }
  }
  function publish(data){
    if(disposed||!sameScope(c,data))return;
    const changedRole=c.readonly!==!!data.readOnly;
    c.readonly=!!data.readOnly;
    if(changedRole)engine.setScope({...scope,readOnly:c.readonly});
    if(data.herName)c.name=String(data.herName);
    c.deviceThinking=!!data.thinking&&data.figureActive===true&&!c.readonly;
    c.canClear=data.chatCapabilities?.deleteScope==='app_phone';
    let stickersChanged=false;
    if(Array.isArray(data.stickers)){
      const nextVersion=String(data.stickersVersion||'');
      if(nextVersion!==c.stickersVersion||data.stickers.length!==c.stickers.length){
        c.stickersVersion=nextVersion;
        c.stickers=data.stickers.filter(s=>s&&typeof s.sticker_id==='string'&&s.enabled!==false);
        stickerCatalog=buildStickerCatalog(c.stickers);
        stickersChanged=true;
      }
    }
    if(!Array.isArray(data.turns)){update({force:changedRole||stickersChanged});return}
    const rows=scopedTurns(data.turns,c);
    const stamp=JSON.stringify([rows,!!data.hasOlder,c.stickersVersion]);
    // Audio and device telemetry arrive frequently. Avoid reflowing the timeline on every tick.
    if(stamp===latestServer&&!changedRole&&!stickersChanged){if(c.thinking!==c.deviceThinking)update();return}
    latestServer=stamp;
    c.serverHasOlder=!!data.hasOlder;
    if(!search)c.hasOlder=c.serverHasOlder;
    merge(rows);
    if(clear&&rows.length===data.turns.length)clear.readback=rows;
    sync({force:true});
  }

  function cancelQuery(){
    clearTimeout(searchDelay);
    if(search)clearTimeout(search.timer);
    search=null;c.loadingHistory=false;c.historyError=false;
  }
  function query({query='',day='',direction='backward',from=null,to=null}={},more=false){
    if(!live()||c.clearing)return;
    const dir=direction==='forward'?'forward':'backward';
    const tag=JSON.stringify([accountId,characterId,dir,query,from,to,day]);
    if(more&&search?.tag===tag&&(c.loadingHistory||search.ended))return;
    const cursor=more&&search?.tag===tag?search.cursor:null;
    cancelQuery();
    if(!more&&!query&&!day&&from==null&&to==null){c.hasOlder=!!c.serverHasOlder;update({force:true});return}
    if(!c.serverHasOlder&&!cursor&&!c.hasOlder)return;
    const reqId=makeId();
    search={tag,reqId,cursor,ended:false};
    c.loadingHistory=true;c.historyError=false;
    const send=()=>{
      if(!live()||reqId!==search?.reqId)return;
      const body={reqId,query,day,direction:dir,cursor,limit:50,character_id:characterId};
      if(from!=null&&to!=null){body.from=from;body.to=to}
      search.timer=setTimeout(()=>found({reqId,accountId,characterId,ok:false}),15000);
      if(!post('history-search',body)){
        found({reqId,accountId,characterId,ok:false});
      }
    };
    if(more)send();else searchDelay=setTimeout(send,280);
    update({force:true});
  }
  function found(res){
    if(!live()||!sameScope(c,res)||!search||res.reqId!==search.reqId)return;
    clearTimeout(search.timer);c.loadingHistory=false;
    if(!res.ok||!Array.isArray(res.turns)){
      // OpenAPI v2.3.0: invalidate stale cursor immediately on 400 bad_cursor.
      if(res.code==='bad_cursor'){search.cursor=null;search.ended=false;c.hasOlder=!!c.serverHasOlder}
      c.historyError=true;update({force:true});return;
    }
    const rows=scopedTurns(res.turns,c);
    merge(rows);
    const next=String(res.nextCursor||'');
    search.ended=!next||next===search.cursor;
    if(!search.ended)search.cursor=next;
    c.hasOlder=!search.ended;
    if(!search.query&&!search.day&&search.tag.endsWith(',"backward","",null,null,""]'))c.serverHasOlder=c.hasOlder;
    sync({force:true});
  }
  function requestClear(){
    if(!live()||clear||c.readonly)return;
    if(!c.canClear){note('暂时无法单独清空手机记录，原记录已保留');return}
    if(engine.getSnapshot().outbox.some(m=>m.status==='queued'||m.status==='sending')){
      note('请等消息发送完再试');return;
    }
    cancelQuery();
    const reqId=makeId();
    clear={reqId,readback:null};c.clearing=true;
    clear.timer=setTimeout(()=>removed({accountId,characterId,reqId,ok:false}),28000);
    update({force:true});
    if(!post('history-delete',{reqId,account_id:accountId,character_id:characterId,scope:'app_phone'})){
      removed({accountId,characterId,reqId,ok:false});
    }
  }
  function removed(res){
    if(disposed||!sameScope(c,res)||!clear||clear.reqId!==res.reqId)return;
    clearTimeout(clear.timer);
    const rows=clear.readback;clear=null;c.clearing=false;
    if(!res.ok||!rows||rows.some(t=>t.source==='app_text')){
      note('暂未确认清空结果，原记录已保留');update({force:true});return;
    }
    // Only a terminal receipt AND a fresh read may remove phone rows. Unknown sources survive.
    for(const [id,t] of history)if(t.source==='app_text')history.delete(id);
    for(const group of batches.values())clearTimeout(group.timer);
    batches.clear();confirmed.clear();c.quote=null;c.read=null;
    engine.onHistoryDeleteResult(res);
    merge(rows);sync({force:true});note('手机聊天记录已清空');
  }
  function deactivate(){
    cancelQuery();
    if(engine.getSnapshot().outbox.some(m=>m.status==='queued'))engine.flushBurst();
  }
  function destroy(){
    disposed=true;cancelQuery();
    clearTimeout(clear?.timer);
    for(const group of batches.values())clearTimeout(group.timer);
    engine.destroy();
    if(c.photo)URL.revokeObjectURL(c.photo);
    c.rows=[];history.clear();batches.clear();confirmed.clear();
  }
  return Object.assign(c,{publish,enqueue,receive,retry,requestClear,removed,query,found,
    notifyTyping:state=>engine.notifyTypingActivity(state),
    deactivate,destroy,consumeReaction:()=>engine.consumeLivingRoomReaction(characterId)});
}
