import {attachPanorama} from './horizontal.mjs'
import {mountShelf} from './shelf.mjs?v=4'
import {mountWindowView} from './window-view.mjs?v=1'
import {mountDiaryCards} from './diary-cards.mjs?v=spread1'

// R14 is a day-only review scene. Keep the existing status, chat, settings,
// lamp and diary controllers alive and bind their hit areas to the render.
export async function mountRoom(stage, {isEn=false, native=false}={}) {
  const picture = new Image()
  picture.src = new URL('day-rug-Tablet.png', import.meta.url).href
  picture.alt = isEn ? 'meu in the bay living room' : '海湾客厅里的 meu'
  picture.draggable = false
  const css = document.createElement('link')
  css.rel = 'stylesheet'
  css.href = new URL('room.css?v=window1',import.meta.url).href
  const styles = new Promise((resolve,reject)=>{
    css.onload=resolve
    css.onerror=reject
    document.head.append(css)
  })
  let last = 0
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const previous = window.setHandheldTilt
  window.setHandheldTilt = x => { last = x }
  try {
    await Promise.all([styles,picture.decode()])
  } catch (e) {
    window.setHandheldTilt = previous
    throw e
  }
  const plane = document.createElement('div')
  plane.className = 'room-panorama'
  plane.append(picture)
  const wide = document.createElement('div')
  wide.className = 'room-wide'
  wide.append(plane)
  stage.prepend(wide)
  stage.classList.add('r14-room')
  const status = stage.querySelector('.figure-status')
  const avatar = status.querySelector('.status-avatar')
  status.classList.add('is-collapsed')
  avatar.setAttribute('aria-expanded','false')
  avatar.setAttribute('aria-label', isEn ? 'Expand status' : '展开状态')
  const face = avatar.querySelector('img')
  face.src = 'assets/aimeu-icon-1024.png'
  face.alt = 'meu'
  stage.querySelector('#diary-title').textContent = isEn ? 'My notes' : '我的手记'
  const view = attachPanorama(stage,plane)
  const shelf = mountShelf(stage,plane,isEn)
  const windowView = mountWindowView(stage,plane,isEn)
  mountDiaryCards(stage,isEn)
  function look(x){
    if (shelf.visible() || windowView.visible()) return
    last = x
    view.set(motion.matches ? 0 : x)
  }
  // Native CoreMotion is the only sensor source on iOS. Simulate by mouse on
  // the desktop review route. Touch events remain available to the actual UI.
  window.setHandheldTilt = look
  motion.addEventListener('change',()=>look(0))
  if (!native) {
    stage.addEventListener('pointermove',e=>{
      if (e.pointerType!=='mouse'||e.buttons!==1||e.target.closest('button,nav,textarea,input'))return
      const rect = stage.getBoundingClientRect()
      look(2*(e.clientX-rect.left)/rect.width-1)
    })
    window.addEventListener('keydown',e=>{
      if(e.target.closest('input,textarea,select,[contenteditable]'))return
      if(e.key==='ArrowLeft')look(-1)
      if(e.key==='ArrowRight')look(1)
      if(e.key==='Home')look(0)
    })
  }
  look(last)
}
