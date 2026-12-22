import {cropToOriginal,resizeCropHeight} from '../crop-math.mjs';

const clamp=(v,low,high)=>Math.min(high,Math.max(low,v));

// Keep the fitted frame in source image pixels. A tiny canvas preview must not become the export.
export function createCrop(file){
  const url=URL.createObjectURL(file);
  let rect=null,ratio,img,holder,canvas,observer,box,slider,drag,cancelled=false,maxH,segment;
  function limit(){
    rect.x=clamp(rect.x,0,img.naturalWidth-rect.w);
    rect.y=clamp(rect.y,0,img.naturalHeight-rect.h);
  }
  function draw(){
    limit();
    box.style.left=100*rect.x/img.naturalWidth+'%';
    box.style.top=100*rect.y/img.naturalHeight+'%';
    box.style.width=100*rect.w/img.naturalWidth+'%';
    box.style.height=100*rect.h/img.naturalHeight+'%';
    slider.value=String(Math.round(rect.h/maxH*100));
    box.classList.toggle('small',box.clientHeight<54);
  }
  function fit(chat){
    const nw=img.naturalWidth,nh=img.naturalHeight;if(!nw||!nh)return;
    const w=holder.clientWidth-32,h=holder.clientHeight-12;
    const factor=Math.max(.0001,Math.min(w/nw,h/nh));
    canvas.style.width=nw*factor+'px';canvas.style.height=nh*factor+'px';
    ratio=chat.clientWidth/chat.clientHeight;
    const old=maxH;maxH=Math.min(nh,nw/ratio);
    if(!rect){
      const ah=maxH*.92;
      rect={x:(nw-ah*ratio)/2,y:(nh-ah)/2,w:ah*ratio,h:ah};
    }else{
      const height=clamp(rect.h/old,.2,1)*maxH;
      rect={x:rect.x+(rect.w-height*ratio)/2,y:rect.y+(rect.h-height)/2,w:height*ratio,h:height};
    }
    draw();
  }
  function mount(panel,chat){
    observer?.disconnect();drag=null;
    const instance=Symbol();segment=instance;
    const q=s=>panel.querySelector(s);img=q('#photo');holder=q('.cropHolder');canvas=q('.cropCanvas');box=q('.cutbox');slider=q('#zoom');
    const load=q('.loading'),ok=q('#cropNow');
    canvas.hidden=true;slider.disabled=true;
    img.onload=()=>{
      if(cancelled||segment!==instance||!ok.isConnected)return;
      load.hidden=true;canvas.hidden=false;fit(chat);
      observer=new ResizeObserver(()=>{if(!cancelled&&ok.isConnected)fit(chat)});
      observer.observe(holder);ok.disabled=slider.disabled=q('[data-op="applyCrop"]').disabled=false;
    };
    img.onerror=()=>{load.textContent='照片无法打开，请重新选择';canvas.hidden=true};
    img.src=url;
    slider.oninput=()=>{
      const next=resizeCropHeight(rect,img.naturalHeight,Number(slider.value)*maxH/img.naturalHeight);
      // The original helper uses an image-wide minimum. Keep the frame aspect on extra tall photos.
      const height=Number(slider.value)*maxH/100;
      rect={w:height*ratio,h:height,x:rect.x+(rect.w-height*ratio)/2,
        y:Math.abs(next.h-height)<.01?next.y:rect.y+(rect.h-height)/2};draw();
    };
    canvas.onpointerdown=e=>{
      if(!rect||e.button!==0||drag)return;
      const b=canvas.getBoundingClientRect();
      const scale=img.naturalHeight/b.height;
      if(!box.contains(e.target)){
        rect.x=(e.clientX-b.left)*scale-rect.w/2;rect.y=(e.clientY-b.top)*scale-rect.h/2;draw();
      }
      e.preventDefault();canvas.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,scale,x:e.clientX,y:e.clientY,grip:e.target.dataset.grip,base:{...rect}};
    };
    canvas.onpointermove=e=>{
      if(!drag||e.pointerId!==drag.id)return;
      const {base,scale,x,y,grip}=drag,dy=(e.clientY-y)*scale;
      if(grip){
        const h=clamp(base.h+(grip==='top'?-dy:dy),maxH*.2,maxH);
        rect={w:h*ratio,h,x:base.x+(base.w-h*ratio)/2,y:grip==='top'?base.y+base.h-h:base.y};
      }else{
        rect={...base,x:base.x+(e.clientX-x)*scale,y:base.y+dy};
      }
      draw();
    };
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null};
  }
  async function cut(){
    if(cancelled||!rect)throw new Error('Not ready');
    const w=img.naturalWidth,h=img.naturalHeight;
    const source=cropToOriginal(rect,w,h,w,h);
    const out=document.createElement('canvas');
    out.width=source.width;out.height=source.height;
    const ctx=out.getContext('2d');
    ctx.drawImage(img,source.x,source.y,source.width,source.height,0,0,out.width,out.height);
    try{return await new Promise((resolve,reject)=>out.toBlob(b=>b?resolve(b):reject(new Error('Could not crop')),'image/png'))}
    finally{out.width=out.height=1}
  }
  function dispose(){
    cancelled=true;observer?.disconnect();URL.revokeObjectURL(url);if(img){img.onload=img.onerror=null;img.removeAttribute('src')}
  }
  return {mount,cut,dispose};
}
