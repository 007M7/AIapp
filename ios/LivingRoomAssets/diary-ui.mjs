import {DiaryStore,MemoStore,PersonalDiaryStore,localDay,monthCells} from './diary.mjs';

export function initDiary(person){
  const params=new URLSearchParams(location.search),isEn=params.get('lang')==='en';
  const localReview=params.get('room')==='r14' && ['127.0.0.1','localhost','[::1]'].includes(location.hostname);
  const proposedDay=localReview && params.get('cardDate');
  const fixedDay=proposedDay && /^\d{4}-\d{2}-\d{2}$/.test(proposedDay)
    && localDay(new Date(proposedDay+'T12:00:00'))===proposedDay ? proposedDay : null;
  const panel=document.querySelector('#diary-panel'),trigger=document.querySelector('#wall-diary'),close=document.querySelector('#diary-close'),content=document.querySelector('#diary-content');
  let storage;try{storage=window.localStorage}catch{storage={getItem(){throw Error('unavailable')},setItem(){throw Error('unavailable')}}}
  // Local artwork reviews need a repeatable date without changing device time
  // or writing a test memo into the user's personal calendar.
  panel.previewCards=!person && localReview && params.get('cardPreview')==='1';
  if(panel.previewCards){
    const reviewStore=new Map();
    storage={getItem:key=>reviewStore.get(key)??null,setItem:(key,value)=>reviewStore.set(key,value)};
  }
  let store,memos,personal;
  function connect(){
    if(person){
      const scope='aimeu.home.v2.'+encodeURIComponent(person.accountId)+'.'+person.characterId+'.';
      const scoped={getItem:key=>storage.getItem(scope+key),setItem:(key,val)=>storage.setItem(scope+key,val)};
      store=new DiaryStore(scoped,{demo:false});memos=new MemoStore(scoped);personal=new PersonalDiaryStore(scoped);
    }else{
      store=new DiaryStore(storage,{demo:false});memos=new MemoStore(storage);personal=new PersonalDiaryStore(storage);
    }
  }
  connect();
  let today=fixedDay||store.ensureToday(),month=today.slice(0,7),view='closed',tapTimer=null;
  const hasNew=()=>store.unread(today)||!!panel.diaryCards?.unread(today);
  const syncBook=()=>panel.diaryCards?.sync({day:today,entryUnread:store.unread(today),open:!panel.hidden,view});
  function refreshBadge(){
    const unread=hasNew();
    const character=person?person.characterId:(params.get('character')==='xiaojing'?'xiaojing':'meu');
    const name=panel.diaryCards?(isEn?'Diary':'日记'):(character==='meu'?(isEn?"meu's Notes":'meu 的手记'):(isEn?"Xiaojing's Diary":'小鲸的日记'));
    trigger.classList.toggle('has-new',unread);
    trigger.title=unread?name+(isEn?', new entry':'，有新内容'):name;
    trigger.setAttribute('aria-label',trigger.title);
    syncBook();
  }
  panel.refreshDiaryBadge=refreshBadge;
  function checkDay(){
    const day=fixedDay||localDay();
    if(day!==today){today=day;refreshBadge()}
  }
  function showEntry(item,day){
    view='entry';panel.dataset.view='entry';content.replaceChildren();
    const nav=document.createElement('button');nav.className='diary-back';nav.textContent=isEn?'‹ Calendar':'‹ 日历';nav.addEventListener('click',calendar);
    const date=document.createElement('div');date.className='diary-date';date.textContent=day.replaceAll('-',' / ');
    const title=document.createElement('h3');title.textContent=item.title;
    const body=document.createElement('p');body.className='diary-body diary-scroll';body.textContent=item.body;body.tabIndex=0;body.setAttribute('aria-label',isEn?'Diary entry':'日记正文');
    content.append(nav,date,title,body);
  }
  function entry(day){
    const item=store.read(day),mine=personal.get(day),oldMemo=memos.get(day);
    month=day.slice(0,7);
    const parts=person?(person.pages?.(day)||[]).map(p=>p.text):[];
    if(item)parts.push(item.body);
    if(mine)parts.push((isEn?'My Diary\n':'我的日记\n')+mine);
    if(oldMemo)parts.push([oldMemo.title,oldMemo.text].filter(Boolean).join('\n'));
    showEntry({title:item?.title||(person?panel.diaryCards?.title?.(day):'')||(isEn?'This Day':'这一天'),body:parts.join('\n\n')||(isEn?'No entry for this day yet.':'这一天还没有日记。')},day);
    refreshBadge();
    panel.diaryCards?.attach(day,parts.length>0);
  }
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
    syncBook();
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
    syncBook();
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
      panel.diaryCards?.decorate(b,day,today);
      b.addEventListener('click',()=>{checkDay();if(day>today){clearTimeout(tapTimer);tapTimer=null;memo(day);return}if(tapTimer&&pendingDay===day){clearTimeout(tapTimer);tapTimer=null;editDiary(day);return}clearTimeout(tapTimer);pendingDay=day;tapTimer=setTimeout(()=>{tapTimer=null;if(view==='calendar'&&!panel.hidden)entry(day)},450)});grid.append(b)
    }
    content.append(bar,grid);
    syncBook();
  }
  function closePanel(){
    clearTimeout(tapTimer);tapTimer=null;panel.hidden=true;view='closed';
    syncBook();trigger.focus({preventScroll:true});
  }
  trigger.addEventListener('click',()=>{
    checkDay();panel.hidden=false;month=today.slice(0,7);
    if(hasNew())entry(today);else calendar();
    close.focus({preventScroll:true});
  });
  close.addEventListener('click',closePanel);
  panel.addEventListener('click',e=>{if(e.target===panel)closePanel()});
  panel.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();closePanel()}
    else if(e.key==='Tab'){
      const focusable=[...panel.querySelectorAll('button:not(:disabled), textarea, select, input, [tabindex="0"]')]
        .filter(el=>!el.closest('[hidden]'));
      if(!focusable.length)return;
      const i=focusable.indexOf(document.activeElement);
      if(e.shiftKey&&i<=0){e.preventDefault();focusable.at(-1).focus()}
      else if(!e.shiftKey&&i===focusable.length-1){e.preventDefault();focusable[0].focus()}
    }
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){checkDay();if(view==='calendar')calendar()}});
  setInterval(checkDay,60000);
  refreshBadge();
  return {switchUser(){if(!panel.hidden)closePanel();connect();checkDay();if(person)panel.diaryCards?.setPerson(person);refreshBadge()},refreshBadge};
}
