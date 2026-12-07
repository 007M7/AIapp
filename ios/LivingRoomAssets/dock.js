import { initSettings } from './settings-ui.mjs?v=20261207g';
const isEn=new URLSearchParams(location.search).get('lang')==='en';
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
  const avatar=document.createElement('span');avatar.className='splash-avatar';avatar.style.backgroundImage=`url('assets/dock-avatar-${1+Math.floor(Math.random()*4)}.png')`;effect.append(avatar);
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

initSettings({ stage: document.querySelector('.stage'), dock, toggle, isEn, setExpanded, motion });
