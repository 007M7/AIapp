import {loadFrame,saveFrame,deleteFrame} from '../wallpaper-storage.mjs'

const asset = (stage,plate) => new URL('../cel/'+(stage.dataset.set==='bay'?'bay':'whale')+'/'+plate+'.webp',import.meta.url).href
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// All three photo apertures are measured against their own Blender camera.
// Only the inner print changes. The wood, mat and contact shadows stay in scene.
function mountPhoto(stage, trigger, prints, t) {
  const dialog = document.createElement('dialog')
  dialog.className = 'shelf-photo'
  dialog.setAttribute('aria-label',t('相框照片','Framed photo'))
  dialog.innerHTML = `
    <div class="frame-art">
      <img src="${asset(stage,'Photo')}" alt="${t('纪念相框','Photo')}" draggable="false">
      <img class="shelf-print" alt="${t('我的照片','My photo')}" draggable="false" hidden>
    </div>
    <div class="frame-actions">
      <button type="button" data-action="close"></button>
      <button type="button" data-action="restore" hidden>${t('恢复原画','Restore')}</button>
      <button type="button" data-action="choose">${t('更换照片','Change photo')}</button>
      <button type="button" data-action="apply" hidden></button>
      <input hidden type="file" accept="image/*">
    </div>
    <div role="status" class="frame-message"></div>`
  stage.append(dialog)
  const preview = dialog.querySelector('.shelf-print')
  const file = dialog.querySelector('input')
  const message = dialog.querySelector('[role=status]')
  const [close,restore,choose,apply] = dialog.querySelectorAll('button')
  let saved = null, draft, busy = false, generation = 0
  const dispose = photo => { if (photo) URL.revokeObjectURL(photo.url) }

  function display(el, photo) {
    el.hidden = !photo
    if (photo) {
      el.src = photo.url
      el.style.objectPosition = photo.x + '% ' + photo.y + '%'
    } else el.removeAttribute('src')
  }
  function refresh() {
    const editing = draft !== undefined
    display(preview,editing ? draft : saved)
    dialog.classList.toggle('reframing',!!draft)
    close.textContent = editing ? t('取消','Cancel') : t('返回书架','Back')
    choose.hidden = editing
    restore.hidden = editing || !saved
    apply.hidden = !editing
    apply.textContent = draft ? t('使用照片','Use photo') : t('确认恢复','Restore')
    message.textContent = ''
  }
  function commit(photo) {
    const old = saved
    saved = photo
    for (const el of prints) display(el,saved)
    draft = undefined
    refresh()
    dispose(old)
  }
  function discard() {
    generation++
    dispose(draft)
    draft = undefined
    refresh()
  }
  function back() {
    if (busy) return
    if (draft !== undefined) {
      discard()
      choose.focus()
    } else dialog.close()
  }

  // The local file never leaves this WebView. Use a separate key from chat.
  loadFrame().then(record=>{
    if (record?.blob && !generation) commit({...record,url:URL.createObjectURL(record.blob)})
  }).catch(()=>{ /* Viewing the bundled original still works without storage. */ })
  trigger.addEventListener('click',()=>{
    refresh()
    dialog.showModal()
  })
  dialog.addEventListener('cancel',e=>{e.preventDefault();back()})
  dialog.addEventListener('close',()=>{discard();trigger.focus({preventScroll:true})})
  dialog.addEventListener('click',e=>{if(e.target===dialog)back()})
  close.onclick = back
  choose.onclick = () => file.click()
  restore.onclick = () => {draft=null;refresh();apply.focus()}
  file.onchange = async () => {
    const blob = file.files[0]
    if (!blob) return
    file.value = ''
    const id = ++generation
    const candidate = {blob,x:50,y:50,url:URL.createObjectURL(blob)}
    const img = new Image()
    img.src = candidate.url
    choose.disabled = true
    try {
      await img.decode()
      if (id !== generation || !dialog.open) return dispose(candidate)
      draft = candidate
      refresh()
      apply.focus()
    } catch {
      dispose(candidate)
      message.textContent = t('这张照片打不开，请换一张。','Cannot open this photo.')
    } finally {choose.disabled=false}
  }
  // Drag the print within the fixed frame. Store a focal point, not a
  // downscaled copy, so all three views can share a single local image.
  let drag
  preview.onpointerdown = e => {
    if (!draft || busy || !e.isPrimary) return
    preview.setPointerCapture(e.pointerId)
    const w = preview.clientWidth, h = preview.clientHeight
    const scale = Math.max(w/preview.naturalWidth,h/preview.naturalHeight)
    drag = {u:e.clientX,v:e.clientY,x:draft.x,y:draft.y,
      dx:preview.naturalWidth*scale-w,dy:preview.naturalHeight*scale-h}
  }
  preview.onlostpointercapture = () => {drag=null}
  preview.onpointermove = e => {
    if (!draft || !drag || busy || !preview.hasPointerCapture(e.pointerId)) return
    const clamp = n => Math.max(0,Math.min(100,n))
    if (drag.dx>1) draft.x = clamp(drag.x - 100*(e.clientX-drag.u)/drag.dx)
    if (drag.dy>1) draft.y = clamp(drag.y - 100*(e.clientY-drag.v)/drag.dy)
    preview.style.objectPosition = draft.x + '% ' + draft.y + '%'
  }
  apply.onclick = async () => {
    if (busy || draft === undefined) return
    busy = close.disabled = apply.disabled = true
    try {
      if (draft) await saveFrame({blob:draft.blob,x:draft.x,y:draft.y})
      else await deleteFrame()
      commit(draft)
      dialog.close()
    } catch {
      message.textContent = t('未能保存到本机，原照片已保留。','Unable to save. The previous photo is intact.')
    } finally {busy = close.disabled = apply.disabled = false}
  }
  return dialog
}

