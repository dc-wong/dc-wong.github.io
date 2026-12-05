import React, {createContext,useContext,useEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {useLocation} from 'react-router-dom';
import {Current, Frame, Point} from './current';
import {SilkStrings} from './silk-strings';
import {MobilePilot,type TiltNotice} from './mobile-pilot';
import {flightPoint} from './flight';

const Context=createContext<{current:Current;covered:boolean}|null>(null);
export function FieldProvider({children,covered}:{children:React.ReactNode;covered:boolean}){
  const current=useMemo(()=>new Current(),[]);
  return <Context.Provider value={{current,covered}}>{children}</Context.Provider>;
}
function tether(el:Element|null,canvas:DOMRect,fallback:Point,edge:'first'|'last'='last'):Point{
  if(!el)return fallback;
  const range=document.createRange();range.selectNodeContents(el);
  const rects=range.getClientRects(),r=edge==='last'?rects[rects.length-1]:rects[0];
  if(!r)return fallback;
  if(el.matches('.identity h1 span,.record-head h1 i'))return {x:r.left+r.width*.53-canvas.left,y:r.top+r.height*.75-canvas.top};
  return {x:(edge==='last'?r.right:r.left)-canvas.left,y:r.bottom-canvas.top-r.height*.16};
}
function frameFor(el:HTMLCanvasElement,reduced:boolean):Frame{
  const rect=el.getBoundingClientRect(),w=rect.width,h=rect.height;
  const root=el.closest('.home-surface')!;
  const travel=Math.max(1,document.documentElement.scrollHeight-window.innerHeight);
  const distance=reduced?0:12*Math.min(1,Math.max(0,window.scrollY/travel));
  const stops=Array.from(root.querySelectorAll<HTMLAnchorElement>('[data-stop]')).map(a=>{
    const r=a.querySelector('i')!.getBoundingClientRect();
    return {name:a.textContent!.trim(),href:a.pathname,point:{x:r.left+r.width/2-rect.left,y:r.top+r.height/2-rect.top}};
  });
  return {w,h,distance,stops};
}

export function WorldGround(){
  const {current,covered}=useContext(Context)!;
  const {pathname}=useLocation();
  const ref=useRef<HTMLCanvasElement>(null),front=useRef<HTMLCanvasElement>(null);
  const scoutButton=useRef<HTMLButtonElement>(null);
  const pilot=useMemo(()=>new MobilePilot(),[]);
  const [drawing,setDrawing]=useState(false);
  const [notice,setNotice]=useState<TiltNotice>('hidden');
  const [hint,setHint]=useState('');
  useEffect(()=>{
    const el=ref.current!,ctx=el.getContext('2d',{alpha:false}),near=front.current!;
    const surface=near.getContext('2d');
    if(!ctx||covered)return;
    const root=el.closest('.home-surface')!;
    const scroller=window;
    const strings=new SilkStrings();
    let pendingNote:Point|null=null,mouseStrike:false|'ship'|'silk'=false;
    let lastTap=-Infinity;
    const otherFingers=new Map<number,Point>();
    let multiTouch=false;
    const strike=(p:Point,padding:number)=>{
      if(current.poke(p)){strings.chord(p);return 'ship';}
      if(current.touchesSilk(p,padding)){strings.pluck(p,true);return 'silk';}
      return false;
    };
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const touch=matchMedia('(pointer: coarse)');
    let boxes:DOMRect[]=[];
    let frame:Frame,job=0,last=0,dirty=true,frozen=false,pointer:number|null=null,draft:Point[]=[];
    let start:Point|null=null,visible=true,disposed=false;
    let cameraDistance:number|undefined;
    let armed:Point|null=null,finishTimer=0,continuing=false,fromCopy=false;
    const stops=Array.from(root.querySelectorAll<HTMLAnchorElement>('[data-stop]'));
    const stopAt=(point:Point)=>{
      const rect=el.getBoundingClientRect(),x=rect.left+point.x*rect.width,y=rect.top+point.y*rect.height;
      return stops.find(a=>{const r=a.getBoundingClientRect();return x>=r.left-5&&x<=r.right+5&&y>=r.top-5&&y<=r.bottom+5;});
    };
    const mark=(stop?:HTMLAnchorElement)=>{stops.forEach(a=>a.toggleAttribute('data-arriving',a===stop));};
    let arrivalTimer=0;
    const dispatch=(points:Point[],dragged:boolean,openStop=true)=>{
      window.clearTimeout(arrivalTimer);
      mark();
      const tip=points[points.length-1],target=stopAt(tip);
      if(dragged&&target&&openStop){target.focus({preventScroll:true});target.click();return;}
      const visible=frame.stops.filter(s=>s.point.y>0&&s.point.y<frame.h&&s.point.x>0&&s.point.x<frame.w);
      const dist=(s:typeof visible[number])=>Math.hypot(s.point.x-tip.x*frame.w,s.point.y-tip.y*frame.h);
      const destination=visible.sort((a,b)=>dist(a)-dist(b))[0];
      const course:Point[]=[];
      const addLeg=(from:Point,to:Point)=>{
        const a={x:from.x*frame.w,y:from.y*frame.h},b={x:to.x*frame.w,y:to.y*frame.h};
        const bend=Math.min(Math.hypot(b.x-a.x,b.y-a.y)*.25,frame.h*.085);
        const phase=.48*Math.sin(from.x*7+to.y*5);
        for(let i=1;i<=24;i++){
          const p=flightPoint(a,b,i/24,bend,phase);
          course.push({x:p.x/frame.w,y:p.y/frame.h});
        }
      };
      course.push(...points);
      if(destination){
        addLeg(tip,{x:destination.point.x/frame.w,y:destination.point.y/frame.h});
        mark(stops.find(a=>a.pathname===destination.href));
        arrivalTimer=window.setTimeout(()=>mark(),3800);
      }else if(!dragged){
        // Begin at the click even when every named stop has scrolled away.
        const span=Math.min(frame.w*.32,220)/frame.w;
        addLeg(tip,{x:tip.x+(tip.x<.5?span:-span),y:tip.y+(tip.y<.5?.085:-.085)});
      }
      current.write(course);
    };
    const draw=(now:number)=>{
      job=0;
      if(document.hidden||!visible)return;
      if(dirty){
        frame=frameFor(el,media.matches);dirty=false;
        const base=el.getBoundingClientRect();
        boxes=touch.matches?[]:Array.from(root.querySelectorAll('.identity h1 em,.outlook h2 em,.folio-index h3,.footer-hello em')).flatMap(node=>{
          const r=node.getBoundingClientRect();return r.top<base.bottom&&r.bottom>base.top?[new DOMRect(r.left-base.left,r.top-base.top,r.width,r.height)]:[];
        });
      }
      if(!frame||!frame.w||!frame.h)return;
      const flying=touch.matches&&pilot.engaged;
      if(!last||now-last>=32||(media.matches&&!flying)||frozen){
        // Changing a canvas dimension discards its bitmap. Resize only before
        // painting so a layout notification cannot present an empty frame.
        const ratio=Math.min(devicePixelRatio||1,touch.matches?1.25:1.6);
        const width=Math.round(frame.w*ratio),height=Math.round(frame.h*ratio);
        if(el.width!==width)el.width=width;
        if(el.height!==height)el.height=height;
        const dt=last?Math.min(.09,(now-last)/1000):0;
        const cameraBlend=1-Math.exp(-dt*12);
        if(!media.matches&&!frozen&&dt)current.step(dt);
        if(!frozen&&(!media.matches||flying))current.advanceHunter(dt);
        current.scout=touch.matches?pilot.frame(scoutButton.current!,frame.w,frame.h,frozen?0:dt,!media.matches,current.hunterContact):null;
        last=now;ctx.setTransform(el.width/frame.w,0,0,el.height/frame.h,0,0);
        const target=frame.distance;
        if(cameraDistance===undefined||media.matches||frozen)cameraDistance=target;
        else cameraDistance+=(target-cameraDistance)*cameraBlend;
        current.paint(ctx,{...frame,distance:cameraDistance},false,draft);
        if(surface&&!touch.matches){
          if(near.width!==width)near.width=width;
          if(near.height!==height)near.height=height;
          surface.setTransform(width/frame.w,0,0,height/frame.h,0,0);
          current.foreground(surface,boxes,frame.w,frame.h,false);
        }
      }
      if(!frozen&&(!media.matches||touch.matches&&pilot.engaged))job=requestAnimationFrame(draw);
    };
    const schedule=()=>{if(!job&&!document.hidden&&visible)job=requestAnimationFrame(draw);};
    const measure=()=>{dirty=true;schedule();};
    const resize=new ResizeObserver(measure);resize.observe(el);resize.observe(root);
    const intersect=new IntersectionObserver(([v])=>{visible=v.isIntersecting;last=0;if(visible)schedule();else{cancelAnimationFrame(job);job=0;}});intersect.observe(el);
    const change=()=>{dirty=true;cancelAnimationFrame(job);job=0;last=0;schedule();};
    const pos=(e:PointerEvent)=>{const r=el.getBoundingClientRect();return{x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))};};
    const clearInput=()=>{
      clearTimeout(finishTimer);
      mouseStrike=false;pendingNote=null;pointer=null;start=null;armed=null;draft=[];continuing=false;
      setDrawing(false);schedule();
    };
    const send=(points:Point[],dragged:boolean,openStop=true)=>{
      if(!frame){cancelAnimationFrame(job);draw(performance.now());}
      if(!frame)return;
      if(dragged)dispatch(points,true,openStop);
      else{
        const p=points[0],hit=mouseStrike||strike(p,touch.matches?29:19);
        const now=performance.now();
        if(hit==='silk'&&now-lastTap<380)current.pulse(p);
        else if(hit!=='ship')dispatch(points,false,openStop);
        lastTap=now;
      }
      if(media.matches||frozen)current.step(.55);
      schedule();
    };
    const down=(e:PointerEvent)=>{
      if(!e.isPrimary){
        if(e.pointerType==='touch'&&(pointer!==null||otherFingers.size>0)&&e.target instanceof Element&&!e.target.closest('a,button,dialog')){
          otherFingers.set(e.pointerId,pos(e));multiTouch=true;
        }
        return;
      }
      if(e.button!==0||pointer!==null||!(e.target instanceof Element))return;
      if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.clientX>=document.documentElement.clientWidth)return;
      if(e.target.closest('button,input,textarea,select,summary,dialog,[contenteditable="true"]')){clearInput();return;}
      clearTimeout(finishTimer);clearTimeout(arrivalTimer);mark();
      if(e.target.closest('a')){clearInput();return;}
      fromCopy=Boolean(e.target.closest('p,h1,h2,h3,li'));
      const pressed=pos(e);
      if(e.pointerType==='mouse')mouseStrike=strike(pressed,19);
      multiTouch=false;continuing=Boolean(!mouseStrike&&armed&&draft.length>1&&performance.now()-lastTap>380);
      start=continuing?armed:pressed;armed=null;pointer=e.pointerId;
      if(!continuing)draft=[start!];
      // Capture the bare canvas. Text and links keep their native selection
      // and click targets; window-level move/up finish those strokes too.
      if(e.target===el)el.setPointerCapture(e.pointerId);
      schedule();
    };
    const move=(e:PointerEvent)=>{
      if(!e.isPrimary||e.pointerType==='touch'&&multiTouch)return;
      const p=pos(e);
      if(e.pointerType!=='touch')current.hand=p;
      if((pointer===e.pointerId&&start)||(armed&&e.pointerType==='mouse')){
        if(e.pointerType==='touch'&&start&&draft.length===1){
          const dx=Math.abs(p.x-start.x)*el.clientWidth,dy=Math.abs(p.y-start.y)*el.clientHeight;
          if(Math.max(dx,dy)<9)return;
          if(dy>=dx){clearInput();return;}
        }
        const prev=draft[draft.length-1]||armed||start!;
        if(Math.hypot((p.x-prev.x)*el.clientWidth,(p.y-prev.y)*el.clientHeight)>=(armed&&draft.length<2?8:2)){
          if(pointer===e.pointerId&&current.touchesSilk(p,e.pointerType==='touch'?29:19)){
            if(e.pointerType==='touch'&&!strings.ready)pendingNote=p;
            else strings.pluck(p,draft.length===1);
          }
          if(!draft.length)draft.push(prev);
          if(draft.length===1)setDrawing(true);
          if(draft.length>=512)draft=draft.filter((_,i)=>i%2===0);
          draft.push(p);mark(stopAt(p));
          if(armed){
            clearTimeout(finishTimer);
            finishTimer=window.setTimeout(()=>{send(draft,true,false);clearInput();},460);
          }
        }
      }
      schedule();
    };
    const end=(e:PointerEvent)=>{
      const other=otherFingers.get(e.pointerId);
      if(other){
        otherFingers.delete(e.pointerId);
        const tip=pos(e);
        if(e.type==='pointerup'&&Math.hypot((tip.x-other.x)*el.clientWidth,(tip.y-other.y)*el.clientHeight)<9){
          strike(tip,29);schedule();
        }
        return;
      }
      if(pointer!==e.pointerId)return;
      if(e.type!=='pointerup'||!start){mark();clearInput();return;}
      const tip=pos(e),length=Math.hypot((tip.x-start.x)*el.clientWidth,(tip.y-start.y)*el.clientHeight);
      if(multiTouch&&length>=9){clearInput();return;}
      if(e.pointerType==='touch'&&draft.length===1&&length>=9&&
        Math.abs(tip.y-start.y)*el.clientHeight>=Math.abs(tip.x-start.x)*el.clientWidth){clearInput();return;}
      const dragged=continuing||draft.length>1||length>=(e.pointerType==='touch'?9:3);
      const selection=window.getSelection();
      if(!(dragged&&fromCopy&&selection&&!selection.isCollapsed)){
        if(dragged&&pendingNote)strings.pluck(pendingNote,true);
        send(dragged?[...draft,tip]:[tip],dragged);
        clearInput();
        if(!dragged&&e.pointerType==='mouse')armed=tip;
      }else clearInput();
    };
    const scroll=()=>{if(armed)clearInput();measure();};
    const pointToLink=(e:Event)=>{
      const target=e.target;
      const link=target instanceof Element?target.closest('a,summary'):null;
      if(!link||!root.contains(link))return;
      const rect=el.getBoundingClientRect(),p=tether(link,rect,{x:0,y:0});
      current.link={x:p.x/rect.width,y:p.y/rect.height};
      current.visit(link.getAttribute('href')||link.textContent||'');
      schedule();
    };
    const releaseLink=(e:Event)=>{
      if(e.target instanceof Element&&e.target.closest('a,summary')){current.link=null;schedule();}
    };
    const leave=()=>{current.hand=null;current.link=null;schedule();};
    const keyboard=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){clearInput();frozen=!frozen;change();return;}
      if(!frame)return;
      const lastPoint=draft[draft.length-1]||{x:.4,y:.5};
      const shifts:Record<string,Point>={ArrowLeft:{x:-.045,y:0},ArrowRight:{x:.045,y:0},ArrowUp:{x:0,y:-.045},ArrowDown:{x:0,y:.045}};
      const step=shifts[e.key];
      if(step){e.preventDefault();if(!draft.length)draft=[lastPoint];draft.push({x:Math.max(0,Math.min(1,lastPoint.x+step.x)),y:Math.max(0,Math.min(1,lastPoint.y+step.y))});}
      else if(e.key==='Enter'||e.key===' '){e.preventDefault();if(current.touchesSilk(lastPoint))strings.pluck(lastPoint,true);dispatch(draft.length>1?draft:[lastPoint],draft.length>1);draft=[];if(media.matches||frozen)current.step(.55);}
      schedule();
    };
    const blur=()=>{setHint('');if(pointer===null&&!armed)draft=[];schedule();};
    const ready=()=>{if(disposed||!el.isConnected)return;measure();};
    document.fonts.ready.then(ready);
    window.addEventListener('pointerdown',down,true);window.addEventListener('pointermove',move,{passive:true,capture:true});
    window.addEventListener('touchend',strings.retryGesture,{passive:true});window.addEventListener('click',strings.retryGesture);
    window.addEventListener('blur',clearInput);
    window.addEventListener('pointerup',end,true);window.addEventListener('pointercancel',end,true);el.addEventListener('lostpointercapture',end);
    el.addEventListener('keydown',keyboard);el.addEventListener('blur',blur);
    root.addEventListener('pointerleave',leave);root.addEventListener('pointerover',pointToLink);root.addEventListener('focusin',pointToLink);
    root.addEventListener('pointerout',releaseLink);root.addEventListener('focusout',releaseLink);
    scroller.addEventListener('scroll',scroll,{passive:true});document.addEventListener('visibilitychange',change);media.addEventListener('change',change);
    let detachPilot:(()=>void)|undefined;
    const bindPilot=()=>{
      detachPilot?.();
      detachPilot=touch.matches?pilot.bind(scoutButton.current!,schedule,setNotice):undefined;
      if(!touch.matches)setNotice('hidden');
      current.scout=null;change();
    };
    touch.addEventListener('change',bindPilot);
    window.visualViewport?.addEventListener('resize',measure);
    current.link=null;bindPilot();
    return()=>{
      detachPilot?.();current.scout=null;touch.removeEventListener('change',bindPilot);
      window.visualViewport?.removeEventListener('resize',measure);
      disposed=true;strings.close();window.clearTimeout(arrivalTimer);mark();cancelAnimationFrame(job);intersect.disconnect();resize.disconnect();current.hand=null;current.link=null;
      window.removeEventListener('pointerdown',down,true);window.removeEventListener('pointermove',move,true);
      window.removeEventListener('touchend',strings.retryGesture);window.removeEventListener('click',strings.retryGesture);
      window.removeEventListener('blur',clearInput);clearTimeout(finishTimer);
      window.removeEventListener('pointerup',end,true);window.removeEventListener('pointercancel',end,true);el.removeEventListener('lostpointercapture',end);
      el.removeEventListener('keydown',keyboard);el.removeEventListener('blur',blur);
      root.removeEventListener('pointerleave',leave);root.removeEventListener('pointerover',pointToLink);root.removeEventListener('focusin',pointToLink);
      root.removeEventListener('pointerout',releaseLink);root.removeEventListener('focusout',releaseLink);
      scroller.removeEventListener('scroll',scroll);document.removeEventListener('visibilitychange',change);media.removeEventListener('change',change);
    };
  },[current,covered,pathname,pilot]);
  // The last child reserves the bar’s own height below the footer links.
  const surface=!covered&&notice!=='hidden'?ref.current?.closest('.home-surface'):null;
  return <><div className="world-ground">
    <canvas ref={ref} className={'current-canvas'+(drawing?' drawing':'')} tabIndex={0} aria-label="Conduct the current. Tap a sail to stir its school. Click and move, or drag, to draw. End a drag on a named stop to open it. Arrow keys draw, Enter sends, Escape pauses motion." onFocus={e=>{if(e.currentTarget.matches(':focus-visible'))setHint('Arrow keys draw · Enter sends · Escape pauses');}}/>
    <button type="button" ref={scoutButton} className="scout-ship" aria-label="Scout ship. Tap for motion controls or drag to steer."><i aria-hidden="true"><b/></i></button>
    {hint&&<small className="key-hint">{hint}</small>}
  </div>
  {surface&&createPortal(<aside className="tilt-invite" aria-label="Optional motion controls">
    <p aria-live="polite">{notice==='unavailable'
      ? 'Motion access is off. You can still drag the little blue ship.'
      : <>Thanks for visiting on mobile! Want to steer a little Easter egg by tilt? Your motion readings stay on this device. I never save or send them.</>}</p>
    <div>
      {notice!=='unavailable'&&<button type="button" className="tilt-enable" disabled={notice==='pending'} onClick={()=>pilot.requestTilt?.()}>{notice==='pending'?'Waiting for permission…':'Enable tilt'}</button>}
      <button type="button" disabled={notice==='pending'} onClick={()=>{pilot.dismissNotice();setNotice('hidden');}}>{notice==='unavailable'?'Got it':'Not now'}</button>
    </div>
  </aside>,surface)}
  <canvas ref={front} aria-hidden="true" className="near-filaments"/></>;
}
