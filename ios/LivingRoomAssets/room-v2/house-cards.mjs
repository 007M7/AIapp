// The service owns the role day and read revision. Illustration and personal notes stay local.
import { dailyReadRevision, isDailyCardRead, makeDailyReadKey, markDailyCardRead, normalizeAccountId } from '../core/diary-read-key.mjs'
const root = new URL('./cards/', import.meta.url)
const strokes = {
  winter: 'M12 2v20M3.34 7l17.32 10M3.34 17l17.32-10M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-.8-1-4M17 19l-1-4 4-1M4 14l4 1-1 4M17 5l-1 4 4 1',
  spring: 'M12 9C5 1 19 1 12 9ZM15 11C19 2 26 14 15 11ZM14 15C24 16 14 26 14 15ZM10 15C10 26 0 16 10 15ZM9 11C-2 14 5 2 9 11ZM12 12h.01',
  summer: 'M6 14a6 6 0 1 1 12 0M12 2v2M3 5l2 2M21 5l-2 2M2 16q2 2 5 0t5 0t5 0t5 0M5 20q2-2 5 0t5 0t5 0',
  autumn: 'M4 21l11-11M7 18C1 7 17 5 21 3c0 12-4 18-14 15ZM10 15l6-.2M11 14V9',
  tree: 'M12 2l-6 8h3l-5 5h4l-5 4h18l-5-4h4l-5-5h3L12 2ZM12 19v3',
  lantern: 'M8 5h8M8 18h8M12 2v3M12 18v4M7 7c-4 1-4 8 0 9h10c4-1 4-8 0-9ZM10 7q-2 4 0 9M14 7q2 4 0 9',
  stars: 'M10 4Q10 12 2 13Q10 14 10 22Q11 14 18 13Q11 12 10 4ZM19 2v6M16 5h6'
}

function motif(day,festival) {
  if (/圣诞|平安夜/.test(festival)) return 'tree'
  if (/除夕|春节|初[一二三四五六七八九十]|元宵|小年|腊八/.test(festival)) return 'lantern'
  if (/元旦|跨年/.test(festival)) return 'stars'
  return ['winter','spring','summer','autumn'][Math.floor((Number(day.slice(5,7))%12)/3)]
}

function element(tag, style, label='') {
  const el = document.createElement(tag)
  el.className = style
  el.textContent = label
  return el
}

function printCard(record, art, isEn) {
  const {date,title,festival,weather} = record
  const [year,month,day] = date.split('-')
  const weekday = new Date(+year,+month-1,+day).toLocaleDateString(isEn?'en-US':'zh-CN',{weekday:'short'})
  const front = element('button','daily-front')
  front.type = 'button'
  front.dataset.ink = motif(date,festival)
  const print = element('button','daily-print')
  print.type = 'button'
  print.setAttribute('aria-label',(isEn?'Enlarge · ':'放大插画 · ')+title)
  print.append(art)
  const caption = element('span','daily-caption')
  const stamp = element('time','daily-stamp')
  stamp.dateTime = date
  stamp.append(element('span','',year+' · '+month),element('b','',day))
  const lines = element('span','daily-lines')
  lines.append(element('strong','',title),element('span','',[weekday,festival||weather].filter(Boolean).join(' · ')))
  const seal = element('span','daily-seal')
  seal.setAttribute('aria-hidden','true')
  seal.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="'+strokes[front.dataset.ink]+'"/></svg>'
  caption.append(stamp,lines,seal)
  front.append(caption,element('span','daily-inscription',record.inscription||''))
  return {print,front}
}

