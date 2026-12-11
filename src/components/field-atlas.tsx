import React, {createContext,useContext,useEffect,useMemo,useRef,useState} from 'react';
import {useLocation} from 'react-router-dom';
import {Current, Point} from './current';
import {SilkStrings} from './silk-strings';
import {bound,smooth} from './itinerary';
import {prepareGlobeLayer,type GlobeLayer} from './globes';
import {Lettering} from './lettering';
import {mountRecordVista} from './record-vista';

const Context=createContext<{current:Current;covered:boolean}|null>(null);
export function FieldProvider({children,covered}:{children:React.ReactNode;covered:boolean}){
  const current=useMemo(()=>new Current(),[]);
  return <Context.Provider value={{current,covered}}>{children}</Context.Provider>;
}
function frameFor(el:HTMLCanvasElement){
  const rect=el.getBoundingClientRect(),w=rect.width,h=rect.height;
  const root=el.closest<HTMLElement>('.home-surface')!;
  const footer=root.querySelector('footer')!.getBoundingClientRect();
  const viewport=window.innerHeight,travel=Math.max(1,footer.bottom+window.scrollY-viewport);
  return {w,h,travel};
}

type Scene={element:HTMLElement;title:Lettering;exposure?:number};
function reveal(root:HTMLElement,scenes:Scene[],frame:ReturnType<typeof frameFor>,distance:number,compact:boolean){
  const {w,h}=frame,chapters=scenes.length-1;
  const portrait=w<=760&&h>w;
  const u=distance/12;
  const launch=1-smooth((u-.006)/.039);
  if(root.style.getPropertyValue('--launch')!==String(launch)){
    root.style.setProperty('--launch',String(launch));
    root.toggleAttribute('data-departed',launch<.1);
  }
  for(let i=0;i<scenes.length;i++){
    const {element:scene,title}=scenes[i];
    const offset=(u-i/chapters)*chapters;
    // Give the carrier and the fold a clear field between questions.
    const exposure=bound((.42-Math.abs(offset))/.221);
    let t=exposure;
    if(i===1)t=Math.min(t,smooth((u-.142)/.033));
    if(i===2)t=Math.min(t,smooth((u-.343)/.044));
    if(i===3)t=Math.min(t,1-smooth((u-.614)/.042));
    if(i===5)t=Math.min(t,smooth((u-.951)/.033));
    if(i===4)t=Math.min(t,smooth((u-.737)/.043));
    if(portrait&&i===3)t=Math.min(t,smooth((u-.538)/.042));
    if(t===scenes[i].exposure)continue;
    scenes[i].exposure=t;
    if(!compact)title.reveal(smooth(t*1.24));
    scene.toggleAttribute('data-away',t<.08);
    scene.style.setProperty('--exposure',String(smooth(t)));
    scene.style.setProperty('--copy',String(smooth((t-.2)/.65)));
    scene.style.setProperty('--stamp',String(smooth(t*1.55)));
  }
}

