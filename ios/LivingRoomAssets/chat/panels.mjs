import {icon} from './icons.mjs';
import {dateKey,relativeDay,stamp,backgrounds} from './format.mjs';
import {label,face,escapeText} from './timeline.mjs';
import {createCrop} from './crop.mjs';


const topbar=(name,right='')=>'<header class="navbar"><button data-op="back" class="round" aria-label="返回">'+icon.back+'</button><strong>'+name+'</strong>'+(right||'<span></span>')+'</header>';
const dateString=value=>{
  const [year,month,day]=value.split('-').map(Number);
  return new Date(year,month-1,day);
};
function highlight(text,query){
  if(!query)return escapeText(text);
  const i=text.toLowerCase().indexOf(query.toLowerCase());
  if(i<0)return escapeText(text);
  return escapeText(text.slice(0,i))+'<mark>'+escapeText(text.slice(i,i+query.length))+'</mark>'+escapeText(text.slice(i+query.length));
}
export function makePanels({chat,get,notify,focusRow,stopAudio,changeWall,onHistory,onQuery}){
  const root=chat.getRootNode(),q=(s,el=root)=>el.querySelector(s);
  const queryChanged=()=>onQuery?.({query:search.keyword.trim(),day:search.day});
  const panel=q('#panel',chat),surface=q('.surface',chat);
  let page='',search={},calendarMonth,selected='',temp=null,previewSource='',abortCrop;
  let wide=false,collapsed=false,autoSide=false,backToSearch=false;
  const split=()=>page==='find'&&wide;
  const toggle=state=>{
    chat.classList.remove('darkProof');panel.hidden=!state;
    surface.inert=state&&!split();chat.classList.toggle('inPanel',state&&!split());
    chat.classList.toggle('split',state&&split());
    if(split())q('#restoreSearch').hidden=true;
  };
  function start(name,html){
    if(name!=='find'||!wide)stopAudio();
    page=name;panel.className='panel '+name;panel.innerHTML=html;toggle(true);
    panel.onclick=onClick;
  }
  function clearTemp(){
    if(temp?.url)URL.revokeObjectURL(temp.url);
    temp=null;
  }
  function close(reset=false){
    abortCrop?.();abortCrop=null;
    clearTemp();previewSource='';page='';panel.innerHTML='';panel.onclick=null;toggle(false);
    if(reset){collapsed=false;wide=false;autoSide=false;backToSearch=false;search={}}
    else if(wide&&!collapsed&&get()?.rows.length)find(true,true);
  }
  function back(){
    if(split()){collapsed=true;close();return}
    if(page==='find'&&q('#calendar')&&!q('#calendar').hidden){q('#calendar').hidden=true;q('#calendarBtn').setAttribute('aria-expanded','false');return}
    if(page==='inspect'&&previewSource==='crop'){clearTemp();editor();return}
    if(page==='inspect'){wallpaper(true);return}
    if(page==='crop'){abortCrop?.();abortCrop=null;wallpaper(true);return}
    close();
  }
  function find(resume,ambient=false){
    if(wide&&chat.classList.contains('split')&&!ambient){q('#keyword').focus({preventScroll:true});autoSide=false;return}
    if(wide)collapsed=false;
    autoSide=ambient;
    if(!resume||search.role!==get().id){search={keyword:'',day:'',top:0,role:get().id,focus:''};q('#restoreSearch').hidden=true}
    const header=wide?'<header class="navbar sidebarHeader"><strong>聊天记录</strong><button type="button" class="iconButton" data-op="back" title="收起记录" aria-label="收起记录">'+icon.sidebar+'</button></header>':topbar('查找记录');
    start('find',header+
      '<div class="searchLine"><label class="searchInput">'+icon.search+'<input id="keyword" type="search" placeholder="搜索聊天记录" aria-label="搜索聊天记录" autocomplete="off" enterkeyhint="search"><button id="clean" data-op="clean" aria-label="清除关键词" hidden>'+icon.close+'</button></label>'+
      '<button class="calendarBtn" aria-label="按日期查找" data-op="calendar" id="calendarBtn" aria-expanded="false">'+icon.calendar+'</button></div>'+
      '<div id="calendar" hidden></div><div id="foundInfo"></div><section id="matches" aria-label="查找结果"></section>');
    const input=q('#keyword');input.value=search.keyword;
    input.oninput=()=>{search.keyword=input.value;search.focus='';autoSide=false;queryChanged();results()};
    input.onfocus=()=>{q('#calendar').hidden=true;q('#calendarBtn').setAttribute('aria-expanded','false')};
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();input.blur()}};
    results();
    if(resume)q('#matches').scrollTop=search.top;
    if(wide&&ambient&&!search.day&&!search.keyword&&chat.clientHeight>700){
      calendarMonth=new Date();calendarMonth.setDate(1);calendar();
    }
  }
  function dates(rows){
    const days=new Map();
    for(const row of rows){
      const key=dateKey(new Date(row.time));
      if(!days.has(key))days.set(key,[]);
      days.get(key).push(row);
    }
    const focused=get().rows.find(r=>r.id===search.focus);
    const active=focused?dateKey(new Date(focused.time)):days.keys().next().value;
    q('#foundInfo').innerHTML='<span>最近对话</span>';
    q('#matches').innerHTML=Array.from(days,([key,items])=>{
      const newest=items[0],first=items.at(-1);
      const recent=newest.clip&&!newest.mine?'[语音]':label(newest);
      return '<button class="result summaryRow" aria-current="'+(key===active)+'" data-go="'+escapeText(first.id)+'">'+
        '<div><div class="resultMeta"><b>'+relativeDay(newest.time)+'</b><time>'+stamp(newest.time)+'</time></div>'+
        '<div class="matchesText" dir="auto">'+escapeText(recent)+'</div></div></button>';
    }).join('');
  }
  function results(){
    listMatches();
    const c=get();
    if(c.hasOlder||c.loadingHistory||c.historyError){
      const more=document.createElement('button');
      more.className='moreHistory';more.dataset.op='older';more.disabled=!!c.loadingHistory;
      more.textContent=c.loadingHistory?'正在查找…':c.historyError?'重新查找':'查找更早记录';
      q('#matches').appendChild(more);
    }
  }
  function listMatches(){
    const c=get(),word=search.keyword.trim(),day=search.day;
    const day0=day?dateString(day):null;
    const day1=day?new Date(day0.getFullYear(),day0.getMonth(),day0.getDate()+1):null;
    const rows=c.rows.filter(r=>(!day||(r.time>=day0.getTime()&&r.time<day1.getTime()))&&label(r).toLowerCase().includes(word.toLowerCase()));
    if(!day)rows.sort((a,b)=>(b.time-a.time)||String(a.turnId||a.id).localeCompare(String(b.turnId||b.id))||(a.mine===b.mine?0:a.mine?-1:1));
    q('#clean').hidden=!search.keyword;
    if(wide&&!day&&!word&&rows.length){dates(rows);return}
    q('#foundInfo').innerHTML=(day?'<button data-op="cancelDate" aria-label="清除日期">'+day.replaceAll('-','.')+icon.close+'</button>':'<span>'+(word?'查找结果':'全部记录')+'</span>')+
      '<small>'+rows.length+' 条</small>';
    q('#matches').innerHTML=rows.length?rows.map(m=>{
      const date=day?'':relativeDay(m.time)+' ';
      return '<button class="result" aria-current="'+(m.id===search.focus)+'" data-go="'+escapeText(m.id)+'">'+(m.mine?'<div class="face self">我</div>':face(c.key))+
        '<div><div class="resultMeta"><b>'+(m.mine?'我':escapeText(c.name))+'</b><time>'+date+stamp(m.time)+'</time></div>'+
        '<div class="matchesText" dir="auto">'+highlight(label(m),word)+'</div></div></button>';
    }).join(''):'<div class="noResults">'+icon.search+'<span>'+(word||day?'没找到相关消息':'还没有聊天记录')+'</span></div>';
  }
  function calendar(){
    const dates=new Set(get().rows.map(m=>dateKey(new Date(m.time))));
    const box=q('#calendar'),month=calendarMonth.getMonth(),year=calendarMonth.getFullYear();
    const start=new Date(year,month,1);
    const total=new Date(year,month+1,0).getDate();
    const current=new Date();current.setDate(1);current.setHours(0,0,0,0);
    let days='<span></span>'.repeat((start.getDay()+6)%7);
    for(let i=1;i<=total;i++){
      const date=dateKey(new Date(year,month,i)),has=dates.has(date);
      days+='<button class="'+(has?'recorded ':'')+(date===dateKey(new Date())?'today':'')+'" aria-pressed="'+(date===search.day)+'" aria-label="'+date+'" data-date="'+date+'" '+(has?'':'disabled')+'>'+i+'</button>';
    }
    box.innerHTML='<div class="calMonth"><button class="iconButton" data-op="prev" aria-label="上个月">'+icon.back+'</button><strong>'+year+' 年 '+(month+1)+' 月</strong><button data-op="next" class="iconButton" aria-label="下个月" '+(start>=current?'disabled':'')+'>'+icon.forward+'</button></div>'+
      '<div class="week">'+Array.from('一二三四五六日',d=>'<span>'+d+'</span>').join('')+days+'</div>';
    box.hidden=false;q('#calendarBtn').setAttribute('aria-expanded','true');
  }
  function wallpaper(stay=false){
    const c=get();
    previewSource='';
    if(!stay)selected=c.wall;
    const options=backgrounds.concat(c.photo?[['photo','我的照片']]:[]);
    const tiles=options.map(([type,title])=>'<button class="tile" data-choose="'+type+'" aria-pressed="'+(type===selected)+'"><i data-paper="'+type+'"><b>'+icon.check+'</b></i>'+title+'</button>').join('');
    start('picker',topbar('聊天壁纸')+
      '<div class="paperProof" inert></div>'+
      '<section class="palette"><div class="paperTiles">'+tiles+
      '<button class="tile albumTile" data-op="album"><i>'+icon.photo+'</i>相册</button></div>'+
      '<input id="picture" type="file" accept="image/*" aria-label="选择照片" hidden>'+
      '<div class="actions"><button class="secondary" data-op="back">取消</button><button class="primary" data-op="apply">应用壁纸</button></div></section>');
    livePaper(selected);
    if(c.photo)q('.tile [data-paper="photo"]',panel).style.backgroundImage='url("'+c.photo+'")';
    q('#picture').onchange=e=>{
      const photo=e.target.files?.[0];
      if(!photo)return;
      if(photo.type &&!photo.type.startsWith('image/')){notify('请选择照片');return}
      editor(photo);
    };
  }
  let frameImage=null;
  function editor(file){
    if(file){
      abortCrop?.();abortCrop=null;
      frameImage=createCrop(file);abortCrop=()=>{frameImage?.dispose();frameImage=null};
    }
    start('crop',topbar('裁剪壁纸')+
      '<div class="cropHolder"><div class="cropCanvas"><img id="photo" alt="所选照片" draggable="false"><div class="cutbox" role="group" aria-label="取景框"><div data-grip="top"></div><div data-grip="bottom"></div></div></div><span class="loading">正在打开照片…</span></div>'+
      '<div class="cropControls"><label for="zoom">取景框高度</label><input id="zoom" type="range" min="20" max="100" step="1" value="92"></div>'+
      '<div class="actions cropActions"><button class="secondary" data-op="back">取消</button><button class="secondary" id="cropNow" data-op="cropNow" disabled>预览</button><button data-op="applyCrop" class="primary" disabled>应用壁纸</button></div>');
    frameImage.mount(panel,chat);
  }
  async function stageCrop(direct=false){
    const frame=frameImage,button=q('#cropNow');
    if(!frame||button.disabled)return;
    button.disabled=true;q('[data-op=applyCrop]').disabled=true;button.textContent='裁剪中…';
    try{
      const blob=await frame.cut();
      if(frame!==frameImage||page!=='crop'||!button.isConnected)return;
      clearTemp();temp={blob,url:URL.createObjectURL(blob)};
      if(direct){previewSource='crop';apply()}else inspect();
    }catch{
      if(button.isConnected){notify('裁剪失败，试试缩小取景框');button.disabled=false;q('[data-op=applyCrop]').disabled=false;button.textContent='预览'}
    }
  }
  function inspect(){
    previewSource='crop';
    start('inspect',topbar('壁纸预览')+'<div class="paperProof" inert></div>'+
       '<div class="actions"><button class="secondary" data-op="back">继续调整</button><button data-op="apply" class="primary">应用壁纸</button></div>');
    livePaper('photo');
  }
  function livePaper(src){
    panel.classList.remove('darkWall','photo');chat.classList.remove('darkProof');
    q('.wall',panel)?.remove();q('.paperProof').replaceChildren();
    const messages=document.createElement('div');messages.className='sample';
    // Use the same bubble elements; never render a different template just for the wallpaper.
    const entries=Array.from(q('#entries').querySelectorAll('article')).slice(-8);
    for(const item of entries){
      const copy=item.cloneNode(true);
      copy.classList.remove('arrived','highlight');
      copy.querySelectorAll('[tabindex],button').forEach(el=>el.tabIndex=-1);
      messages.appendChild(copy);
    }
    panel.classList.toggle('photo',src!=='sky');panel.classList.toggle('darkWall',src==='lighthouse');chat.classList.toggle('darkProof',src==='lighthouse');
    const bg=document.createElement('div');bg.className='wall';bg.dataset.paper=src;
    if(src==='photo')bg.style.backgroundImage='url("'+(temp?.url||get().photo)+'")';
    panel.prepend(bg);q('.paperProof').appendChild(messages);
    const area=q('.paperProof');
    while(messages.scrollHeight>area.clientHeight-26&&messages.childElementCount>1)messages.firstElementChild.remove();
    const first=messages.firstElementChild;
    if(first?.classList.contains('entry')&&!q('.face',first))first.insertAdjacentHTML('afterbegin',
      first.classList.contains('hers')?face(get().key):'<div class="face self" aria-hidden="true"></div>');
  }
  function apply(){
    const c=get();
    if(previewSource==='crop'){
      if(!temp?.url)return;
      if(c.photo)URL.revokeObjectURL(c.photo);c.photo=temp.url;c.photoBlob=temp.blob;temp=null;selected='photo';
    }
    close();changeWall(selected);
  }
  function onClick(e){
    const el=e.target.closest('button');if(!el||el.disabled)return;
    const {op,go,date,choose}=el.dataset;
    if(op==='older'){onHistory?.({query:search.keyword.trim(),day:search.day});return}
    if(go){
      search.top=q('#matches').scrollTop;search.focus=go;
      if(split()){
        autoSide=true;backToSearch=true;
        for(const b of panel.querySelectorAll('[data-go]'))b.setAttribute('aria-current',String(b===el));
        focusRow(go,false);
      }else{close();focusRow(go,true)}
      return;
    }
    if(date){
      search.day=date;search.focus='';autoSide=false;
      q('#calendar').hidden=true;q('#calendarBtn').setAttribute('aria-expanded','false');queryChanged();results();
      if(split()){const first=q('[data-go]',panel);if(first)first.click()}
      return;
    }
    if(choose){
      selected=choose;livePaper(selected);
      for(const b of panel.querySelectorAll('[data-choose]'))b.setAttribute('aria-pressed',String(b===el));
      return;
    }
    if(op==='back')back();
    if(op==='clean'){search.keyword='';q('#keyword').value='';q('#keyword').focus();queryChanged();results()}
    if(op==='calendar'){
      const box=q('#calendar');
      if(!box.hidden){box.hidden=true;el.setAttribute('aria-expanded','false');return;}
      calendarMonth=search.day?dateString(search.day):new Date();calendarMonth.setDate(1);calendar();
    }
    if(op==='prev'||op==='next'){calendarMonth.setMonth(calendarMonth.getMonth()+(op==='next'?1:-1));calendar()}
    if(op==='cancelDate'){search.day='';queryChanged();results();if(wide&&!search.keyword&&chat.clientHeight>700)calendar()}
    if(op==='album')q('#picture').click();
    if(op==='applyCrop')stageCrop(true);
    if(op==='cropNow')stageCrop();
    if(op==='apply')apply();
  }
  function update(){
    if(page!=='find')return;
    const keep=q('#matches').scrollTop;
    if(!q('#calendar').hidden)calendar();
    results();q('#matches').scrollTop=keep;
  }
  function resize(){
    if(page==='picker')livePaper(selected);
    if(page==='inspect')livePaper('photo');
    const w=chat.clientWidth,h=chat.clientHeight;
    const active=chat.contains(root.activeElement)&&root.activeElement.matches('input,textarea');
    // Use the available host, not a hardware name. A software keyboard alone does not change the pane mode.
    const next=w>=960&&(active&&w===resize.width?wide:(h>=510&&w/h>=1.1));
    resize.width=w;
    if(next===wide){if(wide&&!page&&!collapsed&&get()?.rows.length)find(true,true);return}
    const wasSplit=split(),typing=q('#keyword')===root.activeElement;
    wide=next;
    if(page==='find'){
      search.top=q('#matches').scrollTop;
      if(wasSplit&&!wide&&(autoSide||root.activeElement===q('#entry'))&&!typing){
        close();q('#restoreSearch').hidden=!backToSearch;
      }else{
        find(true,false);
        if(typing)q('#keyword').focus({preventScroll:true});
      }
    }else if(wide&&!page&&!collapsed&&get()?.rows.length)find(true,true);
  }
  return {find,wallpaper,close,back,resize,update,split,searching:()=>page==='find'};
}
