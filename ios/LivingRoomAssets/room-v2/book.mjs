// Aligned to the NookMacro crop. Keep the original book visible until all
// six pieces decode, including when the lamp changes during an interaction.
const src = name => new URL('book/'+name+'.png',import.meta.url).href
const gentle = () => !matchMedia('(prefers-reduced-motion: reduce)').matches

export function mountBook({stage,board,layer,panel,diary,opener,t}) {
  let ready=false, loading=false, seen='', lift, turn, fade, cover, lastOpen=false
  const stack = document.createElement('div')
  stack.className = 'diary-stack'
  stack.setAttribute('aria-hidden','true')
  const pages = document.createElement('div')
  pages.className = 'book-body'
  const clasp = document.createElement('i')
  clasp.className='book-pin'
  const tie = document.createElement('span')
  tie.className = 'book-charm'
  const pieces = []
  const skin = name => stage.dataset.set==='classic'?src(name):new URL('../cel/'+stage.dataset.set+'/book/'+name+'.webp',import.meta.url).href
  let edition=0
  function pair(name,parent) {
    for (const suffix of ['','-lit']) {
      const part = new Image()
      part.alt=''
      part.draggable=false
      part.className='book-'+name+(suffix?' lit-piece':'')
      parent.append(part)
      pieces.push([part,name+suffix])
    }
  }
  pair('plate',stack)
  stack.append(pages)
  pair('pages',pages)
  pages.append(clasp,tie)
  pair('lip',stack)

  function rise() {
    const d=stage.diaryState
    if(!ready || !d?.unread || d.open || layer.hidden || layer.inert || !gentle() || !pages.animate) return
    const id=d.day+d.character
    if(seen===id)return
    seen=id
    lift=pages.animate([{transform:'none'},{transform:'translateY(-3.5%) rotate(-1.5deg)',offset:.42},
      {transform:'translateY(-.8%) rotate(.45deg)',offset:.8},{transform:'none'}],
      {delay:420,duration:960,easing:'ease-in-out'})
    lift.onfinish=()=>{lift=null}
    lift.oncancel=()=>{if(seen===id)seen=''}
  }

  async function load() {
    if(ready || loading) return
    loading=true
    const version=++edition
    // Prewarm the desk and the transient page while the visitor is at the shelf.
    for(const name of ['desk','turn']) {
      const paper = new Image()
      paper.src = src(name)
    }
    try {
      await Promise.all(pieces.map(([img,name])=>{img.src=skin(name);return img.decode()}))
      if(version!==edition)return
      board.append(stack)
      ready=true
      update(stage.diaryState)
    } catch { /* Both full renders include the original book. */ }
    finally {if(version===edition)loading=false}
  }

  function hinge(open) {
    lift?.cancel()
    turn?.cancel()
    fade?.cancel()
    cover?.remove()
    if (!ready || !gentle() || !panel.animate || layer.hidden) return
    // Absolute coordinates in the stage, independent of the parent preview's scale.
    const origin=stage.getBoundingClientRect(), book=diary.getBoundingClientRect()
    if(!origin.width || !book.width)return
    const ratio=stage.clientWidth/origin.width
    const width=book.width*ratio, height=book.height*ratio
    const cx=(book.left+book.width/2-origin.left-origin.width/2)*ratio
    const cy=(book.top+book.height/2-origin.top-origin.height/2)*ratio
    const scale=Math.min(stage.clientWidth*.78/width,stage.clientHeight*.72/height,3)
    cover=document.createElement('span')
    cover.className='book-flight'
    cover.setAttribute('aria-hidden','true')
    Object.assign(cover.style,{width:width+'px',height:height+'px',
      backgroundImage:'url("'+skin(stage.dataset.lamp==='on'?'pages-lit':'pages')+'")'})
    stage.append(cover)
    const at=(x,y,s,a)=>'translate(-50%,-50%) translate('+x+'px,'+y+'px) scale('+s+') perspective(620px) translateX(-46%) rotateY('+a+'deg) translateX(46%)'
    const opts={duration:open?465:275,easing:'cubic-bezier(.22,.56,.27,1)',direction:open?'normal':'reverse'}
    turn=cover.animate([
      {transform:at(cx,cy,1,0),opacity:1},
      {transform:at(0,0,scale,0),offset:.53,opacity:1},
      {transform:at(0,0,scale,-62),offset:.84,opacity:.86},
      {transform:at(0,0,scale,-100),opacity:0}],opts)
    const target=cover
    turn.onfinish=()=>target.remove()
    if(open)fade=panel.animate([{opacity:0},{opacity:0,offset:.51},{opacity:1}],opts)
  }
  function update(d) {
    if(!d) return
    opener.classList.toggle('has-unread',d.unread)
    opener.setAttribute('aria-label',d.unread?t('走近书架，日记有新内容','Approach bookshelf, new diary item'):t('走近书架','Approach bookshelf'))
    stack.classList.toggle('is-new',d.unread)
    stack.classList.toggle('is-open',d.open)
    const md=d.day.slice(5)
    const charm=md>='12-18'&&md<='12-25'?'star':md>='12-30'||md<='01-03'?'spark':
      md>='02-02'&&md<='02-12'?'knot':md==='02-19'||md==='02-20'?'lantern':d.character==='xiaojing'?'tail':''
    tie.dataset.kind=charm
    if(lastOpen!==d.open)hinge(d.open)
    lastOpen=d.open
    rise()
  }
  stage.addEventListener('room-set',()=>{
    ++edition;lift?.cancel();turn?.cancel();cover?.remove();stack.remove()
    loading=ready=false
    if(!layer.hidden)load()
  })
  stage.addEventListener('room-diary-state',e=>update(e.detail))
  stage.addEventListener('room-shelf',e=>{
    if(e.detail.open){load();rise()}
    else lift?.cancel()
  })
  update(stage.diaryState)
}
