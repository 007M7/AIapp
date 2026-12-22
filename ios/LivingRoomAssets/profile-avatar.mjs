import {readPortrait,writePortrait} from './wallpaper-storage.mjs';
import {initialPortrait,adjustPortrait,frameFromTouches,encodePortrait} from './core/portrait-crop.mjs';

const camera='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 1.9-3h6.2L17 7h2.7A2.3 2.3 0 0 1 22 9.3v8.4a2.3 2.3 0 0 1-2.3 2.3H4.3A2.3 2.3 0 0 1 2 17.7V9.3A2.3 2.3 0 0 1 4.3 7Z"/><circle cx="12" cy="13" r="3.8"/></svg>';
const photo='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.7"/><path d="m3.5 17 4.3-4.2 3.4 3.3 4.9-5.5 4.5 4.7"/></svg>';
const restore='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5v5h5m-4.6 0a9 9 0 1 1 1.5 7"/></svg>';
const node=(tag,cls,word)=>{
  const n=document.createElement(tag);
  n.className=cls;
  if(word!=null)n.textContent=word;
  return n;
};
function button(cls,title,click,icon=''){
  const b=node('button',cls);
  b.type='button';
  if(icon)b.innerHTML=icon;
  b.append(document.createTextNode(title));
  b.onclick=click;
  return b;
}

// Some touch browsers discard the click immediately following a fast pan.
// Commit only a tap that starts and ends on the same editor button, once.
function enableEditorTaps(editor){
  let start=null;
  editor.addEventListener('touchstart',event=>{
    const button=event.target.closest('button');
    const finger=event.touches[0];
    start=button&&!button.disabled&&event.touches.length===1
      ? {button,x:finger.clientX,y:finger.clientY} : null;
  },{passive:true});
  editor.addEventListener('touchcancel',()=>{start=null});
  editor.addEventListener('touchend',event=>{
    const tap=start;
    start=null;
    if(!tap||event.touches.length||!event.cancelable)return;
    const {clientX:x,clientY:y}=event.changedTouches[0];
    if(Math.hypot(x-tap.x,y-tap.y)>12||!tap.button.contains(document.elementFromPoint(x,y)))return;
    event.preventDefault();
    tap.button.click();
  },{passive:false});
}

