import type {WeatherAtlas} from './relief';
import {bitmap,unpackWeather} from './weather';
import {gasAtlas} from './galaxy';
import {crossing} from './reach';

export type World='earth'|'mars';
export type Atlas=HTMLImageElement|ImageBitmap;
export type PlanetPlate={surface:Atlas|ImageData;air?:WeatherAtlas};

async function fetchMap(name:string){
  const url='/assets/flight/'+name+'.webp';
  const response=await fetch(url);
  if(!response.ok)throw new Error('Unable to load '+url+' ('+response.status+')');
  return response.blob();
}

async function decodeImage(blob:Blob):Promise<Atlas>{
  if(typeof createImageBitmap==='function'){
    try{return await bitmap(blob);}catch{ /* Older WebKit can still display the file in an image. */ }
  }
  const image=new Image();
  image.src=URL.createObjectURL(blob);
  try{await image.decode();return image;}finally{URL.revokeObjectURL(image.src);}
}

async function decodePlate(name:string,hasWeather:boolean,preview:boolean):Promise<PlanetPlate>{
  const [surface,weather]=await Promise.all([fetchMap(name),hasWeather?fetchMap(name+'-weather'):undefined]);
  // Decode large maps in the worker. Sending compressed blobs keeps Safari
  // from stopping the camera to decode several million pixels on the main thread.
  if(!preview&&typeof OffscreenCanvas!=='undefined'&&typeof Worker!=='undefined'){
    try{
      const worker=new Worker(new URL('./atlas-worker.ts',import.meta.url));
      const plate=await new Promise<PlanetPlate|null>((resolve,reject)=>{
        worker.onmessage=event=>resolve(event.data);
        worker.onerror=reject;
        worker.postMessage({surface,weather});
      }).finally(()=>worker.terminate());
      if(plate)return plate;
    }catch{ /* Worker startup failed. Reuse the downloaded maps below. */ }
  }
  const [image,wind]=await Promise.all([decodeImage(surface),weather&&decodeImage(weather)]);
  return {surface:image,air:wind&&unpackWeather(wind)};
}

function skyAtlas(ready:(sky:ReturnType<typeof gasAtlas>)=>void,seed:number){
  let worker:Worker|undefined,timer=0;
  const fallback=()=>{
    worker?.terminate();
    timer=window.setTimeout(()=>ready(gasAtlas(seed)),0);
  };
  try{
    worker=new Worker(new URL('./terrain-worker.ts',import.meta.url));
    worker.onmessage=({data})=>{worker?.terminate();ready(data);};
    worker.onerror=fallback;
    worker.postMessage(seed);
  }catch{fallback();}
  return ()=>{worker?.terminate();clearTimeout(timer);};
}

export function prepareTerrain(large:()=>boolean,publish:(kind:World|'moon',plate:PlanetPlate)=>void,skyReady:(sky:ReturnType<typeof gasAtlas>)=>void,seed:number){
  let closed=false,previewReady=false,earthStarted=false,moonStarted=false,marsStarted=false,distance=-1;
  const release=skyAtlas(skyReady,seed);
  async function load(kind:World|'moon',suffix=large()?'-large':''){
    const name=kind+suffix;
    try{
      const plate=await decodePlate(name,kind!=='moon',suffix==='-preview');
      if(!closed)publish(kind,plate);
    }catch{
      // Keep the preview or the shaded disc if even the small map is unavailable.
      if(!closed&&suffix==='-large')await load(kind,'');
    }
  }
  function advance(u:number){
    distance=u;
    if(closed||u<0)return;
    if(previewReady&&!earthStarted&&u<.17){
      earthStarted=true;
      load('earth');
    }
    if(!moonStarted&&u>.015&&u<crossing){
      moonStarted=true;
      load('moon');
    }
    // Start the destination map before the first sight of it in the gate.
    if(!marsStarted&&u>=.45){
      marsStarted=true;
      load('mars');
    }
  }
  load('earth','-preview').then(()=>{
    previewReady=true;
    advance(distance);
  });
  return {advance,dispose(){closed=true;release();}};
}
