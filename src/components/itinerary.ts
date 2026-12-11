import {earth,moon,mars,courseAt,crossing,meridian,type Vector,type Reach} from './reach';
import type {World,PlanetPlate} from './terrain';
import type {Aperture} from './orbital-arch';
import {flatGlobe,type GlobeLayer} from './globes';
import {Spin,identity,product} from './spin';
import {GalacticSky} from './galaxy';
import {RenderBudget} from './render-budget';

type WorldPosition=Vector & {radius:number};
export type Body=Vector & {
  kind:World|'moon';r:number;angle:number;longitude:number;basis:number[];rotation:number[];aperture?:Aperture;
  surface:(x:number,y:number,z?:number)=>Vector;
};
export const bound=(n:number)=>Math.max(0,Math.min(1,n));
export function smooth(n:number){const t=bound(n);return t*t*(3-2*t);}

function sun(c:CanvasRenderingContext2D,x:number,y:number,r:number,alpha:number){
  if(alpha<=0)return;
  c.save();c.translate(x,y);c.globalCompositeOperation='lighter';c.globalAlpha*=alpha;
  const corona=c.createRadialGradient(0,0,0,0,0,r);
  corona.addColorStop(0,'#fffadd');corona.addColorStop(.045,'#ffd599ee');
  corona.addColorStop(.13,'#ff9d5363');corona.addColorStop(.4,'#fa875924');corona.addColorStop(1,'#ce768400');
  c.fillStyle=corona;c.fillRect(-r,-r,2*r,2*r);
  c.rotate(-.09);
  for(const width of [1.7,.62]){
    c.save();c.scale(width,width===1.7?.009:.095);
    c.fillStyle=corona;c.fillRect(-r,-r,r*2,r*2);c.restore();
  }
  c.restore();
}

const maps={
  earth:meridian(earth,courseAt(0)),
  moon:meridian(moon,courseAt(.526)),
  mars:meridian(mars,courseAt(1))
};
const dot=(a:Vector,b:Vector)=>a.x*b.x+a.y*b.y+a.z*b.z;

function locate(kind:Body['kind'],world:WorldPosition,reach:Reach,spin:Spin|undefined,rotate:boolean):Body|undefined{
  const q=reach.camera(world),radius=world.radius;
  const distance=Math.hypot(q.x,q.y,q.z);
  const tangent=Math.sqrt(distance*distance-radius*radius);
  if(q.z+tangent<=0)return;
  const magnification=2*reach.focal/(q.z+tangent);
  const x=reach.centerX+q.x*magnification,y=reach.centerY+q.y*magnification,r=radius*magnification;
  const dx=Math.max(0,Math.abs(x-reach.centerX)-reach.centerX);
  const dy=Math.max(0,Math.abs(y-reach.centerY)-reach.centerY*1.045);
  if(Math.hypot(dx,dy)>r*(kind==='moon'?1.01:1.38)||r>reach.focal*12)return;
  const [east,south,normal]=meridian(world,reach.eye);
  const correction=dot(east,reach.forward)/(distance+q.z);
  const angle=Math.atan2(dot(east,reach.down)-q.y*correction,dot(east,reach.right)-q.x*correction);
  const c=Math.cos(angle),s=Math.sin(angle);
  const basis=[c,-s,0,s,c,0,0,0,1];
  if(rotate){
    maps[kind].forEach((axis,i)=>{
      const a=dot(axis,east),b=dot(axis,south);
      basis[i]=a*c-b*s;
      basis[i+3]=a*s+b*c;
      basis[i+6]=dot(axis,normal);
    });
  }
  const rotation=spin&&spin.pose!==identity?product(basis,spin.pose):basis;
  function surface(east:number,south:number,depth=Math.sqrt(Math.max(0,1-east*east-south*south))):Vector{
    return {x:x+r*(rotation[0]*east+rotation[1]*south+rotation[2]*depth),
      y:y+r*(rotation[3]*east+rotation[4]*south+rotation[5]*depth),
      z:rotation[6]*east+rotation[7]*south+rotation[8]*depth};
  }
  return {kind,x,y,z:q.z,r,angle,longitude:spin?.angle??0,basis,rotation,surface};
}

