const dock=document.querySelector('.dock');
const toggle=dock.querySelector('.dock-toggle');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
function setExpanded(expanded){
  dock.classList.toggle('is-expanded',expanded);
  toggle.setAttribute('aria-expanded',String(expanded));
  toggle.setAttribute('aria-label',expanded?'收起菜单':'展开菜单');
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
  avatar.setAttribute('aria-label',collapsed?'展开状态':'收起状态');
});

const settingsPage=document.createElement('section');settingsPage.className='pilot-settings';settingsPage.hidden=true;
settingsPage.innerHTML=`<div class="pilot-settings-top"><button class="pilot-settings-back" type="button" aria-label="返回客厅">‹</button><strong>设置</strong><span></span></div>
<div class="settings-body"><div class="settings-profile"><img src="assets/dock-avatar.png" alt=""><div><strong>小鲸</strong><span>和你一起的日常</span></div></div>
<div class="settings-label">我的手办</div><button class="pilot-connect" type="button"><span class="settings-device-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18l6-5-12-9m0 10 12-9-6-5"/></svg></span><span class="settings-device-copy"><strong>连接小鲸</strong><small>蓝牙连接 · 网络设置</small></span><span class="live-device-state">未连接</span><span class="settings-chevron">›</span></button>
<p class="settings-footnote">连接后，可在这里查看手办状态和调整网络。</p></div>
<section class="connect-guide" role="dialog" aria-modal="true" aria-labelledby="guide-title" hidden><div class="guide-top"><button class="guide-back" type="button" aria-label="返回设置">‹</button><strong id="guide-title">连接小鲸</strong><span></span></div><div class="guide-body"><div class="guide-portrait"><img src="assets/dock-avatar.png" alt=""></div><h2>让小鲸来到你身边</h2><p class="guide-intro">把手办放在手机附近，按一下手办按键唤醒。</p><ol class="guide-steps"><li><span>1</span><div><strong>打开蓝牙</strong><small>在 App 中搜索附近的小鲸</small></div></li><li><span>2</span><div><strong>确认连接</strong><small>根据提示按一下手办按键</small></div></li><li><span>3</span><div><strong>连接网络</strong><small>填写 2.4 GHz Wi-Fi 或手机热点信息</small></div></li></ol><p class="guide-service">当前测试版还需连接可用的互动服务。</p><p class="guide-error" role="status" aria-live="polite"></p></div><div class="guide-footer"><button class="guide-start" type="button">开始连接</button></div></section>`;
document.querySelector('.stage').append(settingsPage);
const guide=settingsPage.querySelector('.connect-guide');
const guideError=guide.querySelector('.guide-error');
dock.querySelector('[aria-label="设置"]').addEventListener('click',()=>{setTimeout(()=>{settingsPage.hidden=false;setExpanded(false)},motion.matches?0:300)});
settingsPage.querySelector('.pilot-settings-back').addEventListener('click',()=>{settingsPage.hidden=true;toggle.focus()});
settingsPage.querySelector('.pilot-connect').addEventListener('click',()=>{guide.hidden=false;guideError.textContent='';guide.querySelector('.guide-back').focus()});
guide.querySelector('.guide-back').addEventListener('click',()=>{guide.hidden=true;settingsPage.querySelector('.pilot-connect').focus()});
guide.querySelector('.guide-start').addEventListener('click',()=>{if(window.nativePilot&&window.webkit?.messageHandlers?.pilot)window.webkit.messageHandlers.pilot.postMessage({type:'settings'});else guideError.textContent='请在 iPhone App 中开始连接';});
