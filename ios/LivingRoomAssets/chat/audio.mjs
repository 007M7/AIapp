import {icon} from './icons.mjs';

// Playback uses only the native original associated with this turn, never speech synthesis.
export function nativePlayback(feed,get,post,unavailable){
  let key='',state='idle',last=null,pauseOnStart=false;
  function refresh(){
    for(const button of feed.querySelectorAll('[data-act=play]')){
      const id=button.closest('article').dataset.id;
      const current=last?.scope===get().id&&last.id===id&&last.key===key;
      const mine=button.classList.contains('playOriginal');
      const playing=current&&state==='playing',loading=current&&state==='loading';
      const label=(playing?'暂停':loading?'加载':current&&state==='paused'?'继续播放':'播放')+
        (mine?'我的':'')+'原声'+(!mine&&button.querySelector('b').textContent.endsWith('″')?
          '，'+button.querySelector('b').textContent.replace('″',' 秒'):'');
      button.setAttribute('aria-label',label);
      button.setAttribute('aria-busy',String(!!loading));
      button.classList.toggle('playing',!!playing);
      button.querySelector('i').innerHTML=playing?icon.pause:(current||mine?icon.play:'');
    }
  }
  function update(data){
    key=data.audioKey||'';state=data.audioState||'idle';
    if(pauseOnStart&&key===last?.key&&state==='playing')stop();
    refresh();
  }
  function toggle(item){
    if(!item.clip||!item.turnId)return;
    const side=item.mine?'user':'assistant';
    const body={id:item.turnId,side};
    pauseOnStart=false;
    last={scope:get().id,id:item.id,key:item.turnId+':'+side,body};
    if(!post('audio',body))failed();
  }
  function failed(){
    if(last&&last.scope===get().id)unavailable(last.id);
    last=null;pauseOnStart=false;
  }
  function stop(){
    if(!last||key!==last.key)return;
    if(state==='loading'){pauseOnStart=true;return}
    if(state==='playing'){pauseOnStart=false;post('audio',last.body)}
  }
  return {refresh,update,toggle,failed,stop};
}
