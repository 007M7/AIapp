// The circle is a unit square in the viewport. Store the actual crop in original pixels.
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const center={x:.5,y:.5};
export function initialPortrait(width,height){
  if(!Number.isFinite(width)||!Number.isFinite(height)||Math.min(width,height)<1)throw new Error('Invalid dimensions');
  const size=Math.min(width,height);
  return {x:(width-size)/2,y:(height-size)/2,size,width,height,zoom:1};
}

// Keep the point grabbed by the user under the finger(s), including simultaneous pinch and pan.
export function adjustPortrait(frame,zoom,from=center,to=from){
  const {width,height}=frame;
  const z=clamp(Number.isFinite(zoom)?zoom:frame.zoom,1,4);
  const size=Math.min(width,height)/z;
  const x=clamp(frame.x+from.x*frame.size-to.x*size,0,width-size);
  const y=clamp(frame.y+from.y*frame.size-to.y*size,0,height-size);
  return {x,y,size,width,height,zoom:z};
}

export function frameFromTouches(frame,previous,current){
  if(previous.length!==current.length||!previous.length)return frame;
  const midpoint=([a,b=a])=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  const span=([a,b])=>b?Math.hypot(b.x-a.x,b.y-a.y):0;
  const start=span(previous);
  const zoom=start>.001?frame.zoom*span(current)/start:frame.zoom;
  return adjustPortrait(frame,zoom,midpoint(previous),midpoint(current));
}

export async function encodePortrait(image,{x,y,size}){
  const out=document.createElement('canvas');
  out.width=out.height=512;
  try{
    const ctx=out.getContext('2d',{alpha:false});
    ctx.fillStyle='#eef6ff';ctx.fillRect(0,0,512,512);
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    ctx.drawImage(image,x,y,size,size,0,0,512,512);
    return await new Promise((resolve,reject)=>out.toBlob(
      blob=>blob?resolve(blob):reject(new Error('Could not crop')),'image/jpeg',.92));
  }finally{out.width=out.height=1}
}
