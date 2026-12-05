import {flightPoint} from './flight';
import {maneuverEnvelope,wakeAt,type Maneuver,type Wake} from './wake';
import type {Point, Reach, Vector} from './reach';

const turn = 2 * Math.PI;
const mix = (a:number, b:number, t:number) => a + (b-a)*t;
const fraction = (x:number) => x-Math.floor(x);
const noise = (key:number) => fraction(Math.sin(key*12.9898+78.233)*43758.5453);
const tints = ['163,169,246', '248,162,115', '208,176,229'];
const pigment = (rgb:string, alpha:number) => 'rgba('+rgb+','+alpha+')';
type Swimmer = Point & {vx:number; vy:number; ax:number; ay:number; phase:number; alarm:number};
type Colony = {
  id:number; home:Vector; radius:number; tilt:number; phase:number; pace:number; tint:number;
  swim:ReturnType<typeof swimStroke>; strokeOrigin:number; bearing?:number;
  contact?:Point & {at:number};
  maneuver?:Maneuver;
  school:Swimmer[]; signal:number; mass:number; polarity:number; offset:Vector; velocity:Vector;
};
type Visitor = Colony & {center:Vector; screen:Vector; size:number; across:Point; normal:Point; hull:Path2D[]};
type Encounter = 'pass'|'arrival';
type Disturbance = {at:number;p:Point;strength:number};

// Each fin stroke advances the ship along a turning patrol. Its speed grows
// through compression and eases during recovery, always moving forward.
function swimStroke(time:number,mass:number,pace:number,origin:number,tilt:number){
  const agility=1/Math.sqrt(mass),cadence=(1.55+.56*agility)*pace;
  const beat=time*cadence+origin,rate=.19*agility*pace;
  const theta=origin+rate*(time+.56*Math.sin(beat)/cadence);
  const radius=1+.29*agility,co=Math.cos(tilt),si=Math.sin(tilt);
  const x=radius*Math.sin(theta);
  const y=radius*(.57*Math.cos(theta)+.14*Math.sin(2*theta+origin));
  const dx=radius*Math.cos(theta),dy=radius*(-.57*Math.sin(theta)+.28*Math.cos(2*theta+origin));
  return {x:co*x-si*y,y:si*x+co*y,z:.40*Math.sin(theta+.7),
    tangent:{x:co*dx-si*dy,y:si*dx+co*dy,z:.40*Math.cos(theta+.7)},beat};
}

