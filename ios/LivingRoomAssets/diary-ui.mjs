import {DiaryStore,MemoStore,PersonalDiaryStore,localDay,monthCells} from './diary.mjs';

export function initDiary(){
  const isEn=new URLSearchParams(location.search).get('lang')==='en';
  const panel=document.querySelector('#diary-panel'),trigger=document.querySelector('#wall-diary'),close=document.querySelector('#diary-close'),content=document.querySelector('#diary-content');
  let storage;try{storage=window.localStorage}catch{storage={getItem(){throw Error('unavailable')},setItem(){throw Error('unavailable')}}}
  const store=new DiaryStore(storage,{demo:false}),memos=new MemoStore(storage),personal=new PersonalDiaryStore(storage);let today=store.ensureToday(),month=today.slice(0,7),view='closed',tapTimer=null;
  function refreshBadge(){const unread=store.unread(today);trigger.classList.toggle('has-new',unread);trigger.setAttribute('aria-label',unread?(isEn?"Xiaojing's Diary, new entry":'小鲸的日记，有新日记'):(isEn?"Xiaojing's Diary":'小鲸的日记'));trigger.title=unread?(isEn?"Xiaojing's Diary · New":'小鲸的日记 · 有新日记'):(isEn?"Xiaojing's Diary":'小鲸的日记')}
  function checkDay(){const day=localDay();if(day!==today){today=store.ensureToday();refreshBadge()}}
  function showEntry(item,day){
    view='entry';panel.dataset.view='entry';content.replaceChildren();
    const nav=document.createElement('button');nav.className='diary-back';nav.textContent=isEn?'‹ Calendar':'‹ 日历';nav.addEventListener('click',calendar);
    const date=document.createElement('div');date.className='diary-date';date.textContent=day.replaceAll('-',' / ');
    const title=document.createElement('h3');title.textContent=item.title;
    const body=document.createElement('p');body.className='diary-body diary-scroll';body.textContent=item.body;body.tabIndex=0;body.setAttribute('aria-label',isEn?'Diary entry':'日记正文');
    content.append(nav,date,title,body);
  }
  function entry(day){const item=store.read(day),mine=personal.get(day),oldMemo=memos.get(day);month=day.slice(0,7);refreshBadge();const parts=[];if(item)parts.push(item.body);if(mine)parts.push((isEn?'My Diary\n':'我的日记\n')+mine);if(oldMemo)parts.push([oldMemo.title,oldMemo.text].filter(Boolean).join('\n'));showEntry({title:item?.title||(isEn?'This Day':'这一天'),body:parts.join('\n\n')||(isEn?'No entry for this day yet.':'这一天还没有日记。')},day)}
  function moveMonth(delta){const [y,m]=month.split('-').map(Number),d=new Date(y,m-1+delta,1);month=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;calendar()}
  function editDiary(day){
    view='edit';panel.dataset.view='memo';content.replaceChildren();
    const nav=document.createElement('button');nav.className='diary-back';nav.textContent=isEn?'‹ Calendar':'‹ 日历';nav.addEventListener('click',calendar);
    const date=document.createElement('div');date.className='diary-date';date.textContent=day.replaceAll('-',' / ');
    const title=document.createElement('h3');title.textContent=isEn?'My Diary':'我的日记';
    const input=document.createElement('textarea');input.className='memo-input';input.setAttribute('aria-label',isEn?'Diary content':'日记内容');input.placeholder=isEn?'Write about today…':'写下这一天的事…';input.maxLength=5000;input.value=personal.get(day);
    const status=document.createElement('div');status.className='memo-status';status.setAttribute('role','status');
    const save=document.createElement('button');save.className='memo-save';save.textContent=isEn?'Save':'保存';save.addEventListener('click',()=>{if(personal.save(day,input.value))calendar();else status.textContent=isEn?'Save failed, check browser storage.':'保存失败，请检查浏览器存储后重试。'});
    content.append(nav,date,title,input,status,save);
  }
  function memo(day){
    view='memo';panel.dataset.view='memo';content.replaceChildren();
    const nav=document.createElement('button');nav.className='diary-back';nav.textContent=isEn?'‹ Calendar':'‹ 日历';nav.addEventListener('click',calendar);
    const date=document.createElement('div');date.className='diary-date';date.textContent=day.replaceAll('-',' / ');
    const title=document.createElement('input');title.type='text';title.className='memo-title';title.setAttribute('aria-label',isEn?'Event title':'事项名称');title.placeholder=isEn?'Title, e.g. Birthday':'填写事项，例如：生日';title.maxLength=100;
    const input=document.createElement('textarea');input.className='memo-input';input.setAttribute('aria-label',isEn?'Note':'事项内容');input.placeholder=isEn?'Write about this day…':'写下这一天的事…';input.maxLength=2000;
    const existing=memos.get(day);if(existing){title.value=existing.title;input.value=existing.text}
    const save=document.createElement('button');save.className='memo-save';save.textContent=isEn?'Save':'保存';
    const status=document.createElement('div');status.className='memo-status';status.setAttribute('role','status');
    save.addEventListener('click',()=>{if(memos.save(day,title.value,input.value)){calendar()}else{status.textContent=isEn?'Save failed, check browser storage.':'保存失败，请检查浏览器存储后重试。'}});
    content.append(nav,date,title,input,status,save);
  }
  function calendar(){
    clearTimeout(tapTimer);tapTimer=null;view='calendar';panel.dataset.view='calendar';content.replaceChildren();
    const bar=document.createElement('div');bar.className='calendar-bar';const prev=document.createElement('button'),next=document.createElement('button'),heading=document.createElement('strong');prev.textContent='‹';prev.setAttribute('aria-label',isEn?'Previous month':'上个月');next.textContent='›';next.setAttribute('aria-label',isEn?'Next month':'下个月');heading.textContent=isEn?month:month.replace('-',' 年 ')+' 月';prev.addEventListener('click',()=>moveMonth(-1));next.addEventListener('click',()=>moveMonth(1));bar.append(prev,heading,next);
    const grid=document.createElement('div');grid.className='calendar-grid';for(const w of (isEn?['M','T','W','T','F','S','S']:['一','二','三','四','五','六','日'])){const x=document.createElement('span');x.className='calendar-weekday';x.textContent=w;grid.append(x)}
    const [y,m]=month.split('-').map(Number);let pendingDay='';
    for(const day of monthCells(y,m)){
      if(!day){grid.append(document.createElement('span'));continue}
      const b=document.createElement('button'),record=store.get(day),saved=memos.get(day),mine=personal.get(day);b.className='calendar-day';b.textContent=String(Number(day.slice(-2)));
      b.setAttribute('aria-label',`${day}${record||mine?' 有日记':''}${saved?' 有备忘':''}`);if(record||mine)b.classList.add('has-entry');if(saved)b.classList.add('has-memo');if(day===today)b.classList.add('today');if(store.unread(day))b.classList.add('unread');
      b.addEventListener('click',()=>{checkDay();if(day>today){clearTimeout(tapTimer);tapTimer=null;memo(day);return}if(tapTimer&&pendingDay===day){clearTimeout(tapTimer);tapTimer=null;editDiary(day);return}clearTimeout(tapTimer);pendingDay=day;tapTimer=setTimeout(()=>{tapTimer=null;if(view==='calendar'&&!panel.hidden)entry(day)},450)});grid.append(b)
    }
    content.append(bar,grid)
  }
  function closePanel(){clearTimeout(tapTimer);tapTimer=null;panel.hidden=true;view='closed';trigger.focus()}
  trigger.addEventListener('click',()=>{checkDay();panel.hidden=false;month=today.slice(0,7);if(store.unread(today))entry(today);else calendar();close.focus()});close.addEventListener('click',closePanel);panel.addEventListener('click',e=>{if(e.target===panel)closePanel()});panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closePanel()}else if(e.key==='Tab'){const focusable=[...panel.querySelectorAll('button:not(:disabled), textarea, select, input')];if(!focusable.length)return;const i=focusable.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();focusable.at(-1).focus()}else if(!e.shiftKey&&i===focusable.length-1){e.preventDefault();focusable[0].focus()}}});document.addEventListener('visibilitychange',()=>{if(!document.hidden){checkDay();if(view==='calendar')calendar()}});setInterval(checkDay,60000);refreshBadge();
}
