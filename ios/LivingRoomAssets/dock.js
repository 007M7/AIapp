import { initSettings } from './settings-ui.mjs?v=20261222p';
const params = new URLSearchParams(location.search);
const isEn = params.get('lang') === 'en';
let activeCharacter = params.get('character') === 'xiaojing' ? 'xiaojing' : 'meu';
const isNative = window.nativePilot === true;
const nativeSend = (type, extras = {}) => {
  if (isNative) window.webkit?.messageHandlers?.pilot?.postMessage({ type, ...extras });
};
const dock=document.querySelector('.dock');
const toggle=dock.querySelector('.dock-toggle');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
function setExpanded(expanded){
  dock.classList.toggle('is-expanded',expanded);
  toggle.setAttribute('aria-expanded',String(expanded));
  toggle.setAttribute('aria-label',expanded?(isEn?'Collapse menu':'收起菜单'):(isEn?'Expand menu':'展开菜单'));
  for(const button of dock.querySelectorAll('.dock-item:not(.dock-toggle)'))button.tabIndex=expanded?0:-1;
}
setExpanded(false);
toggle.addEventListener('click',()=>setExpanded(!dock.classList.contains('is-expanded')));
dock.addEventListener('click',event=>{
  const button=event.target.closest('.dock-item');
  if(!button||!dock.contains(button)||button===toggle)return;
  dock.querySelectorAll('.dock-splash').forEach(item=>item.remove());
  const effect=document.createElement('span');effect.className='dock-splash';effect.setAttribute('aria-hidden','true');
  const avatar=document.createElement('span');avatar.className='splash-avatar';
  avatar.style.backgroundImage=activeCharacter==='meu'
    ? `url('assets/aimeu-icon-1024.png')`
    : `url('assets/dock-avatar-${1+Math.floor(Math.random()*4)}.png')`;
  effect.append(avatar);
  for(let i=0;i<7;i++){const drop=document.createElement('span');drop.className='splash-drop';drop.style.setProperty('--i',i);effect.append(drop)}
  button.append(effect);
  if(motion.matches)setTimeout(()=>effect.remove(),250);else avatar.addEventListener('animationend',()=>effect.remove(),{once:true});
});

const status=document.querySelector('.figure-status');
const avatar=status.querySelector('.status-avatar');
avatar.addEventListener('click',()=>{
  const collapsed=status.classList.toggle('is-collapsed');
  avatar.setAttribute('aria-expanded',String(!collapsed));
  avatar.setAttribute('aria-label',collapsed?(isEn?'Expand status':'展开状态'):(isEn?'Collapse status':'收起状态'));
});

// Minimal horizontal character switcher inside .figure-status.
// Hidden completely when only ['meu'] is unlocked so accounts without a figure never see Xiaojing.
const switcher=document.createElement('div');
switcher.className='character-switcher';
switcher.hidden=true;
switcher.setAttribute('role','group');
switcher.setAttribute('aria-label',isEn?'Switch companion':'切换伙伴');
switcher.style.cssText='display:flex;gap:6px;margin-top:6px;align-items:center;';
const statusContent=status.querySelector('.status-content');
if(statusContent)statusContent.append(switcher);

let switcherSignature='';
function renderCharacterSwitcher(data){
  if(data?.characterId==='xiaojing'||data?.characterId==='meu')activeCharacter=data.characterId;
  const unlocked=Array.isArray(data?.unlockedCharacters)?data.unlockedCharacters.filter(id=>id==='meu'||id==='xiaojing'):[];
  const signature=JSON.stringify([activeCharacter,unlocked,data?.characterNames]);
  if(signature===switcherSignature)return;
  switcherSignature=signature;
  if(unlocked.length<=1){
    switcher.hidden=true;
    switcher.replaceChildren();
    return;
  }
  const names=data?.characterNames||{meu:'meu',xiaojing:isEn?'Xiaojing':'小鲸'};
  switcher.hidden=false;
  switcher.replaceChildren();
  for(const cid of unlocked){
    const btn=document.createElement('button');
    btn.type='button';
    btn.className='character-switch-btn';
    btn.dataset.characterId=cid;
    const active=cid===activeCharacter;
    btn.setAttribute('aria-pressed',String(active));
    btn.textContent=names[cid]||cid;
    btn.style.cssText=active
      ? 'padding:3px 9px;border-radius:999px;border:1px solid #3779bf;background:#3779bf;color:#fff;font-size:11px;font-weight:600;line-height:1.2;cursor:pointer;'
      : 'padding:3px 9px;border-radius:999px;border:1px solid rgba(55,121,191,0.3);background:rgba(255,255,255,0.86);color:#1f4f93;font-size:11px;font-weight:500;line-height:1.2;cursor:pointer;';
    btn.addEventListener('click',()=>{
      if(cid===activeCharacter)return;
      if(isNative)nativeSend('switch-character',{character_id:cid});
    });
    switcher.append(btn);
  }
}
window.syncCharacterSwitcherFromPilot=renderCharacterSwitcher;

if (isNative || !document.body.classList.contains('abode')) initSettings({ stage: document.querySelector('.stage'), dock, toggle, isEn, setExpanded, motion });