// One soft surface, seen through both layers of its mantle. Ribs wrap around
// the body, while the thinner free edge and its streamers lag behind the tip.
function mantle(c:CanvasRenderingContext2D, body:Visitor, time:number, light:boolean){
  const r=body.size, beat=body.swim.beat, tint=light?'116,109,128':tints[body.tint];
  const pearl=light?'125,88,66':'255,224,185';
  const breath=Math.sin(beat);
  const form=(body.id%3+3)%3;
  const age=body.contact?time-body.contact.at:Infinity;
  const recoil=age<2.5?Math.sin(age*8)*Math.exp(-age*2):0;
  function skin(u:number, a:number):Point{
    const envelope=Math.max(0,Math.sin(Math.PI*u));
    const belly=form===1 ? Math.pow(envelope,.56)*(.26+.58*u) :
      Math.pow(envelope,.78)*(form===0?.19+.23*u:.35+.17*u);
    const width=belly*(1+.14*Math.sin(beat-4*u));
    const tail=1-u;
    const wave=.13*Math.sin(u*5.3+.48*breath)-.11*u+.13*tail*tail*Math.sin(beat-3*tail)+(form===2?.23*u*u:0);
    return {x:-.96+1.97*u+width*.34*Math.cos(a),y:wave+width*(.77*Math.sin(a)-.28*Math.cos(a))};
  }
  c.save();c.translate(body.screen.x,body.screen.y);
  c.transform(body.across.x,body.across.y,body.normal.x,body.normal.y,0,0);
  c.rotate(body.tilt);c.scale(r,r);c.lineCap='round';
  const point=(p:Point)=>c.lineTo(p.x,p.y);
  if(form===0||form===2){
    // A pair of pleated fins. The back fin is foreshortened and moves a
    // fraction of a beat behind the broad one that turns towards the light.
    for(const side of [-1,1]){
      const span=form===0?1.12:.56;
      const flap=.88-.30*Math.cos(beat+.5+side*.22)-.37*recoil;
      const ray=(u:number,v:number)=>{
        const base=skin(.18+.76*u,side*1.2);
        const fan=Math.pow(Math.sin(Math.PI*u),.85)*(.84+.25*u);
        return {x:base.x-v*fan*(.28+1.18*(1-u)) +.12*v*v*Math.sin(6*u+beat),
          y:base.y+side*v*fan*span*flap*(side===1?.58:1)+.08*v*Math.sin(10*u-beat)};
      };
      const shade=c.createLinearGradient(0,side*.12,-.35,side*span);
      shade.addColorStop(0,pigment(tint,.03));shade.addColorStop(.54,pigment(tint,side===1?.18:.32));
      shade.addColorStop(.85,pigment(pearl,.22));shade.addColorStop(1,pigment(tint,.47));
      const fin=new Path2D();
      for(let j=0;j<=55;j++){const p=ray(j/55,1);if(j)fin.lineTo(p.x,p.y);else fin.moveTo(p.x,p.y);}
      for(let j=55;j>=0;j--){const p=ray(j/55,0);fin.lineTo(p.x,p.y);}
      fin.closePath();body.hull.push(fin);c.fillStyle=shade;c.fill(fin);
      // Narrow facets catch the same travelling light as the flexible ribs.
      for(let f=0;f<6;f++){
        const u=.12+f*.134,apex=ray(u,.97),heel=ray(u+.11,.32),root=ray(u-.08,.14);
        c.beginPath();c.moveTo(root.x,root.y);point(apex);point(heel);c.closePath();
        c.fillStyle=pigment(f%2?pearl:tint,.055+.05*Math.cos(beat-u*5));c.fill();
        c.strokeStyle=pigment(pearl,.20);c.lineWidth=.52/r;c.stroke();
      }
      for(let k=1;k<47;k++){
        const u=k/47;
        c.beginPath();const base=ray(u,0);c.moveTo(base.x,base.y);
        for(let j=1;j<=9;j++)point(ray(u,j/9));
        const glint=(1+Math.cos(13*u-beat*1.3))/2;
        c.strokeStyle=pigment(k%4===0?pearl:tint,.22+.51*glint);c.lineWidth=(.52+.45*glint)/r;c.stroke();
      }
      for(const v of [.64,.94,1]){
        c.beginPath();const base=ray(0,v);c.moveTo(base.x,base.y);
        for(let j=1;j<=55;j++)point(ray(j/55,v));
        c.strokeStyle=pigment(v===1?pearl:tint,v===1?.65:.27);c.lineWidth=.77/r;c.stroke();
      }
    }
  }
  // Long filaments spring from adjacent points on the same lip.
  for(let i=0;i<4;i++){
    const start=skin(.09+i*.017,1.3+i*.80),length=.6+noise(i+body.id)*1.06;
    c.beginPath();c.moveTo(start.x,start.y);
    for(let j=1;j<=38;j++){
      const u=j/38;
      c.lineTo(start.x-length*u,start.y+u*(.24+i*.029)+u*.31*Math.sin(5.2*u-beat+i*.19)+u*u*.29*Math.sin(7*u+time*.27));
    }
    c.lineWidth=(i%3===0?1.1:.64)/r;
    c.strokeStyle=pigment(i%3===0?pearl:tint,.28+.14*Math.sin(i));c.stroke();
  }
  const surface=c.createLinearGradient(0,-.52,.20,.52);
  surface.addColorStop(0,pigment(tint,.53));surface.addColorStop(.31,pigment(tint,.20));
  surface.addColorStop(.59,pigment(tint,.06));surface.addColorStop(.82,pigment(pearl,.18));surface.addColorStop(1,pigment(tint,.54));
  const mantlePath=new Path2D();
  mantlePath.moveTo(-.96,skin(0,0).y);
  for(let j=1;j<=48;j++){const p=skin(j/48,-1.22);mantlePath.lineTo(p.x,p.y);}
  for(let j=48;j>=0;j--){const p=skin(j/48,1.92);mantlePath.lineTo(p.x,p.y);}
  mantlePath.closePath();body.hull.push(mantlePath);c.fillStyle=surface;c.fill(mantlePath);
  // A slender spine breaks into reflective plates. At a distance it resolves
  // into one straight flash, like an antenna turning through starlight.
  for(let i=0;i<9;i++){
    const u=.18+.075*i,p=skin(u,.18),q=skin(u+.050,.18);
    const height=.014+.012*Math.sin(Math.PI*u);
    c.beginPath();c.moveTo(p.x,p.y-height);c.lineTo(q.x,q.y-height);
    c.lineTo(q.x-.019,q.y+height);c.lineTo(p.x-.013,p.y+height);c.closePath();
    c.fillStyle=pigment(pearl,.29+.49*Math.cos(beat-u*5)**2);c.fill();
  }
  for(let k=0;k<42;k++){
    const u=(k+.5)/42;
    c.beginPath();
    for(let j=0;j<=16;j++){
      const a=-1.22+j/16*Math.PI;
      const p=skin(u,a);
      if(j===0)c.moveTo(p.x,p.y);else point(p);
    }
    c.lineWidth=(k%4===0?1.22:.64)/r;
    const flash=Math.min(1,(1+Math.cos(u*9-beat*1.6))/2+body.signal*.55);
    c.strokeStyle=pigment(k%4===0?pearl:tint,.19+.47*flash);c.stroke();
  }
  // Longitudinal combs light up in sequence as a pulse passes.
  for(let k=0;k<7;k++){
    const a=-1.22+k*Math.PI/6;
    c.beginPath();
    for(let j=0;j<=44;j++){const p=skin(j/44,a);if(j===0)c.moveTo(p.x,p.y);else point(p);}
    c.strokeStyle=pigment(k===0||k===6?pearl:tint,k===0||k===6?.72:.25);
    c.lineWidth=(k===0||k===6?1.1:.65)/r;c.stroke();
    if(k!==1&&k!==5)continue;
    for(let j=1;j<40;j++){
      const u=j/40,crest=Math.pow((1+Math.cos(10*u-beat*1.6))/2,4);
      const p=skin(u,a);
      c.fillStyle=pigment(pearl,.25+crest*.7);
      c.beginPath();c.ellipse(p.x,p.y,(.54+crest*.85)/r,.58/r,-.35,0,turn);c.fill();
    }
  }
  if(body.contact&&age<1.5){
    for(const shape of body.hull){
      c.save();c.clip(shape);
      c.strokeStyle=pigment(pearl,.88*(1-age/1.5));c.lineWidth=.038;
      c.beginPath();c.arc(body.contact.x,body.contact.y,.06+1.62*age,0,turn);c.stroke();c.restore();
    }
  }
  c.restore();
}