function airglow(c:CanvasRenderingContext2D,body:Body){
  const {x,y,r}=body,blue=body.kind==='earth';
  const air=c.createRadialGradient(x,y,r*.998,x,y,r*1.115);
  air.addColorStop(0,blue?'#d6f8ff':'#ffe5c3');
  air.addColorStop(.042,blue?'#81dcffd9':'#ff9758bb');
  air.addColorStop(.17,blue?'#438eff69':'#e7543661');
  air.addColorStop(.5,blue?'#2056cc20':'#c93c351a');
  air.addColorStop(1,blue?'#132c9800':'#9f231500');
  c.fillStyle=air;c.fillRect(x-r*1.12,y-r*1.12,r*2.24,r*2.24);
}

// Clip destinations to the opening until the camera has cleared the gate.
export function apertureClip(c:CanvasRenderingContext2D,gate:Aperture){
  c.beginPath();c.ellipse(gate.x,gate.y,gate.rx,gate.r,gate.angle,0,Math.PI*2);c.clip();
}

export function apertureDistance(p:{x:number;y:number},gate:Aperture){
  const dx=p.x-gate.x,dy=p.y-gate.y,c=Math.cos(gate.angle),s=Math.sin(gate.angle);
  return Math.hypot((dx*c+dy*s)/gate.rx,(dy*c-dx*s)/gate.r);
}

export class Itinerary {
  readonly budget=new RenderBudget(typeof window==='undefined'?{}:navigator);
  private terrain?:ReturnType<typeof import('./terrain')['prepareTerrain']>;
  readonly spin={earth:new Spin('earth'),mars:new Spin('mars')};
  invalidate(){this.exposure=undefined;}
  step(dt:number){
    const earthMoved=this.spin.earth.step(dt);
    if(this.spin.mars.step(dt)||earthMoved)this.invalidate();
  }
  private plates:Partial<Record<Body['kind'],PlanetPlate>>={};
  private sky:GalacticSky;
  private exposure?:{view:Reach;layer:GlobeLayer;width:number;height:number;bodies:Body[]};
  constructor(private seed:number){
    this.sky=new GalacticSky(seed);
    // On a narrow first view keep the closest elevator and arrival port in
    // the same shot. A resize never resets a visitor's chosen longitude.
    if(typeof window!=='undefined'){
      const portrait=bound((.86-innerWidth/innerHeight)/.4);
      if(portrait){
        this.spin.earth.turn(.115*portrait);
        this.spin.mars.turn(-.235*portrait);
      }
    }
  }

  load(repaint:()=>void){
    const invalidate=()=>{this.exposure=undefined;repaint();};
    let disposed=false;
    const large=()=>this.budget.largeMaps(innerWidth,innerHeight,devicePixelRatio);
    import(/* webpackMode: "eager" */ './terrain').then(({prepareTerrain})=>{
      if(disposed)return;
      this.terrain=prepareTerrain(large,(kind,plate)=>{
        this.plates[kind]=plate;
        invalidate();
      },atlas=>{
        this.sky.setAtlas(atlas);
        invalidate();
      },this.seed);
      // A direct project link may already be at Mars by the time the
      // loader arrives, even with reduced motion and no subsequent frames.
      if(this.exposure)this.terrain.advance(this.exposure.view.u);
    });
    return ()=>{
      disposed=true;
      this.terrain?.dispose();
      this.terrain=undefined;
    };
  }