// No separate modal or calendar. Keep the original panel's focus trap,
// calendar navigation, personal notes and future reminders intact.
export function mountDiaryCards(stage,isEn=false,catalog,person={}) {
  const panel = stage.querySelector('#diary-panel')
  if (!panel || panel.diaryCards) return panel?.diaryCards
  const content = panel.querySelector('#diary-content')
  let character = person.characterId==='xiaojing'?'xiaojing':'meu'
  // Read markers are scoped by account + character + day + update revision (see core/diary-read-key.mjs).
  let accountId = normalizeAccountId(person.accountId)
  let catalogRevision = 1
  const t = (zh,en)=>isEn ? en : zh
  const index = new Map()
  const sessionReads = new Set()
  const revisionOf = day => person.revision?.(day) || dailyReadRevision(index.get(day), catalogRevision)
  const keyOf = day => makeDailyReadKey({ accountId, characterId: character, day, revision: revisionOf(day) })
  function unread(day) {
    if (person.roleDiary) return person.roleDiary.unread(day)
    if (!index.has(day) || sessionReads.has(keyOf(day))) return false
    if (panel.previewCards) return true
    return !isDailyCardRead(localStorage, { accountId, characterId: character, day, revision: revisionOf(day) })
  }
  function sync({day,entryUnread,open,view}) {
    const cardUnread = unread(day)
    const detail = {day,character,accountId,entryUnread,open,view,hasCard:index.has(day),
      cardUnread,unread:entryUnread||cardUnread}
    stage.diaryState = detail
    stage.dispatchEvent(new CustomEvent('room-diary-state',{bubbles:true,detail}))
  }
  function markRead(day) {
    if (!unread(day)) return
    sessionReads.add(keyOf(day))
    if (!panel.previewCards) {
      markDailyCardRead(localStorage, { accountId, characterId: character, day, revision: revisionOf(day) })
    }
    panel.refreshDiaryBadge?.()
  }
  function decorate(button,day,today) {
    const card = index.get(day)
    if (!card || day>today) return
    button.classList.add('has-daily')
    if (card.festival) button.classList.add('is-holiday')
    button.classList.toggle('new-daily', person.roleDiary ? unread(day) : day===today && unread(day))
    const label = button.getAttribute('aria-label') || day
    button.setAttribute('aria-label',label+t('，插画 ','，Illustration ')+card.title)
  }
  async function attach(day,hasBody,revision=0) {
    const record = index.get(day)
    const nav = content.querySelector('.diary-back')
    const paragraph = content.querySelector('.diary-body')
    if (!nav || !paragraph) return
    const viewed = () => {
      if (!panel.hidden && content.contains(paragraph) && !document.hidden)
        person.roleDiary?.markRead(day,revision)
    }
    if (!record) { viewed(); return }
    const image = new Image()
    paragraph.setAttribute('aria-busy','true')
    image.alt = record.title
    image.draggable = false
    image.src = record.src
    try { await image.decode() }
    catch {
      // A missing image must not hide the text, create a broken thumbnail
      // or keep a perpetual unread light on the shelf.
      if (record!==index.get(day) || !content.contains(paragraph)) return
      index.delete(day)
      viewed()
      paragraph.removeAttribute('aria-busy')
      panel.refreshDiaryBadge?.()
      return
    }
    paragraph.removeAttribute('aria-busy')
    if (panel.hidden || !content.contains(paragraph)) return
    const leaf = element('div','daily-leaf')
    const {print,front} = printCard(record,image,isEn)
    const next = hasBody ? t('翻看日记','Read entry') : t('返回日历','Back to calendar')
    front.setAttribute('aria-label',[day,record.title,record.inscription,next].filter(Boolean).join(' · '))
    const curl = element('span','turn-sheet')
    curl.setAttribute('aria-hidden','true')
    leaf.append(print,front,curl)
    // The print enlarges in the same dialog, with a second tap or Escape to return.
    const enlarge = on=>{
      leaf.classList.toggle('is-enlarged',on)
      print.setAttribute('aria-expanded',String(on))
      print.setAttribute('aria-label',(on?t('收起插画','Reduce'):t('放大插画','Enlarge'))+' · '+record.title)
      front.inert=on
    }
    print.onclick=()=>enlarge(print.getAttribute('aria-expanded')!=='true')
    print.addEventListener('keydown',e=>{
      if(e.key==='Escape' && print.getAttribute('aria-expanded')==='true'){
        e.preventDefault()
        e.stopPropagation()
        enlarge(false)
      }
    })
    if (hasBody) {
      const letter = element('div','daily-letter')
      const returnToCard = element('button','daily-return')
      returnToCard.type = 'button'
      const mini = image.cloneNode()
      mini.alt = ''
      returnToCard.append(mini,element('span','',t('看卡片','View card')))
      const date = content.querySelector('.diary-date')
      date.append(returnToCard)
      letter.append(date,content.querySelector('h3'),paragraph)
      letter.hidden = true
      leaf.append(letter)
      front.append(element('span','daily-turn',next+'　›'))
      front.onclick = ()=>{
        print.hidden = true
        curl.hidden = true
        front.hidden = true
        letter.hidden = false
        viewed()
        paragraph.focus({preventScroll:true})
      }
      returnToCard.onclick = ()=>{
        print.hidden = false
        curl.hidden = false
        letter.hidden = true
        front.hidden = false
        front.focus({preventScroll:true})
      }
    } else {
      front.onclick = ()=>nav.click()
    }
    content.replaceChildren(nav,leaf)
    if (!person.roleDiary) markRead(day)
  }
  let request=0
  async function load() {
    const seq=++request
    const data = catalog ?? await (await fetch(new URL('catalog.json',root),{cache:'no-store'})).json()
    if(seq!==request)return
    catalog=data;index.clear()
    catalogRevision = dailyReadRevision({}, data?.revision)
    for(const card of data.cards) {
      const path = card?.[character]
      if (!/^\d{4}-\d{2}-\d{2}$/.test(card?.date) || typeof path!=='string' || !path) continue
      const src = new URL(path,root)
      if (src.href.startsWith(root.href)) index.set(card.date,{...card,src:src.href})
    }
    panel.refreshDiaryBadge?.()
  }
  const api = {unread,attach,decorate,sync,readKey:keyOf,
    title:day=>index.get(day)?.title,
    get accountId(){return accountId}, get character(){return character},
    setPerson(next){
      const nextId=normalizeAccountId(next.accountId)
      if(character===next.characterId && accountId===nextId)return
      character=next.characterId;accountId=nextId;sessionReads.clear();index.clear()
      api.ready=load().catch(()=>panel.refreshDiaryBadge?.())
    }
  }
  panel.diaryCards = api
  panel.refreshDiaryBadge?.()
  api.ready = load().catch(()=>{ /* A room without the optional pack keeps its plain diary. */ })
  return api
}
