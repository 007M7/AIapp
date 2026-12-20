// R14 Tablet uses the same camera position, rotation and horizontal lens as
// Panorama, with a taller film gate. The original floor gives us room to reframe.
const aspect = 4 / 3
const cy = 0.5 + 0.002 * aspect
const focalRatio = 1 / (2 * Math.tan(61.4172 * Math.PI / 360))
const eyeY = 0.6775 // projected centre of the GLB Meu_Eyes mesh
const targetY = 0.535

export function framing(width, height) {
  // Fixed lens calibration for tall phones. Reproject rays around the optical
  // centre once at layout, keeping the book inside the frame at rest. The device
  // never drives this correction. Both furniture and hit targets share one plane.
  const ratio = width / height
  const p = Math.max(0, Math.min(.30, .222 + (.461 - ratio) * 1.56))
  const d = Math.cos(p) - Math.sin(p) * (eyeY - cy) / focalRatio
  const k = Math.sin(p) / (focalRatio * d)
  const h = Math.max(height * 1.535 * d * (1 - k * (1-eyeY)), width / aspect * 1.08)
  const w = h * aspect, f = h * focalRatio * d
  const top = height * targetY - h * eyeY
  const rise = height * targetY
  const topHalfWidth = w * .5 * (1 - k * d * rise / h)
  const bottom = (1-eyeY)*h / (d*(1-k*(1-eyeY)))
  const cornerRay = w*.5 / (f*(1-k*(1-eyeY)))
  const limit = Math.max(0, Math.min(.15,
    (bottom/(height-rise)-1.007)/cornerRay,
    Math.atan(topHalfWidth/f) - Math.atan(width*.505/f)))
  const c=Math.cos(limit), s=Math.sin(limit)
  const inset = w*.5 - topHalfWidth
  const edge = (w*.5 - c*inset)/(1 + s*inset/f)
  const slide = Math.max(0,(edge*c-f*s)/(c+s*edge/f) - width/2 - 3)
  return {w,h,f,left:(width-w)/2,top,cy:eyeY,limit,slide,d,k}
}

export function yawMatrix(frame, input) {
  const x = Number.isFinite(input) ? Math.max(-1, Math.min(1, input)) : 0
  const angle = x * frame.limit
  const c = Math.cos(angle), s = Math.sin(angle)
  const shift = -x * frame.slide, tx = -s*frame.f + shift*c
  const lens = -frame.k/frame.h
  return [c+shift*s/frame.f,0,0,s/frame.f,
    tx*lens,1/frame.d,0,c*lens,
    0,0,1,0, tx,0,0,c]
}

export function attachPanorama(host, plane) {
  let frame, current = 0
  function set(x) {
    current = x
    if (frame) plane.style.transform = 'matrix3d(' + yawMatrix(frame, x).join(',') + ')'
  }
  function resize() {
    if (!host.clientWidth || !host.clientHeight) return
    frame = framing(host.clientWidth, host.clientHeight)
    Object.assign(plane.style, {
      position:'absolute', width:frame.w+'px', height:frame.h+'px',
      left:frame.left+'px', top:frame.top+'px', transformOrigin:'50% '+(100*frame.cy)+'%',
      willChange:'transform'
    })
    set(current)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  return {set, resize, disconnect:()=>observer.disconnect()}
}
