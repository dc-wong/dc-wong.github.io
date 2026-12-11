import {OrbitalFleet} from './orbital-fleet';
import {OrbitalHabitat} from './orbital-habitat';
import {OrbitalArch} from './orbital-arch';
import {OrbitalSignal} from './orbital-signal';
import {projectMartianMoons,drawMartianMoons} from './martian-relief';
import type {GlobeLayer} from './globes';
import {Itinerary,apertureDistance,type Body} from './itinerary';
import {Transfer} from './transfer';
import {Spin} from './spin';
import {makeReach,crossing,type Point} from './reach';
export type {Point} from './reach';
export type Frame={w:number;h:number;distance:number};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export class Current{
  time=0;
  hand:Point|null=null;
  private frame:Frame|null=null;
  private held?:Spin|OrbitalFleet|OrbitalHabitat;
  private fleet=new OrbitalFleet();
  private habitat=new OrbitalHabitat();
  private silk=new Transfer();
  private signal=new OrbitalSignal();
  private arch=new OrbitalArch();
  private bodies:Body[]=[];
  constructor(readonly itinerary=new Itinerary(Math.floor(Math.random()*1_000_000)),private look={x:0,y:0}){}
  step(dt:number){
    this.time+=dt;
    this.itinerary.step(dt);
    if(this.held)return;
    const follow=1-Math.exp(-dt*4.2);
    this.look.x=mix(this.look.x,this.hand?this.hand.x-.5:0,follow);
    this.look.y=mix(this.look.y,this.hand?this.hand.y-.5:0,follow);
  }

  private worldAt(p:Point){
    for(let i=this.bodies.length-1;i>=0;i--){
      const body=this.bodies[i];
      if(Math.hypot(body.x-p.x,body.y-p.y)<=body.r&&(!body.aperture||apertureDistance(p,body.aperture)<=1))return body;
    }
  }
  cursor(point:Point){
    if(!this.frame)return '';
    const p=this.screen(point);
    if(this.fleet.hover(p)||this.habitat.hover(p))return 'grab';
    const world=this.worldAt(p);
    if(this.habitat.elevatorAt(p)||world?.kind!=='moon'&&this.arch.onRim(p))return 'pointer';
    if(world)return world.kind==='moon'?'pointer':'grab';
    return this.silk.closest(p).distance<12?'pointer':'';
  }
  grab(point:Point,touch:boolean){
    if(!this.frame)return false;
    const p=this.screen(point);
    if(this.fleet.grab(p,this.time))this.held=this.fleet;
    else if(this.habitat.grab(p,this.time))this.held=this.habitat;
    else{
      const body=this.worldAt(p);
      if(!body||body.kind==='moon')return false;
      const spin=this.itinerary.spin[body.kind];
      spin.grab(p,performance.now()/1000,body,Math.min(body.r,this.frame.w*.42,this.frame.h*.61),touch);
      this.held=spin;
    }
    return true;
  }
  drag(point:Point){
    if(!this.held)return;
    if(this.held instanceof Spin){
      this.held.drag(this.screen(point),performance.now()/1000);
      this.itinerary.invalidate();
    }else this.held.drag(this.screen(point),this.time);
  }
  release(immediate:boolean){
    this.held?.release(this.held instanceof Spin?performance.now()/1000:this.time,immediate);
    this.held=undefined;
  }
  turn(direction:number){
    const body=this.bodies[this.bodies.length-1];
    if(!body||body.kind==='moon')return false;
    this.itinerary.spin[body.kind].turn(direction*.16);
    this.itinerary.invalidate();
    return true;
  }
  signalPoint(){
    const body=this.bodies[this.bodies.length-1];
    if(!this.frame||!body)return {x:.5,y:.5};
    return {x:Math.max(.07,Math.min(.93,body.x/this.frame.w)),y:Math.max(.07,Math.min(.93,body.y/this.frame.h))};
  }

  private screen(p:Point){
    return {x:p.x*this.frame!.w,y:p.y*this.frame!.h};
  }
  touchesSilk(p:Point,padding=18){
    if(!this.frame)return false;
    const q=this.screen(p);
    return this.worldAt(q)?.kind!=='moon'&&this.silk.closest(q).distance<=padding;
  }
  pulse(p:Point){
    if(this.frame)this.silk.pulse(this.screen(p),this.time);
  }
  poke(point:Point){
    if(!this.frame)return false;
    const p=this.screen(point);
    const behindMoon=this.worldAt(p)?.kind==='moon';
    return this.fleet.poke(p,this.time)||this.habitat.hit(p,this.time)||(!behindMoon&&this.arch.hit(p,this.time));
  }
  hail(point:Point){
    return !!this.frame&&this.signal.hit(this.screen(point),this.bodies,this.time);
  }
  paint(c:CanvasRenderingContext2D,sky:CanvasRenderingContext2D,gl:GlobeLayer,frame:Frame){
    const {w,h}=frame;
    const reach=makeReach(w,h,frame.distance,this.look,this.time,this.itinerary.budget.compact);
    this.frame=frame;
    if(c!==sky)c.clearRect(0,0,w,h);
    const portal=this.arch.frame(reach);
    const bodies=this.itinerary.draw(sky,gl,reach,w,h,portal);
    this.bodies=bodies;
    const lunar=bodies.find(b=>b.kind==='moon');
    const mars=bodies.find(b=>b.kind==='mars');
    const moons=portal||reach.u>=crossing?projectMartianMoons(reach,w,h):undefined;
    this.itinerary.sunlight(c,bodies,reach,w,h);
    if(moons)drawMartianMoons(c,moons,true,mars,lunar,portal);
    this.signal.draw(c,bodies,this.time);
    this.habitat.draw(c,bodies,w,h,reach,portal);
    if(moons)drawMartianMoons(c,moons,false,mars,lunar,portal);
    this.silk.prepare(reach,w,h,bodies,portal);
    if(lunar){
      c.save();c.beginPath();c.rect(0,0,w,h);c.moveTo(lunar.x+lunar.r,lunar.y);
      c.arc(lunar.x,lunar.y,lunar.r,0,Math.PI*2);c.clip('evenodd');
    }
    if(portal){
      this.silk.draw(c,this.time,'far');
      this.arch.draw(c,reach.u,this.time);
    }
    this.silk.draw(c,this.time,'near');
    if(lunar)c.restore();
    this.arch.transit(c,reach,w,h,mars);
    this.fleet.draw(c,w,h,reach,bodies,this.hand);
  }
}
