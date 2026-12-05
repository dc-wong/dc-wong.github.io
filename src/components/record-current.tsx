import React, {useEffect, useRef} from 'react';
import {distantLight, makeReach, selvage} from './reach';

// A still study of the homepage current. Render only at layout changes so the
// record has a connection to the moving world and stays steady while reading.
export function RecordCurrent({title}:{title:string}) {
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current!;
    const ctx=canvas.getContext('2d');
    if(!ctx)return;
    const phase=Array.from(title).reduce((sum,char)=>sum+char.charCodeAt(0),0)%17;
    function draw(){
      if(!ctx)return;
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)return;
      const ratio=Math.min(window.devicePixelRatio||1,2);
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      ctx.setTransform(ratio,0,0,ratio,0,0);
      const reach=makeReach(w,h,2.1+phase*.065,{x:0,y:0},phase);
      distantLight(ctx,reach,w,h,false,phase);
      const sheen=ctx.createLinearGradient(0,h,w,h*.25);
      sheen.addColorStop(0,'#a69bbb');sheen.addColorStop(.44,'#b9aae0');
      sheen.addColorStop(.70,'#efcb9e');sheen.addColorStop(1,'#b88c74');
      const slices=Array.from({length:164},(_,i)=>reach.section(reach.lo+(reach.hi-reach.lo)*i/163));
      ctx.strokeStyle=sheen;
      for(let k=0;k<56;k++){
        const lane=k/55;
        ctx.beginPath();
        slices.forEach((slice,i)=>{
          const p=reach.thread(slice,selvage(2*lane-1,slice.s,phase));
          if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);
        });
        ctx.globalAlpha=.22+.54*Math.sin(Math.PI*lane)**2;
        ctx.lineWidth=k%9===0?1.15:.72;ctx.stroke();
      }
    }
    const observer=new ResizeObserver(draw);
    observer.observe(canvas);draw();
    return ()=>observer.disconnect();
  },[title]);
  return <canvas className="record-current" ref={ref} aria-hidden="true"/>;
}