function traveler(c:CanvasRenderingContext2D,p:Point,v:Point,size:number,lit:boolean,light:boolean){
  const angle=Math.atan2(v.y,v.x),dx=Math.cos(angle)*size,dy=Math.sin(angle)*size;
  c.beginPath();c.moveTo(p.x+dx,p.y+dy);
  c.quadraticCurveTo(p.x-dy*.50,p.y+dx*.50,p.x-dx*1.45,p.y-dy*1.45);
  c.quadraticCurveTo(p.x-dx*.18+dy*.27,p.y-dy*.18-dx*.27,p.x+dx,p.y+dy);
  c.fillStyle=light?'#746c77':lit?'#f5c49b':'#c3bce8';c.fill();
  if(lit&&size>2){
    c.beginPath();c.moveTo(p.x-dx*1.7,p.y-dy*1.7);
    c.lineTo(p.x-dx*3.15,p.y-dy*3.15);
    c.strokeStyle=light?'#8f755d80':'#e8ad8c77';c.lineWidth=.66;c.stroke();
  }
}

// Schools run in local coordinates so their motion survives scrolling and resize.
// Attraction is confined to a home range. Neighbor alignment and separation are
// simultaneous (all velocities update before positions), with bounded time steps.
export class Shoals {
  private colonies=new Map<number,Colony>();
  private last:number|null=null;
  private mist?:HTMLCanvasElement;
  private visible:Visitor[]=[];
  private masses:{center:Vector;mass:number}[]=[];
  private wakes:Wake[]=[];
  private viewport={w:0,h:0};
  private quietUntil=3;
  private nextLook=0;
  private previousCenters=new Map<number,Vector>();
  private passingPairs=new Set<string>();
  private hitContext:CanvasRenderingContext2D|null=null;
  poke(point:Point,time:number){
    const c=this.hitContext;
    if(!c)return false;
    c.save();c.resetTransform();
    try{
      for(let i=this.visible.length-1;i>=0;i--){
        const b=this.visible[i],dx=(point.x-b.screen.x)/b.size,dy=(point.y-b.screen.y)/b.size;
        if(Math.abs(dx)>2||Math.abs(dy)>2)continue;
        const det=b.across.x*b.normal.y-b.across.y*b.normal.x;
        if(Math.abs(det)<.01)continue;
        const px=(b.normal.y*dx-b.normal.x*dy)/det,py=(b.across.x*dy-b.across.y*dx)/det;
        const angle=b.tilt,co=Math.cos(angle),si=Math.sin(angle);
        const x=px*co+py*si,y=py*co-px*si;
        if(!b.hull.some(shape=>c.isPointInPath(shape,x,y)))continue;
        const state=this.colonies.get(b.id)!;
        state.contact={x,y,at:time};state.signal=1;
        state.velocity.x=Math.max(-.8,Math.min(.8,state.velocity.x-Math.tanh(dx)*.59/(1+state.mass)));
        state.velocity.y=Math.max(-.8,Math.min(.8,state.velocity.y-Math.tanh(dy)*.59/(1+state.mass)));
        state.velocity.z=Math.min(.72,state.velocity.z+.45/(1+state.mass));
        const length=Math.hypot(dx,dy);
        const direction=length>.08?{x:-dx/length,y:-dy/length}:{x:Math.cos(angle),y:Math.sin(angle)};
        this.passWake(b,direction,time);
        this.quietUntil=Math.max(this.quietUntil,time+5);
        return true;
      }
      return false;
    }finally{c.restore();}
  }
  private passWake(hit:Visitor,direction:Point,time:number,cause:'poke'|Encounter='poke'){
    let source=hit,heading=direction,arrival=time;
    let strength={poke:1,pass:.82,arrival:.58}[cause];
    const visited=new Set<number>();
    for(let hop=0;hop<3;hop++){
      const state=this.colonies.get(source.id)!;
      const bankSign=Math.sign(Math.cos(source.tilt)*heading.y-Math.sin(source.tilt)*heading.x)||source.polarity;
      const bank=hop===0&&cause==='poke'?.18:.43;
      state.maneuver={at:arrival,direction:heading,strength,bank:bankSign*strength*bank};
      visited.add(source.id);
      if(hop===2)break;
      let best:Visitor|undefined,bestScore=Infinity;
      for(const other of this.visible){
        if(visited.has(other.id))continue;
        if(other.screen.x<0||other.screen.x>this.viewport.w||other.screen.y<0||other.screen.y>this.viewport.h)continue;
        // A later, weaker relay must not erase a sail's current response.
        const pending=this.colonies.get(other.id)?.maneuver;
        if(pending&&arrival-pending.at<2.65)continue;
        const dx=other.screen.x-source.screen.x,dy=other.screen.y-source.screen.y;
        const span=Math.hypot(dx,dy)||1;
        const gap=Math.max(0,span-.8*(source.size+other.size));
        const radius=Math.max(120,2.35*(source.size+other.size));
        if(gap>=radius||Math.abs(other.center.z-source.center.z)>3.7)continue;
        const alignment=(dx*heading.x+dy*heading.y)/span;
        const score=(.15+gap/radius)*(1-.38*alignment)+.09*Math.abs(other.center.z-source.center.z);
        if(score<bestScore){best=other;bestScore=score;}
      }
      if(!best)break;
      const dx=best.screen.x-source.screen.x,dy=best.screen.y-source.screen.y;
      const distance=Math.hypot(dx,dy)||1;
      const side=heading.x*dy-heading.y*dx>=0?1:-1;
      const x=dx/distance-side*.65*dy/distance,y=dy/distance+side*.65*dx/distance;
      const norm=Math.hypot(x,y)||1;
      heading={x:x/norm,y:y/norm};
      arrival+=.20+Math.min(.66,Math.max(0,distance-source.size-best.size)/240);
      strength*=.70;
      source=best;
    }
  }

