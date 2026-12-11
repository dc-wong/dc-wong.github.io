import {apertureClip,type Body} from './itinerary';
import {martianMoons} from './martian-orbits';
import type {Aperture} from './orbital-arch';
import {mars,type Reach} from './reach';

type MoonName = (typeof martianMoons)[number]['name'];
type Crater = readonly [x:number, y:number, radius:number];

// Radial samples around the limb, starting at the eastern tip. The softer
// outline of Deimos comes from the broad slopes of its regolith.
const profiles = {
  Phobos: [.94,.87,.90,.87,.95,.89,.82,.92,.88,.78,.80,.95,.90,.96,.79,.88],
  Deimos: [.93,.87,.83,.83,.86,.96,.93,.84,.80,.85,.94,.93,.86,.81,.87,.96]
};
const impacts:Record<MoonName,readonly Crater[]> = {
  Phobos: [[.26,-.20,.31],[-.15,-.46,.11],[-.39,.09,.10],[.41,.22,.083],[-.31,.25,.068],[.63,-.11,.064]],
  Deimos: [[.27,-.25,.14],[.43,.07,.09],[-.33,-.12,.08],[-.02,.25,.055]]
};
const portraits:Partial<Record<MoonName,HTMLCanvasElement>> = {};
const tau = 2*Math.PI;

function impactHeight(x:number,y:number,craters:readonly Crater[]){
  let height=0;
  for(const [cx,cy,radius] of craters){
    const dx=(x-cx)/radius,dy=(y-cy)/(radius*.83);
    const squared=dx*dx+dy*dy;
    if(squared>1.5)continue;
    const bowl=Math.max(0,1-squared);
    const rim=Math.max(0,1-4.5*Math.abs(Math.sqrt(squared)-.96));
    height+=radius*(.105*rim*rim-.45*bowl*bowl);
  }
  return height;
}

function paintMoon(name:MoonName){
  const phobos=name==='Phobos';
  const size=phobos?128:96,scale=size/2;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const c=canvas.getContext('2d')!;
  const pixels=c.createImageData(size,size);
  const height=new Float32Array(size*size),coverage=new Uint8Array(size*size);
  const limb=profiles[name],craters=impacts[name];
  for(let j=1;j<size-1;j++){
    for(let i=1;i<size-1;i++){
      const x=(i+.5)/scale-1,y=(j+.5)/scale-1;
      const latitude=(y+(phobos?.20:-.32)*x)/(phobos?.78:.70);
      const angle=(Math.atan2(latitude,x)/tau+1)*limb.length;
      const sector=Math.floor(angle),t=angle-sector;
      const a=limb[sector%limb.length],b=limb[(sector+1)%limb.length];
      const outline=a+(b-a)*t*t*(3-2*t);
      const radial=Math.hypot(x,latitude)/outline;
      if(radial>=1)continue;
      const index=j*size+i;
      const dome=Math.sqrt(1-radial*radial);
      const ridge=Math.sin(11*x+8*y)*Math.sin(6*y-2*x);
      let z=.64*dome+.035*ridge+impactHeight(x,y,craters);
      if(phobos){
        // Shallow, roughly parallel furrows curve around the shoulder below Stickney.
        const furrow=Math.max(0,Math.cos(79*(y+.31*x-.32*x*x)));
        z-=.012*furrow**6*Math.max(0,1-2.6*Math.abs(y+.30*x-.13));
      }
      height[index]=z;
      coverage[index]=Math.min(255,(1-radial)*scale*235);
    }
  }
  // Light the relief once with the same raking sunlight as the Mars terrain.
  // A little cooler light on the night side keeps the eclipsing limb legible.
  let seed=phobos?308:901;
  for(let i=size;i<height.length-size;i++){
    if(!coverage[i])continue;
    const nx=(height[i-1]-height[i+1])*scale*.5;
    const ny=(height[i-size]-height[i+size])*scale*.5;
    const incidence=(.78*nx-.47*ny-.30)/Math.hypot(1,nx,ny);
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const grit=seed/4294967296-.5;
    const light=Math.sqrt(Math.max(0,(incidence+.30)/1.20));
    const tone=light*(1+(phobos?.23:.10)*grit);
    const k=i*4;
    pixels.data[k]=32+tone*(phobos?211:194);
    pixels.data[k+1]=32+tone*(phobos?189:161);
    pixels.data[k+2]=39+tone*(phobos?160:139);
    pixels.data[k+3]=coverage[i];
  }
  c.putImageData(pixels,0,0);
  return canvas;
}

function drawMartianMoon(c:CanvasRenderingContext2D,name:MoonName,x:number,y:number,r:number,angle:number){
  const portrait=portraits[name]??=paintMoon(name);
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.drawImage(portrait,-r,-r,2*r,2*r);
  c.restore();
}

type MoonView={name:MoonName;x:number;y:number;r:number;distanceSquared:number;behindMars:boolean};

export function projectMartianMoons(reach:Reach,w:number,h:number){
  const {eye}=reach;
  // At the apparent limb, a sightline touches Mars at this distance.
  // Testing along the sightline also works when the camera banks past Mars.
  const horizonSquared=(mars.x-eye.x)**2+(mars.y-eye.y)**2+(mars.z-eye.z)**2-mars.radius**2;
  const views:MoonView[]=[];
  for(const moon of martianMoons){
    const center=moon.position(reach.time);
    const p=reach.project(center);
    if(p.z<=0)continue;
    const r=p.scale*moon.radius;
    if(p.x+r<0||p.x-r>w||p.y+r<0||p.y-r>h)continue;
    const distanceSquared=(center.x-eye.x)**2+(center.y-eye.y)**2+(center.z-eye.z)**2;
    views.push({name:moon.name,x:p.x,y:p.y,r,distanceSquared,behindMars:distanceSquared>horizonSquared});
  }
  return views.sort((a,b)=>b.distanceSquared-a.distanceSquared);
}

function clearLimb(c:CanvasRenderingContext2D,moon:MoonView,body?:Body){
  if(!body)return true;
  const gap=Math.hypot(moon.x-body.x,moon.y-body.y)-body.r;
  if(gap<=-moon.r)return false;
  if(gap<moon.r){
    c.beginPath();
    c.rect(moon.x-moon.r,moon.y-moon.r,2*moon.r,2*moon.r);
    c.moveTo(body.x+body.r,body.y);
    c.arc(body.x,body.y,body.r,0,tau);
    c.clip('evenodd');
  }
  return true;
}

export function drawMartianMoons(c:CanvasRenderingContext2D,views:MoonView[],behindMars:boolean,
  planet:Body|undefined,lunar:Body|undefined,gate?:Aperture){
  for(const moon of views){
    if(moon.behindMars!==behindMars)continue;
    c.save();
    if(clearLimb(c,moon,lunar)&&clearLimb(c,moon,behindMars?planet:undefined)){
      if(gate)apertureClip(c,gate);
      drawMartianMoon(c,moon.name,moon.x,moon.y,moon.r,planet?.angle??0);
    }
    c.restore();
  }
}