export function mountShelf(stage, plane, isEn) {
  const t = (zh,en) => isEn ? en : zh
  const opener = document.createElement('button')
  opener.type = 'button'
  opener.className = 'shelf-open'
  opener.setAttribute('aria-label',t('走近书架','Approach bookshelf'))
  opener.setAttribute('aria-expanded','false')
  opener.setAttribute('aria-controls','shelf-detail')
  const farPhoto = document.createElement('img')
  farPhoto.className = 'shelf-print'
  farPhoto.alt = ''
  farPhoto.hidden = true
  const axis = document.createElement('span')
  axis.className = 'shelf-axis'
  plane.append(farPhoto,opener,axis)

  const layer = document.createElement('section')
  layer.hidden = true
  layer.id = 'shelf-detail'
  layer.setAttribute('aria-label',t('书架近景','Bookshelf'))
  layer.innerHTML = `
    <div class="shelf-board">
      <img class="shelf-day" alt="" src="${asset(stage,'Shelf')}" fetchpriority="low" draggable="false">
      <img class="shelf-warm" alt="" src="${asset(stage,'Shelf-lit')}" fetchpriority="low" draggable="false">
      <img class="shelf-print" alt="" hidden>
      <button type="button" class="frame-hit" aria-label="${t('查看相框照片','View framed photo')}" aria-haspopup="dialog"></button>
    </div>
    <button type="button" class="shelf-back" aria-label="${t('返回客厅','Back to living room')}">
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M12 4 6 10l6 6" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2"/></svg>
      ${t('客厅','Home')}
    </button>`
  stage.append(layer)
  const board = layer.querySelector('.shelf-board')
  const back = layer.querySelector('.shelf-back')
  const tools = stage.querySelector('.wall-tools')
  const panel = stage.querySelector('#diary-panel')
  const diary = tools.querySelector('#wall-diary')
  // Move the original buttons so initDiary, saved notes and lamp state survive.
  board.append(tools)
  tools.setAttribute('aria-label',t('书架物件','Shelf objects'))
  const dialog = mountPhoto(stage,board.querySelector('.frame-hit'),[farPhoto,board.querySelector('.shelf-print')],t)
  const syncDiaryBadge = d => {
    if (!d) return
    opener.classList.toggle('has-unread', Boolean(d.unread))
    opener.setAttribute('aria-label', d.unread ? t('走近书架，日记有新内容', 'Approach bookshelf, new diary item') : t('走近书架', 'Approach bookshelf'))
  }
  stage.addEventListener('room-diary-state', e => syncDiaryBadge(e.detail))
  syncDiaryBadge(stage.diaryState)

  stage.addEventListener('room-set',()=>{
    layer.querySelector('.shelf-day').src=asset(stage,'Shelf')
    layer.querySelector('.shelf-warm').src=asset(stage,'Shelf-lit')
    stage.querySelector('.frame-art > img:first-child').src=asset(stage,stage.dataset.lamp==='on'?'Photo-lit':'Photo')
  })
  stage.addEventListener('room-lamp',()=>{
    stage.querySelector('.frame-art > img:first-child').src=asset(stage,stage.dataset.lamp==='on'?'Photo-lit':'Photo')
  })
  // Register the two shots by the vertical span between the frame and
  // notebook centres. Use a separate wrapper to preserve the yaw transform.
  const wide = plane.parentElement
  let moving = false
  function transition(open) {
    if (stage.dataset.reduced==='true' || reduced() || !layer.animate) return
    const bounds = stage.getBoundingClientRect(), source = axis.getBoundingClientRect()
    const near = board.getBoundingClientRect()
    const scale = Math.min(2.7,Math.max(1.05,near.height*.262/source.height))
    const cx = bounds.left+bounds.width/2, cy = bounds.top+bounds.height/2
    const dx = near.left+near.width/2 - cx - (source.left-cx)*scale
    const dy = near.top+near.height*.491 - cy - (source.top+source.height/2-cy)*scale
    const options = {duration:open?430:320,easing:'cubic-bezier(.42,0,.58,1)',direction:open?'normal':'reverse'}
    wide.animate([{transform:'none'},{transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')'}],options)
    moving = true
    const fade = layer.animate([
      {opacity:0,offset:0},{opacity:0,offset:.32},{opacity:1,offset:.9},{opacity:1,offset:1}
    ],options)
    fade.onfinish = fade.oncancel = () => {
      moving = false
      layer.hidden = !open
      if (!open) opener.focus({preventScroll:true})
    }
  }
  function show(open) {
    if (moving || !panel.hidden || dialog.open) return
    if (open) layer.hidden = false
    plane.inert = open
    layer.inert = !open
    stage.classList.toggle('at-shelf',open)
    stage.dispatchEvent(new CustomEvent('room-shelf',{bubbles:true,detail:{open}}))
    opener.setAttribute('aria-expanded',String(open))
    transition(open)
    if (open) back.focus({preventScroll:true})
    else if (!moving) {
      layer.hidden = true
      opener.focus({preventScroll:true})
    }
  }
  opener.onclick = () => show(true)
  back.onclick = () => show(false)
  layer.addEventListener('keydown',e=>{
    if (e.key==='Escape' && !e.defaultPrevented) show(false)
  })
  return {visible:()=>!layer.hidden}
}