export function createProfileAvatar({stage,settingsPage,isEn}){
  const t=(zh,en)=>isEn?en:zh;
  const title=t('更换头像','Change photo');
  const cancel=t('取消','Cancel');
  const reset=t('恢复默认头像','Use default avatar');
  const dialog=node('dialog','portrait-dialog');
  dialog.setAttribute('aria-label',title);
  settingsPage.append(dialog);
  let account='',generation=0,readRevision=0,blobURL='',originalURL='',source,ownerButton;
  let busy=false,attempt=0,initial='',loaded=false;

  function showPortrait(blob){
    const old=blobURL;
    blobURL=blob?URL.createObjectURL(blob):'';
    if(blobURL)stage.style.setProperty('--aimeu-user-photo','url("'+blobURL+'")');
    else stage.style.removeProperty('--aimeu-user-photo');
    settingsPage.classList.toggle('has-user-photo',!!blobURL);
    stage.querySelector('.chat-preview')?.classList.toggle('has-user-photo',!!blobURL);
    if(old)URL.revokeObjectURL(old);
  }

  function clearSource(){
    attempt++;
    if(source){source.onload=source.onerror=null;source.removeAttribute('src');source=null}
    if(originalURL){URL.revokeObjectURL(originalURL);originalURL=''}
  }
  function close(){
    clearSource();
    busy=false;
    if(dialog.open)dialog.close();
    dialog.replaceChildren();
    if(ownerButton?.isConnected)ownerButton.focus({preventScroll:true});
    ownerButton=null;
  }
  dialog.oncancel=e=>{e.preventDefault();if(!busy)close()};
  dialog.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();if(!busy)close()}};
  dialog.onclick=e=>{if(e.target===dialog&&!busy&&!dialog.classList.contains('editing'))close()};
  window.addEventListener('pagehide',e=>{
    close();
    if(!e.persisted){generation++;showPortrait(null)}
  });

  async function selectAccount(id){
    if(id===account)return;
    close();
    const ticket=++generation;
    account=id;
    loaded=false;
    showPortrait(null);
    if(!account||account==='local')return;
    const revision=++readRevision;
    try{
      const saved=await readPortrait(id);
      if(ticket===generation&&revision===readRevision&&saved instanceof Blob&&saved.type==='image/jpeg')showPortrait(saved);
    }catch{/* A failed read never overwrites an existing photo. */}
    if(ticket===generation&&revision===readRevision){
      loaded=true;
      const options=dialog.querySelector('.portrait-options');
      if(dialog.open&&!busy&&blobURL&&options)options.append(button('portrait-action',reset,confirmReset,restore));
    }
  }
  function avatarButton(letter,detail=false){
    const b=button('profile-avatar-button'+(detail?' profile-avatar-detail':''),'',()=>{
      if(!account||account==='local')return;
      initial=letter;ownerButton=b;
      sheet();
      dialog.showModal();
    });
    b.setAttribute('aria-label',title);
    b.setAttribute('aria-haspopup','dialog');
    b.disabled=!account||account==='local';
    const picture=node('span',(detail?'settings-sub-hero-avatar':'settings-user-avatar')+' user-photo',letter);
    picture.setAttribute('aria-hidden','true');
    const cap=node('span','avatar-camera');cap.innerHTML=camera;
    b.append(picture,cap);
    return b;
  }
  async function persist(crop,err){
    if(busy||!account||!dialog.open)return;
    const ticket=generation,scope=account;
    busy=true;readRevision++;
    const controls=dialog.querySelectorAll('button,input');
    controls.forEach(b=>b.disabled=true);
    err.textContent=t('保存中…','Saving…');
    try{
      const blob=crop?await encodePortrait(source,crop):null;
      if(ticket!==generation||!dialog.open)return;
      await writePortrait(scope,blob);
      if(ticket!==generation)return;
      loaded=true;showPortrait(blob);close();
    }catch{
      if(ticket!==generation||!dialog.open)return;
      busy=false;
      controls.forEach(b=>b.disabled=false);
      err.textContent=t('保存失败，请检查本机空间后重试。','Could not save. Check available storage and try again.');
    }
  }
  function warning(){
    const p=node('p','portrait-feedback');
    p.setAttribute('role','status');return p;
  }

  function sheet(reason=''){
    clearSource();
    dialog.classList.remove('editing');
    const body=node('section','portrait-sheet');
    const heading=node('div','portrait-choice-header');
    const thumb=node('span','settings-user-avatar user-photo',initial);
    thumb.setAttribute('aria-hidden','true');
    const copy=node('div','portrait-copy');
    copy.append(node('strong','',title),node('span','',t('仅保存在本机','Saved on this device only')));
    heading.append(thumb,copy);
    const group=node('div','portrait-options'),err=warning();
    err.textContent=reason;
    const input=node('input','portrait-picker');
    input.type='file';input.accept='image/*';input.hidden=true;
    input.onchange=()=>{
      const file=input.files?.[0];input.value='';
      if(file&&input.isConnected&&dialog.open)load(file);
    };
    const pick=useCamera=>{
      if(useCamera)input.setAttribute('capture','user');else input.removeAttribute('capture');
      input.click();
    };
    const mobileCamera='capture' in input&&matchMedia('(pointer:coarse)').matches;
    group.append(button('portrait-action',mobileCamera?t('从相册选择','Photo Library'):t('选择照片','Choose photo'),()=>pick(false),photo));
    if(mobileCamera)group.append(button('portrait-action',t('拍照','Take photo'),()=>pick(true),camera));
    if(loaded&&blobURL)group.append(button('portrait-action',reset,confirmReset,restore));
    body.append(heading,err,group,button('portrait-close',cancel,close),input);
    dialog.replaceChildren(body);
    if(dialog.open)group.firstChild.focus({preventScroll:true});
  }

  function confirmReset(){
    const sheetBody=node('section','portrait-sheet confirm');
    const err=warning();
    const heading=node('strong','',t('恢复默认头像？','Use the default avatar?'));
    const b=button('portrait-action reset',reset,()=>persist(null,err));
    sheetBody.append(node('span','settings-user-avatar',initial),heading,err,b,button('portrait-close',cancel,close));
    dialog.replaceChildren(sheetBody);
    sheetBody.lastChild.focus({preventScroll:true});
  }
  function load(file){
    clearSource();
    const ticket=attempt;
    const failure=()=>{if(ticket===attempt&&dialog.open)sheet(t('这张照片无法打开，换一张试试。','Unable to open this photo. Try another.'))};
    if(!file.size||file.type==='image/svg+xml'||(file.type&&!file.type.startsWith('image/'))){failure();return}
    const loading=node('section','portrait-sheet');
    const status=warning();
    status.textContent=t('正在打开照片…','Opening photo…');
    loading.append(status,button('portrait-close',cancel,close));
    dialog.replaceChildren(loading);
    loading.lastChild.focus({preventScroll:true});
    source=new Image();
    source.alt='';source.draggable=false;
    source.onload=()=>{
      if(ticket!==attempt||!dialog.open)return;
      if(!source.naturalWidth||!source.naturalHeight){failure();return}
      editor(source);
    };
    source.onerror=failure;
    originalURL=URL.createObjectURL(file);
    source.src=originalURL;
  }

  function editor(image){
    dialog.classList.add('editing');
    const page=node('section','portrait-editor');
    const header=node('header','portrait-editor-top');
    const apply=button('portrait-done',t('完成','Done'),()=>persist(frame,err));
    header.append(button('portrait-cancel',cancel,close),node('strong','',t('调整头像','Adjust photo')),apply);
    const field=node('div','portrait-field');
    const guide=node('div','portrait-guide');
    guide.append(image);
    field.append(guide);
    field.tabIndex=0;
    field.setAttribute('aria-label',t('拖动或用方向键移动照片，双指缩放','Drag or use the arrow keys to move. Pinch to zoom.'));
    const bar=node('div','portrait-tools');
    const slider=node('input','portrait-zoom');
    slider.type='range';slider.min='1';slider.max='4';slider.value='1';slider.step='0.01';
    slider.setAttribute('aria-label',t('缩放照片','Zoom'));
    const err=warning();
    const options=node('div','portrait-editor-options');
    const scale=node('div','portrait-scale');
    const less=button('portrait-step','−',()=>zoom(frame.zoom-.25));
    const more=button('portrait-step','+',()=>zoom(frame.zoom+.25));
    less.setAttribute('aria-label',t('缩小','Zoom out'));more.setAttribute('aria-label',t('放大','Zoom in'));
    scale.append(less,slider,more);
    options.append(button('portrait-other',t('重选','Choose again'),()=>sheet()),
      node('span','',t('移动与缩放','Move and scale')),
      button('portrait-center',t('还原','Reset'),()=>{frame=original;draw()}));
    bar.append(err,scale,options);
    page.append(header,field,bar);
    enableEditorTaps(page);
    dialog.replaceChildren(page);

    const original=initialPortrait(image.naturalWidth,image.naturalHeight);
    let frame=original;
    const pointers=new Map();
    function draw(){
      const {x,y,size,width,height,zoom}=frame;
      Object.assign(image.style,{width:100*width/size+'%',height:100*height/size+'%',
        left:-100*x/size+'%',top:-100*y/size+'%'});
      slider.value=String(zoom);
      slider.setAttribute('aria-valuetext',Math.round(zoom*100)+'%');
    }
    function zoom(factor){
      if(busy)return;
      frame=adjustPortrait(frame,factor);
      draw();
    }
    slider.oninput=()=>zoom(Number(slider.value));
    function point(e){
      const rect=guide.getBoundingClientRect();
      return {x:(e.clientX-rect.left)/rect.width,y:(e.clientY-rect.top)/rect.height};
    }
    field.onpointerdown=e=>{
      if(busy||e.button!==0||pointers.size>=2)return;
      e.preventDefault();
      field.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,point(e));
      field.classList.add('moving');
    };
    field.onpointermove=e=>{
      if(busy||!pointers.has(e.pointerId))return;
      const previous=[...pointers.values()];
      pointers.set(e.pointerId,point(e));
      frame=frameFromTouches(frame,previous,[...pointers.values()]);
      draw();
    };
    field.onpointerup=field.onpointercancel=field.onlostpointercapture=e=>{
      pointers.delete(e.pointerId);
      if(!pointers.size)field.classList.remove('moving');
    };
    field.onkeydown=e=>{
      const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if(!dir||busy)return;
      e.preventDefault();
      const step=e.shiftKey ? .10 : .025;
      frame=adjustPortrait(frame,frame.zoom,{x:0,y:0},{x:dir[0]*step,y:dir[1]*step});
      draw();
    };
    draw();
    field.focus({preventScroll:true});
  }
  return {avatarButton,selectAccount,close};
}