  private canYield(b:Visitor,time:number){
    return b.screen.x>0&&b.screen.x<this.viewport.w&&b.screen.y>0&&b.screen.y<this.viewport.h
      &&(!b.maneuver||time-b.maneuver.at>7);
  }

  private yieldTo(sail:Visitor,dx:number,dy:number,time:number,cause:Encounter){
    // Peel across the approaching traffic, with a small outward component.
    const side=sail.polarity,span=Math.hypot(dx,dy)*Math.hypot(.65,1)||1;
    this.passWake(sail,{x:(.65*dx-side*dy)/span,y:(.65*dy+side*dx)/span},time,cause);
    this.quietUntil=time+6+4*this.random(sail.id,Math.floor(time));
  }

  private watchPasses(reach:Reach,time:number){
    if(time<this.nextLook)return;
    this.nextLook=time+.35;
    const previous=this.previousCenters;
    this.previousCenters=new Map(this.visible.map(b=>[b.id,b.center]));
    if(time<this.quietUntil)return;
    // Compare both samples through the current camera so scrolling can't create
    // an apparent collision between ships that are actually drifting apart.
    const ships=this.visible.filter(b=>previous.has(b.id));
    const projected=ships.map(b=>reach.project(previous.get(b.id)!));
    const {w,h}=this.viewport,scaleX=1-.93*Math.max(0,1-w/(h*.88));
    const stillClose=new Set<string>();
    let encounter:{pair:string;sail:Visitor;dx:number;dy:number;score:number}|undefined;
    for(let i=0;i<ships.length;i++)for(let j=0;j<i;j++){
      const a=ships[i],b=ships[j];
      if(Math.abs(a.screen.z-b.screen.z)>3.4)continue;
      const dx=a.screen.x-b.screen.x,dy=a.screen.y-b.screen.y;
      const distance=Math.hypot(dx,dy),span=a.size+b.size;
      const pair=Math.min(a.id,b.id)+','+Math.max(a.id,b.id);
      if(this.passingPairs.has(pair)&&distance<2.5*span){stillClose.add(pair);continue;}
      if(!this.canYield(a,time)||!this.canYield(b,time))continue;
      const before=Math.hypot((projected[i].x-projected[j].x)*scaleX,projected[i].y-projected[j].y);
      const closing=(before-distance)/span;
      if(distance>2.15*span||closing<.004)continue;
      const score=distance/span-5*closing;
      if(!encounter||score<encounter.score){
        const sail=a.mass>b.mass?a:b,sign=sail===a?1:-1;
        encounter={pair,sail,dx:sign*dx,dy:sign*dy,score};
      }
    }
    this.passingPairs=stillClose;
    if(encounter){
      this.passingPairs.add(encounter.pair);
      this.yieldTo(encounter.sail,encounter.dx,encounter.dy,time,'pass');
    }
  }

  private traffic(c:CanvasRenderingContext2D,p:Point,v:Point,size:number,lit:boolean,light:boolean,time:number,phase:number){
    if(!this.wakes.length){traveler(c,p,v,size,lit,light);return;}
    const offset=wakeAt(this.wakes,p.x,p.y,time,phase);
    if(!offset.alarm){traveler(c,p,v,size,lit,light);return;}
    const dt=.04;
    const next=wakeAt(this.wakes,p.x+v.x*dt,p.y+v.y*dt,time+dt,phase);
    traveler(c,{x:p.x+offset.x,y:p.y+offset.y},
      {x:v.x+(next.x-offset.x)/dt,y:v.y+(next.y-offset.y)/dt},size*(1+.23*offset.alarm),lit||offset.alarm>.13,light);
  }
  private invitations=new Map<Swimmer,number>();
  private excursion:{path:Vector[];at:number;duration:number}|null=null;

  invite(path:Vector[],reach:Reach,time:number,duration:number,w:number,h:number){
    this.invitations.clear();
    const points=path.map(reach.project);
    const candidates:{swimmer:Swimmer;index:number;distance:number}[]=[];
    const radius=Math.min(280,Math.max(150,Math.min(w,h)*.37));
    for(const colony of this.visible)for(const swimmer of colony.school){
      const x=colony.screen.x+swimmer.x*colony.size,y=colony.screen.y+swimmer.y*colony.size;
      if(x<0||x>w||y<0||y>h)continue;
      let distance=radius,index=-1;
      for(let i=0;i<points.length*.73;i+=2){
        const d=Math.hypot(x-points[i].x,y-points[i].y);
        if(d<distance){distance=d;index=i;}
      }
      if(index>=0)candidates.push({swimmer,index,distance});
    }
    candidates.sort((a,b)=>a.distance-b.distance);
    for(const c of candidates.slice(0,4))this.invitations.set(c.swimmer,c.index);
    this.excursion=this.invitations.size?{path,at:time,duration}:null;
  }