export function WorldGround(){
  const {current,covered}=useContext(Context)!;
  const {pathname}=useLocation();
  const ref=useRef<HTMLCanvasElement>(null);
  const skyCanvas=useRef<HTMLCanvasElement>(null);
  const planetCanvas=useRef<HTMLCanvasElement|undefined>(undefined);
  const layer=useRef<GlobeLayer>(undefined);
  const [hint,setHint]=useState('');
  // One WebGL surface moves between the flight and the open reader. Its
  // context and uploaded planet maps survive navigation in both directions.
  useEffect(()=>{
    const planets=planetCanvas.current=document.createElement('canvas');
    planets.className='planets';
    planets.setAttribute('aria-hidden','true');
    const notify=()=>ref.current?.dispatchEvent(new Event('surface'));
    let cancel:(()=>void)|undefined;
    const restore=()=>{
      cancel=prepareGlobeLayer(planets,renderer=>{
        layer.current=renderer;
        if(!renderer)current.itinerary.budget.software();
        current.itinerary.invalidate();
        notify();
      });
    };
    const lost=(e:Event)=>{
      e.preventDefault();cancel?.();layer.current=undefined;notify();
    };
    restore();
    planets.addEventListener('webglcontextlost',lost);
    planets.addEventListener('webglcontextrestored',restore);
    return ()=>{
      cancel?.();layer.current?.dispose();layer.current=undefined;planets.remove();
      planets.removeEventListener('webglcontextlost',lost);
      planets.removeEventListener('webglcontextrestored',restore);
    };
  },[current]);
  useEffect(()=>current.itinerary.load(()=>ref.current?.dispatchEvent(new Event('surface'))),[current]);
  useEffect(()=>{
    const el=ref.current!,ctx=el.getContext('2d');
    const planets=planetCanvas.current!,sky=skyCanvas.current!.getContext('2d',{alpha:false})!;
    if(!ctx)return;
    if(covered)return mountRecordVista(current,pathname,planets,layer,el);
    el.before(planets);
    const root=el.closest<HTMLElement>('.home-surface')!;
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const scenes:Scene[]=Array.from(root.querySelectorAll<HTMLElement>('[data-scene]'),(element,i)=>({
      element,title:new Lettering(element.querySelector<HTMLElement>('.lettering')!,[.62,.76,.23,.21,.72,.39][i])
    }));
    const resetTitles=()=>{
      for(const scene of scenes){
        const {title,element}=scene;
        scene.exposure=undefined;
        title.reset();
        if(media.matches){element.removeAttribute('data-away');element.style.removeProperty('--exposure');}
      }
    };
    const strings=new SilkStrings();
    const otherFingers=new Map<number,Point>();
    const touch=matchMedia('(pointer: coarse)');
    let frame:ReturnType<typeof frameFor>,job=0,last=0,dirty=true,frozen=false;
    let visible=true,disposed=false;
    let press:{id:number;start:Point;grabbed:boolean;moved:boolean}|undefined;
    let cameraDistance:number|undefined,velocity=0,previousScroll=-1;
    const budget=current.itinerary.budget;
    let activeUntil=0,wasActive=false;
    const draw=(now:number)=>{
      job=0;
      if(disposed||document.hidden||!visible)return;
      const scroll=window.scrollY;
      const refresh=dirty||previousScroll!==scroll;
      previousScroll=scroll;
      const measured=dirty;
      if(measured){frame=frameFor(el);dirty=false;}
      if(!frame||!frame.w||!frame.h)return;
      const u=bound(scroll/frame.travel),chapters=scenes.length-1;
      const target=12*(media.matches?Math.round(u*chapters)/chapters:u);
      const moving=refresh||cameraDistance!==target;
      const active=moving||!!press||now<activeUntil;
      const interval=last?now-last:0;
      const continuous=!frozen&&!media.matches;
      // Ambient motion can coast. Never make a scroll, drag, or wake-up
      // wait for an ambient frame, even on the lowest setting.
      if(!continuous||moving||!last||interval>=(active?13:budget.idleInterval)){
        const elapsed=Math.max(0,interval/1000);
        const lowered=active&&wasActive&&budget.observe(interval);
        wasActive=active;
        if(lowered)resetTitles();
        if(measured||lowered||!last){
          budget.resize(frame.w,frame.h,sky,planets,ctx);
          current.itinerary.invalidate();
        }
        const dt=Math.min(.09,elapsed);
        if(continuous&&dt)current.step(dt);
        last=now;
        if(cameraDistance===undefined||!continuous){
          cameraDistance=target;velocity=0;
        }else{
          // Exact critically damped response. A wheel detent has an onset,
          // a continuous velocity and a coast, even at variable refresh rates.
          const rate=touch.matches?21:15;
          const offset=cameraDistance-target;
          const drive=velocity+offset*rate,falloff=Math.exp(-rate*elapsed);
          velocity=(velocity-drive*elapsed*rate)*falloff;
          cameraDistance=target+(offset+drive*elapsed)*falloff;
          if(Math.abs(cameraDistance-target)<.0001&&Math.abs(velocity)<.003){
            cameraDistance=target;velocity=0;
          }
        }
        if((moving||lowered)&&!media.matches)reveal(root,scenes,frame,cameraDistance,budget.compact);
        current.paint(ctx,sky,layer.current,{...frame,distance:cameraDistance});
        if(current.hand&&!press){
          const cursor=current.cursor(current.hand);
          if(el.style.cursor!==cursor)el.style.cursor=cursor;
        }
      }
      if(continuous)job=requestAnimationFrame(draw);
    };
    const schedule=()=>{
      if(!disposed&&!job&&!document.hidden&&visible)job=requestAnimationFrame(draw);
    };
    const interact=()=>{activeUntil=performance.now()+550;schedule();};
    const measure=()=>{dirty=true;schedule();};
    el.addEventListener('surface',schedule);
    const resize=new ResizeObserver(()=>{resetTitles();measure();});resize.observe(el);resize.observe(root);
    const intersect=new IntersectionObserver(([v])=>{visible=v.isIntersecting;last=0;if(visible)schedule();else{cancelAnimationFrame(job);job=0;}});intersect.observe(el);
    const change=()=>{
      root.toggleAttribute('data-flight',!media.matches);
      if(media.matches)root.removeAttribute('data-departed');
      resetTitles();cameraDistance=undefined;dirty=true;cancelAnimationFrame(job);job=0;last=0;schedule();
    };
    const pos=(e:PointerEvent)=>({x:bound(e.clientX/frame.w),y:bound(e.clientY/frame.h)});
    const clearInput=()=>{
      if(press)current.release(true);
      press=undefined;otherFingers.clear();el.style.cursor='';
    };
    const tap=(p:Point,padding:number)=>{
      if(current.poke(p))strings.chord(p);
      else if(current.touchesSilk(p,padding)){strings.pluck(p,true);current.pulse(p);}
      else if(current.hail(p))strings.chord(p);
      if(media.matches||frozen)current.step(.42);
      interact();
    };
    const travel=(a:Point,b:Point)=>Math.hypot((a.x-b.x)*frame.w,(a.y-b.y)*frame.h);
    const down=(e:PointerEvent)=>{
      if(e.button!==0||!frame||e.target!==el)return;
      const p=pos(e);
      if(!e.isPrimary){
        if(e.pointerType==='touch')otherFingers.set(e.pointerId,p);
        return;
      }
      if(press)return;
      const grabbed=current.grab(p,e.pointerType==='touch');
      press={id:e.pointerId,start:p,grabbed,moved:false};
      if(grabbed)el.style.cursor='grabbing';
      el.setPointerCapture(e.pointerId);
      interact();
    };
    const move=(e:PointerEvent)=>{
      if(!e.isPrimary||!frame)return;
      const p=pos(e);
      if(e.pointerType!=='touch')current.hand=p;
      if(press?.id===e.pointerId){
        if(!press.moved){
          const dx=Math.abs(p.x-press.start.x)*frame.w,dy=Math.abs(p.y-press.start.y)*frame.h;
          if(Math.hypot(dx,dy)<(e.pointerType==='touch'?8:4))return;
          // Let the browser claim vertical pans and pinch gestures.
          if(e.pointerType==='touch'&&(dy>dx||otherFingers.size))return;
          press.moved=true;
        }
        if(press.grabbed)current.drag(p);
        else if(current.touchesSilk(p,e.pointerType==='touch'?28:18))strings.pluck(p,false);
      }
      if(media.matches&&!press&&current.hand)el.style.cursor=current.cursor(current.hand);
      else interact();
    };
    const end=(e:PointerEvent)=>{
      const other=otherFingers.get(e.pointerId);
      if(other){
        otherFingers.delete(e.pointerId);
        if(e.type==='pointerup'&&travel(other,pos(e))<9)tap(other,29);
        return;
      }
      if(press?.id!==e.pointerId)return;
      const {moved,start,grabbed}=press;
      const up=e.type==='pointerup',tip=pos(e),finger=e.pointerType==='touch';
      const click=up&&!moved&&travel(start,tip)<(finger?9:5);
      if(grabbed&&up&&moved)current.drag(tip);
      current.release(!up||!moved||frozen||media.matches);
      press=undefined;el.style.cursor='';
      if(click)tap(start,finger?29:19);
      interact();
    };
    const scroll=()=>{if(press)clearInput();interact();};
    const focusChapter=(e:Event)=>{
      const target=e.target;
      const link=target instanceof Element?target.closest('a,summary'):null;
      if(!link||!root.contains(link))return;
      // A fixed link cannot trigger the browser's normal scroll-into-view.
      // Tab to its document stop, then show that shot without a fly-through.
      if(link.matches(':focus-visible')&&!media.matches&&frame){
        const scene=link.closest('[data-scene]');
        const i=scene?scenes.findIndex(item=>item.element===scene):0;
        if((scene&&scene.hasAttribute('data-away'))||(!scene&&root.hasAttribute('data-departed'))){
          cameraDistance=undefined;
          window.scrollTo({top:i*frame.travel/(scenes.length-1),behavior:'instant'});measure();
        }
      }
    };
    const leave=()=>{current.hand=null;el.style.cursor='';interact();};
    const keyboard=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){clearInput();frozen=!frozen;change();return;}
      if(!frame)return;
      const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
      if(dx&&current.turn(dx))e.preventDefault();
      else if(e.key==='Enter'||e.key===' '){e.preventDefault();tap(current.signalPoint(),19);}
      interact();
    };
    const blur=()=>{setHint('');interact();};
    const ready=()=>{if(disposed||!el.isConnected)return;resetTitles();measure();};
    document.fonts.ready.then(ready);
    window.addEventListener('pointerdown',down,true);window.addEventListener('pointermove',move,{passive:true,capture:true});
    window.addEventListener('touchend',strings.retryGesture,{passive:true});window.addEventListener('click',strings.retryGesture);
    window.addEventListener('blur',clearInput);
    window.addEventListener('pointerup',end,true);window.addEventListener('pointercancel',end,true);el.addEventListener('lostpointercapture',end);
    el.addEventListener('keydown',keyboard);el.addEventListener('blur',blur);
    root.addEventListener('pointerleave',leave);root.addEventListener('focusin',focusChapter);
    window.addEventListener('scroll',scroll,{passive:true});document.addEventListener('visibilitychange',change);media.addEventListener('change',change);
    window.visualViewport?.addEventListener('resize',measure);
    change();
    return()=>{
      resetTitles();el.removeEventListener('surface',schedule);
      window.visualViewport?.removeEventListener('resize',measure);
      disposed=true;strings.close();clearInput();cancelAnimationFrame(job);intersect.disconnect();resize.disconnect();current.hand=null;
      window.removeEventListener('pointerdown',down,true);window.removeEventListener('pointermove',move,true);
      window.removeEventListener('touchend',strings.retryGesture);window.removeEventListener('click',strings.retryGesture);
      window.removeEventListener('blur',clearInput);
      window.removeEventListener('pointerup',end,true);window.removeEventListener('pointercancel',end,true);el.removeEventListener('lostpointercapture',end);
      el.removeEventListener('keydown',keyboard);el.removeEventListener('blur',blur);
      root.removeEventListener('pointerleave',leave);root.removeEventListener('focusin',focusChapter);
      window.removeEventListener('scroll',scroll);document.removeEventListener('visibilitychange',change);media.removeEventListener('change',change);
    };
  },[current,covered,pathname]);
  return <div className="world-ground">
    <canvas aria-hidden="true" className="sky" ref={skyCanvas}/>
    <canvas ref={ref} className="current-canvas" tabIndex={0} aria-label="Drag Earth or Mars to spin it, move a ship, or turn an orbital ring. Tap to send a signal, launch an elevator, or play the silk. Left and right turn Earth or Mars, Enter sends, Escape pauses motion." onFocus={e=>{if(e.currentTarget.matches(':focus-visible'))setHint('Left and right rotate · Enter signals · Escape pauses');}}/>
    {hint&&<small className="key-hint">{hint}</small>}
  </div>;
}
