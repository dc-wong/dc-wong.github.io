import {notes} from '../content/site';
import {Current} from './current';
import type {GlobeLayer} from './globes';
import {Lettering} from './lettering';

// Notes inherit their project's place in the flight and in navigation.
export function recordScene(path:string){
  const [,route,slug]=path.split('/');
  const note=route==='writing'&&notes.find(item=>item.slug===slug);
  if(note)return recordScene(note.related);
  if(route==='about')return {section:route,progress:0};
  if(route==='gazeval')return {section:'research',progress:.927};
  if(route==='research')return {section:route,progress:1};
  if(slug==='milo')return {section:route,progress:.667};
  if(slug==='halo')return {section:route,progress:.209,look:{x:.83,y:-.64}};
  if(slug==='energy-intelligence')return {section:route,progress:.047};
  return {section:route,progress:.425,look:{x:-.72,y:-.16}};
}

export function mountRecordVista(flight:Current,path:string,planets:HTMLCanvasElement,
  layer:{current:GlobeLayer},signal:HTMLCanvasElement){
  const cover=document.querySelector<HTMLElement>('.record-opening')!;
  const view=cover.querySelector<HTMLElement>('.record-vista')!;
  const sky=view.querySelector<HTMLCanvasElement>('.sky')!.getContext('2d',{alpha:false})!;
  const traffic=view.querySelector<HTMLCanvasElement>('.traffic')!.getContext('2d')!;
  view.insertBefore(planets,traffic.canvas);
  // Reuse terrain and GPU textures, but keep the reader's clock, gestures and
  // traffic independent of the moment they left on the home page.
  const {progress,look}=recordScene(path);
  const scene=new Current(flight.itinerary,look);
  const distance=progress*12;
  const {budget}=scene.itinerary;
  const dialog=cover.closest('dialog')!;
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const title=new Lettering(cover.querySelector<HTMLElement>('.lettering')!,.28);
  let w=0,h=0,job=0,previous=0,started=0;
  let visible=true,dirty=true,formed=false,disposed=false,inspecting=false;
  const paint=(now:number)=>{
    job=0;
    if(disposed||!view.isConnected||document.hidden||!w||!h)return;
    if(!started)started=now;
    const animate=!media.matches&&!budget.compact;
    if(!formed){
      formed=!animate||!visible||now-started>=480;
      title.reveal(formed?1:(now-started+1)/480);
    }
    if(!visible||inspecting)return;
    if(dirty||now-previous>=60){
      if(animate&&previous)scene.time+=Math.min(.08,(now-previous)/1000);
      previous=now;
      if(dirty){
        budget.resize(w,h,sky,planets,traffic);
        scene.itinerary.invalidate();
        dirty=false;
      }
      scene.paint(traffic,sky,layer.current,{w,h,distance});
    }
    if(animate)job=requestAnimationFrame(paint);
  };
  const schedule=()=>{
    dirty=true;
    if(!disposed&&!document.hidden&&!job)job=requestAnimationFrame(paint);
  };
  const resize=new ResizeObserver(([entry])=>{
    w=entry.contentRect.width;h=entry.contentRect.height;
    schedule();
  });
  const intersection=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible||!formed)schedule();
  });
  const figure=(event:Event)=>{
    if(!(event.target instanceof HTMLDialogElement)||event.target===dialog)return;
    inspecting=event.target.open;
    if(!inspecting)schedule();
  };
  dialog.addEventListener('toggle',figure,true);
  resize.observe(view);intersection.observe(view);
  signal.addEventListener('surface',schedule);
  media.addEventListener('change',schedule);
  document.addEventListener('visibilitychange',schedule);
  return ()=>{
    disposed=true;
    cancelAnimationFrame(job);
    title.reset();
    resize.disconnect();intersection.disconnect();
    dialog.removeEventListener('toggle',figure,true);
    signal.removeEventListener('surface',schedule);
    media.removeEventListener('change',schedule);
    document.removeEventListener('visibilitychange',schedule);
    planets.remove();
    scene.itinerary.invalidate();
  };
}