  constructor(private seed:number){}
  private random(id:number,n:number){return noise(this.seed*.001+id*53.37+n*11.17);}
  private colony(id:number){
    const old=this.colonies.get(id);
    if(old)return old;
    const rand=(n:number)=>this.random(id,n);
    const band=(id%3+3)%3, column=Math.floor(id/3);
    const radius=[.66,.44,.27][band]*(.83+.32*rand(4));
    const home={x:column*5+[1.29,-1.25,.18][band]+.43*(rand(1)-.5),
      y:[-.94,1.61,-1.72][band]+.72*(rand(2)-.5)+.64*Math.sin(column*1.9),z:[4.65,4.05,6.65][band]+.55*rand(3)+(column===0?0:1.3*rand(39))};
    const school=Array.from({length:18+Math.floor(rand(5)*10)},(_,i)=>{
      const phase=turn*rand(i+12),d=.62+rand(i+78)*1.43;
      return {x:Math.cos(phase)*d,y:Math.sin(phase)*d*.67,vx:-.2*Math.sin(phase),vy:.18*Math.cos(phase),ax:0,ay:0,phase,alarm:0};
    });
    const mass=.26+4.2*radius*radius,pace=.74+.36*rand(9),tilt=-.70+.83*rand(7);
    const strokeOrigin=rand(31)*turn;
    const colony={id,home,radius,tilt,phase:rand(8)*turn,pace,strokeOrigin,swim:swimStroke(0,mass,pace,strokeOrigin,tilt),
      tint:(band+Math.floor(rand(10)*2))%3,school,signal:0,
      mass,polarity:rand(32)<.5?-1:1,
      offset:{x:0,y:0,z:0},velocity:{x:0,y:0,z:0}};
    this.colonies.set(id,colony);
    return colony;
  }
  // Softening keeps a close pass finite. Home ranges provide a weak restoring
  // force; pairs still exchange equal and opposite gravitational impulses.
  private advanceMasses(bodies:Colony[],dt:number,time:number){
    const centers=bodies.map(b=>this.center(b,time));
    for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){
      const a=bodies[i],b=bodies[j],p=centers[i],q=centers[j];
      const x=q.x-p.x,y=q.y-p.y,z=q.z-p.z;
      const d2=x*x+y*y+z*z+.68;
      if(d2>49)continue;
      const impulse=.38*dt/(d2*Math.sqrt(d2));
      a.velocity.x+=x*impulse*b.mass;a.velocity.y+=y*impulse*b.mass;a.velocity.z+=z*impulse*b.mass;
      b.velocity.x-=x*impulse*a.mass;b.velocity.y-=y*impulse*a.mass;b.velocity.z-=z*impulse*a.mass;
    }
    for(const b of bodies)for(const axis of ['x','y','z'] as const){
      b.velocity[axis]=(b.velocity[axis]-.95*b.offset[axis]*dt)*Math.exp(-dt*1.3);
      b.offset[axis]+=b.velocity[axis]*dt;
    }
  }
  private center(b:Colony,time:number):Vector{
    const move=b.maneuver;
    const stroke=move?b.radius*.56*move.strength*maneuverEnvelope(time-move.at):0;
    return {x:b.home.x+b.offset.x+b.swim.x+stroke*(move?.direction.x??0),
      y:b.home.y+b.offset.y+b.swim.y+stroke*(move?.direction.y??0),
      z:b.home.z+b.offset.z+b.swim.z};
  }
  bend(section:ReturnType<Reach['section']>){
    let y=0,z=0;
    for(const b of this.masses){
      const dx=b.center.x-section.s,dy=b.center.y-section.y,dz=b.center.z-section.z;
      const d2=dx*dx+dy*dy+dz*dz+.64;
      const strength=.78*b.mass/(d2*Math.sqrt(d2));
      y+=dy*strength;z+=dz*strength;
    }
    return {...section,y:section.y+.45*Math.tanh(y/.45),z:section.z+.56*Math.tanh(z/.56)};
  }
  // Cache a turbulent veil once. It is sampled in world space like the shoals.
  private atmosphere(){
    if(this.mist)return this.mist;
    const tile=document.createElement('canvas');tile.width=512;tile.height=272;
    const ctx=tile.getContext('2d')!,img=ctx.createImageData(tile.width,tile.height);
    const lattice=Array.from({length:2048},(_,i)=>this.random(i,211));
    function fog(x:number,y:number){
      const a=Math.floor(x),b=Math.floor(y),i=(a+37*b)&2047;
      const u=fraction(x),v=fraction(y),sx=u*u*(3-2*u),sy=v*v*(3-2*v);
      return mix(mix(lattice[i],lattice[(i+1)&2047],sx),mix(lattice[(i+37)&2047],lattice[(i+38)&2047],sx),sy);
    }
    for(let y=0;y<tile.height;y++)for(let x=0;x<tile.width;x++){
      const u=x/tile.width,v=y/tile.height,i=4*(x+y*tile.width);
      const warp=fog(3*u,4*v),n=.58*fog(8*u,5*v+warp*3)+.28*fog(19*u,12*v)+.14*fog(53*u,33*v);
      const d=(v-.5-.17*Math.sin(6*u+warp*3)-(warp-.5)*.34);
      const veil=Math.exp(-d*d*24)*Math.sin(Math.PI*u)**2*Math.sin(Math.PI*v)**2;
      const density=veil*(.18+.82*n)*(.42+.58*Math.cos(n*15+d*14)**2);
      const warm=fog(3*u+9,2*v+3);
      img.data[i]=95+n*62+warm*74;img.data[i+1]=60+n*57+warm*28;
      img.data[i+2]=151+n*60-warm*56;img.data[i+3]=219*density;
    }
    ctx.putImageData(img,0,0);this.mist=tile;return tile;
  }
  water(c:CanvasRenderingContext2D,reach:Reach,w:number,light:boolean){
    const tile=this.atmosphere();
    c.save();c.globalAlpha*=light?.14:.64;
    for(let i=Math.floor(reach.x0/5)-2;i<=Math.ceil(reach.x0/5)+2;i++){
      const p=reach.project({x:i*5+1,y:-.8+1.6*Math.sin(i*2),z:7});
      const width=reach.focal*9/p.z,height=width*.79;
      if(p.x+width/2<0||p.x-width/2>w)continue;
      c.save();c.translate(p.x,p.y);c.rotate(-.4+.25*Math.sin(i));c.drawImage(tile,-width/2,-height/2,width,height);c.restore();
    }
    c.restore();
  }
  // Loose chains of plankton at intermediate depths. Their orientation follows
  // the curved wake, and their light runs from the leader through the chain.
  private drifters(c:CanvasRenderingContext2D,reach:Reach,w:number,h:number,time:number,light:boolean){
    for(let cell=Math.floor(reach.lo);cell<=Math.ceil(reach.hi);cell++){
      for(let group=0;group<3;group++){
        const id=3*cell+group,r=(n:number)=>this.random(id,330+n);
        const z=4.9+4.2*r(1),phase=time*(.17+.10*r(2))+turn*r(3);
        const center=reach.project({x:cell+.8*r(4)+.43*Math.cos(phase),y:(r(5)-.5)*6.6+.51*Math.sin(phase),z});
        if(center.x< -100||center.x>w+100||center.y< -50||center.y>h+50)continue;
        const spacing=Math.max(3,reach.focal*.057/z);
        const angle=-.32+.95*Math.cos(phase+.3);
        const cos=Math.cos(angle),sin=Math.sin(angle);
        for(let n=0;n<6+Math.floor(8*r(6));n++){
          const x=-n*spacing,y=spacing*(.6*Math.sin(n*.52-phase)+.065*n*n);
          const px=center.x+cos*x-sin*y,py=center.y+sin*x+cos*y;
          const wake=this.wakes.length?wakeAt(this.wakes,px,py,time,phase+n*.35):null;
          const glint=(1+Math.cos(phase*3-n*.66))/2;
          c.beginPath();c.ellipse(px+(wake?.x??0),py+(wake?.y??0),.9+glint*1.8,.58+.38*glint,angle-.16*n,0,turn);
          c.fillStyle=pigment(light?'100,111,94':n%4===0?'251,199,154':'205,197,239',.21+glint*.62);c.fill();
        }
      }
    }
  }
  draw(c:CanvasRenderingContext2D,reach:Reach,w:number,h:number,time:number,hand:Point|null,pulses:readonly Disturbance[],light:boolean,drawSilk:()=>void){
    const dt=this.last===null?0:Math.min(.075,Math.max(0,time-this.last));this.last=time;
    const visible:Visitor[]=[];
    const lo=Math.floor(reach.lo/5),hi=Math.ceil(reach.hi/5);
    this.colonies.forEach((_,key)=>{if(Math.floor(key/3)<lo-1||Math.floor(key/3)>hi+1)this.colonies.delete(key);});
    const bodies:Colony[]=[];
    for(let col=lo;col<=hi;col++)for(let band=0;band<3;band++)bodies.push(this.colony(col*3+band));
    for(const b of bodies)b.swim=swimStroke(time,b.mass,b.pace,b.strokeOrigin,b.tilt);
    this.advanceMasses(bodies,dt,time);
    this.masses=bodies.map(b=>({center:this.center(b,time),mass:b.mass}));
    for(let k=0;k<bodies.length;k++){
      const b=bodies[k],center=this.masses[k].center,theta=b.phase*.22;
      const origin=reach.project(center),screen={...origin};
      const narrow=Math.max(0,1-w/(h*.88));
      screen.x=w*.5+(screen.x-w*.5)*(1-.93*narrow);
      screen.y+=h*.18*narrow;
      const size=reach.focal*b.radius/screen.z*(1-.46*narrow);
      if(screen.x+size*3<0||screen.x-size*3>w||screen.y+size*3<0||screen.y-size*3>h)continue;
      // Project two local axes of the sail. Banking around it reveals a
      // different face instead of rotating a picture in the screen plane.
      const axis=reach.project({x:center.x+.10,y:center.y,z:center.z+.045*Math.sin(theta)});
      const tip=reach.project({x:center.x,y:center.y+.092,z:center.z+.042});
      const unit=reach.focal*.10/origin.z;
      const across={x:(axis.x-origin.x)/unit,y:(axis.y-origin.y)/unit};
      const normal={x:(tip.x-origin.x)/unit,y:(tip.y-origin.y)/unit};
      const tangent=b.swim.tangent;
      const ahead=reach.project({x:center.x+.1*tangent.x,y:center.y+.1*tangent.y,z:center.z+.1*tangent.z});
      const dx=(ahead.x-origin.x)*(1-.93*narrow),dy=ahead.y-origin.y;
      // Aim in mantle coordinates. The same angle is used for drawing and picking.
      const course=Math.atan2(across.x*dy-across.y*dx,normal.y*dx-normal.x*dy);
      const bearing=b.bearing??course;
      const error=Math.atan2(Math.sin(course-bearing),Math.cos(course-bearing));
      b.bearing=bearing+Math.max(-1.35*dt,Math.min(1.35*dt,error));
      const turn=b.maneuver?b.maneuver.bank*maneuverEnvelope(time-b.maneuver.at):0;
      visible.push({...b,tilt:b.bearing+turn+.045*Math.sin(b.swim.beat),center,screen,size,across,normal,hull:[]});
    }
    visible.sort((a,b)=>b.screen.z-a.screen.z);
    this.visible=visible;this.hitContext=c;this.viewport={w,h};
    if(dt>0)this.watchPasses(reach,time);
    this.wakes=[];
    for(const b of visible){
      const m=b.maneuver;
      if(m&&time>=m.at&&time-m.at<3.7)this.wakes.push({...m,center:b.screen,size:b.size});
    }
    if(this.excursion&&time-this.excursion.at>=this.excursion.duration){
      this.invitations.clear();this.excursion=null;
    }
    const trail=this.excursion?.path.map(reach.project);

    c.save();c.globalAlpha*=light?.32:1;
    this.drifters(c,reach,w,h,time,light);
    // A small escort crosses between nearby colonies. The receiving comb
    // lights on arrival and its school opens briefly around the visitors.
    const arrivals=new Map<number,number>();
    for(const source of visible){
      const dest=visible.find(b=>b.id===source.id+1);
      if(!dest)continue;
      const cycle=11+4*this.random(source.id,44);
      const progress=fraction(time/cycle+this.random(source.id,51));
      const arrival=(progress-.60)*cycle;
      if(arrival>=0&&arrival<2)arrivals.set(dest.id,Math.exp(-arrival*1.8));
      if(dt>0&&arrival>=0&&arrival<dt&&time>=this.quietUntil&&this.canYield(dest,time)){
        const dx=dest.screen.x-source.screen.x,dy=dest.screen.y-source.screen.y;
        if(Math.hypot(dx,dy)>dest.size)this.yieldTo(dest,dx,dy,time,'arrival');
      }
      // The escort sends a short optical pulse ahead of its arrival. Only
      // the active length of the link is visible against the dust.
      if(progress>.45&&progress<.60){
        const u=(progress-.45)/.15;
        const start=source.screen,end=dest.screen,dx=end.x-start.x,dy=end.y-start.y;
        const gap=Math.hypot(dx,dy)||1;
        const height=Math.min(gap*.24,source.size*.94)*source.polarity;
        const fieldPoint=(f:number)=>{
          const shift=height*Math.sin(Math.PI*f)*(1+.25*Math.sin(turn*f));
          return {x:start.x+f*dx-dy/gap*shift,y:start.y+f*dy+dx/gap*shift};
        };
        const {x,y}=fieldPoint(u),tail=Math.max(0,u-.23),{x:tx,y:ty}=fieldPoint(tail);
        const trail=c.createLinearGradient(tx,ty,x,y);
        trail.addColorStop(0,'rgba(204,184,252,0)');trail.addColorStop(1,light?'#9d7899':'#d7bef4b5');
        c.strokeStyle=trail;c.lineWidth=.83;c.beginPath();c.moveTo(tx,ty);
        for(let k=1;k<=9;k++){const p=fieldPoint(mix(tail,u,k/9));c.lineTo(p.x,p.y);}
        c.stroke();
        c.fillStyle=light?'#967b69':'#ffdfa8';c.fillRect(x-1,y-1,2,2);
      }
      if(progress>=.60)continue;
      const span=Math.hypot(dest.screen.x-source.screen.x,dest.screen.y-source.screen.y);
      const arc=Math.min(span*.32,source.size*1.9),phase=this.random(source.id,123)*Math.PI;
      for(let i=0;i<6;i++){
        const f=Math.max(0,(progress/.60-i*.019)/(1-i*.019));
        const bend=arc*(1+i*.035);
        const p=flightPoint(source.screen,dest.screen,f,bend,phase);
        const next=flightPoint(source.screen,dest.screen,Math.min(1,f+.003),bend,phase);
        const dt=.003*cycle*.60*(1-i*.019);
        this.traffic(c,p,{x:(next.x-p.x)/dt,y:(next.y-p.y)/dt},2.8-i*.21,true,light,time,i);
      }
    }
    const silkDepth=reach.thread(reach.section(reach.x0),0).z;
    let painted=false;
    for(const b of visible){
      if(!painted&&b.screen.z<silkDepth){drawSilk();painted=true;}
      // Foragers ride the nearby bank, then peel away and return to their
      // colony. Each group has its own departure clock and looping approach.
      const bank=reach.thread(reach.section(b.center.x-.62),b.center.y>0?.78:-.78);
      const dx=bank.x-b.screen.x,dy=bank.y-b.screen.y,gap=Math.hypot(dx,dy)||1;
      const arch=Math.min(b.size*1.25,gap*.34);
      for(let i=0;i<14;i++){
        const speed=.35+.065*this.random(b.id,i+71);
        const theta=time*speed+this.random(b.id,i+188)*turn;
        const along=.5-.49*Math.cos(theta);
        const tide=theta+.42*Math.sin(2*theta+.16*i);
        const cross=Math.sin(tide)*(arch+i*.68);
        const turnRate=Math.cos(tide)*(1+.84*Math.cos(2*theta+.16*i));
        const p={x:b.screen.x+along*dx-cross*dy/gap,y:b.screen.y+along*dy+cross*dx/gap};
        const vx=.49*Math.sin(theta)*dx-turnRate*(arch+i*.68)*dy/gap;
        const vy=.49*Math.sin(theta)*dy+turnRate*(arch+i*.68)*dx/gap;
        this.traffic(c,p,{x:vx*speed,y:vy*speed},Math.max(1.8,Math.min(4.5,b.size*.035)),Math.sin(theta)<0,light,time,i);
      }
      const state=this.colonies.get(b.id)!;
      let coupling=0,stimulus=arrivals.get(b.id)??0;
      for(const other of visible){
        if(other.id===b.id)continue;
        const d=Math.hypot(b.center.x-other.center.x,b.center.y-other.center.y,b.center.z-other.center.z);
        const contact=Math.exp(-d*d*.35);
        coupling+=contact*Math.sin(other.phase-b.phase);
        stimulus=Math.max(stimulus,contact*other.signal*.82);
      }
      for(const pulse of pulses){
        const radius=Math.hypot(b.screen.x-pulse.p.x*w,b.screen.y-pulse.p.y*h)/reach.focal;
        const front=(time-pulse.at)*.57-radius;
        if(front>=0)stimulus=Math.max(stimulus,Math.exp(-front*4-radius*1.4));
      }
      state.phase+=dt*(b.pace+coupling*.7+stimulus*1.7);
      state.signal=Math.max(stimulus,b.signal*Math.exp(-dt*1.5));
      b.phase=state.phase;b.signal=state.signal;
      const localHand=hand?{x:(hand.x*w-b.screen.x)/b.size,y:(hand.y*h-b.screen.y)/b.size}:null;
      this.school(c,b,time,dt,localHand,state.signal,light,trail);
      // Keep the opening title legible as distant drifters cross its space.
      c.save();
      if(reach.x0<1.5&&b.screen.x<w*.5&&b.screen.y<h*.5){
        const edge=Math.max(b.screen.x/(w*.5),b.screen.y/(h*.5));
        c.globalAlpha*=.25+.75*Math.pow(Math.max(0,edge),4);
      }
      mantle(c,b,time,light);c.restore();
      // Two short docking marks light up when a transmission reaches the sail.
      if(b.signal>.22&&b.size>18){
        c.save();c.translate(b.screen.x,b.screen.y);c.transform(b.across.x,b.across.y,b.normal.x,b.normal.y,0,0);
        c.rotate(b.tilt);c.globalAlpha*=b.signal;
        c.strokeStyle=light?'#76553f':'#f2d5af';c.lineWidth=.9;
        c.beginPath();
        for(const side of [-1,1]){
          c.moveTo(b.size*.89,side*b.size*.18);c.lineTo(b.size,side*b.size*.18);
          c.lineTo(b.size,side*b.size*.11);
        }
        c.stroke();c.restore();
      }
    }
    if(!painted)drawSilk();
    c.restore();
  }
  private school(c:CanvasRenderingContext2D,b:Visitor,time:number,dt:number,hand:Point|null,signal:number,light:boolean,trail?:Point[]){
    for(const f of b.school){
      const angle=time*.34+b.id+f.phase*.46;
      const target={x:1.70*Math.cos(angle)+.45*Math.cos(time*.22+f.phase),y:1.21*Math.sin(angle)+.42*Math.sin(f.phase*2+time*.31)};
      let ax=(target.x-f.x)*1.28,ay=(target.y-f.y)*1.28;
      let vx=0,vy=0,count=0;
      for(const n of b.school){
        if(n===f)continue;
        const dx=f.x-n.x,dy=f.y-n.y,d2=dx*dx+dy*dy;
        if(d2>.40)continue;
        vx+=n.vx;vy+=n.vy;count++;
        if(d2<.063){ax+=dx*.043/(d2+.003);ay+=dy*.043/(d2+.003);}
      }
      if(count){ax+=.46*(vx/count-f.vx);ay+=.46*(vy/count-f.vy);}
      if(hand){
        const dx=f.x-hand.x,dy=f.y-hand.y,d2=dx*dx+dy*dy;
        if(d2<1.5){ax+=dx*1.65/(d2+.08);ay+=dy*1.65/(d2+.08);}
      }
      const radius2=f.x*f.x+f.y*f.y+.36;
      const gravity=.61*b.mass/(radius2*Math.sqrt(radius2));
      const field=b.polarity*(.23+signal*1.8)/(1+.4*radius2);
      ax+=-gravity*f.x-field*f.vy;
      ay+=-gravity*f.y+field*f.vx;
      const entry=this.invitations.get(f);
      if(entry!==undefined&&this.excursion&&trail){
        const age=(time-this.excursion.at)/this.excursion.duration;
        const u=Math.min(1,Math.max(0,(age-.038*Math.cos(f.phase))/(.88+.09*Math.sin(f.phase))));
        // Ease out of the flock and release the steering force before the
        // guide fades. Ordinary flocking then brings the same swimmer home.
        const weight=Math.min(1,u/.18,(1-u)/.32);
        const cursor=Math.min(trail.length-1,entry+u*(trail.length-1)*(.43+.12*Math.cos(f.phase)));
        const i=Math.min(trail.length-2,Math.floor(cursor)),frac=cursor-i;
        const a=trail[i],next=trail[i+1],dx=next.x-a.x,dy=next.y-a.y;
        const sway=Math.sin(time*4.2+f.phase)*Math.min(13,b.size*.17)/(Math.hypot(dx,dy)||1);
        const x=(a.x+dx*frac-dy*sway-b.screen.x)/b.size;
        const y=(a.y+dy*frac+dx*sway-b.screen.y)/b.size;
        ax=mix(ax,8*(x-f.x)-2.4*f.vx,weight);
        ay=mix(ay,8*(y-f.y)-2.4*f.vy,weight);
      }
      f.alarm=0;
      if(this.wakes.length){
        const wake=wakeAt(this.wakes,b.screen.x+f.x*b.size,b.screen.y+f.y*b.size,time,f.phase);
        ax+=2.35*wake.x/b.size;ay+=2.35*wake.y/b.size;f.alarm=wake.alarm;
      }
      f.ax=ax+signal*f.x*.88;
      f.ay=ay+signal*f.y*.88;
    }
    const damping=Math.exp(-dt*1.15);
    for(const f of b.school){
      f.vx=(f.vx+dt*f.ax)*damping;f.vy=(f.vy+dt*f.ay)*damping;
      f.x+=f.vx*dt;f.y+=f.vy*dt;
      const p={x:b.screen.x+f.x*b.size,y:b.screen.y+f.y*b.size};
      traveler(c,p,{x:f.vx,y:f.vy},Math.min(5.2,Math.max(2.1,b.size*.050))*(.71+.35*Math.sin(f.phase)**2)*(1+.3*f.alarm),f.alarm>.12||this.invitations.has(f)||signal>.22||f.phase>4.5,light);
    }
  }
}