  draw(sky:CanvasRenderingContext2D,gl:GlobeLayer,reach:Reach,w:number,h:number,gate?:Aperture){
    this.terrain?.advance(reach.u);
    // Clouds drift a fraction of a pixel between frames. While parked, keep
    // their last exposure under the independently animated ships.
    const last=this.exposure,view=last?.view;
    const weather=reach.u<.14||reach.u>.84;
    const cadence=gl&&weather?(reach.compact?.24:.12):.4;
    if(last&&view&&gl===last.layer&&last.width===sky.canvas.width&&last.height===sky.canvas.height&&
      view.centerX===reach.centerX&&view.centerY===reach.centerY&&view.u===reach.u&&view.compact===reach.compact&&
      Math.abs(view.yaw-reach.yaw)+Math.abs(view.pitch-reach.pitch)<.00018&&reach.time-view.time<cadence){
      return last.bodies;
    }
    const lunar=reach.u<crossing?locate('moon',moon,reach,undefined,!!gl):undefined;
    if(gate&&lunar&&Math.hypot(gate.x-lunar.x,gate.y-lunar.y)+Math.max(gate.rx,gate.r)<lunar.r)gate=undefined;
    const beyond=gate&&Math.hypot(Math.max(gate.x,w-gate.x),Math.max(gate.y,h-gate.y))<Math.min(gate.rx,gate.r);
    gl?.begin();
    const near=reach.u<crossing&&!beyond,far=!!gate||reach.u>=crossing;
    const accelerated=!!(gl?.stars&&(reach.u>=.24||this.plates.earth)&&(!far||this.plates.mars)&&(!lunar||this.plates.moon)&&
      (!near||gl.stars.draw(this.sky,reach,w,h,false))&&
      (!far||gl.stars.draw(this.sky,reach,w,h,true,gate)));
    if(!accelerated){
      const gradient=sky.createLinearGradient(0,0,w*.3,h);
      gradient.addColorStop(0,'#020710');gradient.addColorStop(.58,'#080e1b');gradient.addColorStop(1,'#141325');
      sky.fillStyle=gradient;sky.fillRect(0,0,w,h);
      if(near)this.sky.paint(sky,reach,w,h);
      if(far){
        sky.save();
        if(gate)apertureClip(sky,gate);
        sky.fillStyle=gradient;sky.fillRect(0,0,w,h);
        this.sky.paint(sky,reach,w,h,true);
        sky.restore();
      }
    }
    gl?.surfaces(w,h,accelerated,reach.time,reach.compact);
    const bodies:Body[]=[];
    const paint=(kind:Body['kind'],world:WorldPosition,aperture?:Aperture)=>{
      const body=kind==='moon'?lunar:locate(kind,world,reach,this.spin[kind],!!gl);
      if(!body)return;
      body.aperture=aperture;
      const {r,x,y,angle}=body;
      bodies.push(body);
      const planet=this.plates[kind];
      const plate=planet?.surface;
      if(accelerated&&gl&&plate){gl.draw(body,plate,aperture,planet?.air);return;}
      sky.save();
      if(aperture)apertureClip(sky,aperture);
      if(kind!=='moon')airglow(sky,body);
      if(gl&&plate)gl.draw(body,plate,aperture,planet?.air);
      else{
        sky.translate(x,y);sky.rotate(angle);
        if(plate){
          const pose=kind==='moon'?identity:this.spin[kind].pose;
          sky.drawImage(flatGlobe(plate,kind,pose,reach.time,planet?.air,reach.compact),-r,-r,r*2,r*2);
        }
        else{
          const wash=sky.createRadialGradient(.41*r,-.84*r,0,.41*r,-.84*r,1.43*r);
          wash.addColorStop(0,kind==='earth'?'#72acc7':kind==='mars'?'#c8734c':'#999ba0');wash.addColorStop(1,'#040b18');
          sky.fillStyle=wash;sky.beginPath();sky.arc(0,0,r,0,Math.PI*2);sky.fill();
        }
      }
      sky.restore();
    };
    if(gate||reach.u>=crossing)paint('mars',mars,gate);
    if(reach.u<crossing)paint('moon',moon);
    if(reach.u<.24)paint('earth',earth);
    this.exposure={view:reach,layer:gl,width:sky.canvas.width,height:sky.canvas.height,bodies};
    return bodies;
  }

  sunlight(c:CanvasRenderingContext2D,bodies:Body[],reach:Reach,w:number,h:number){
    for(const body of bodies){
      if(body.kind==='moon')continue;
      const home=body.kind==='earth';
      const exposure=home?1-smooth((reach.u-.012)/.073):smooth((reach.u-.9)/.1);
      const angle=body.angle+(home?.263:-.222);
      sun(c,body.x+Math.sin(angle)*body.r,body.y-Math.cos(angle)*body.r,Math.min(w*.218,h*.268),exposure);
    }
  }
}
