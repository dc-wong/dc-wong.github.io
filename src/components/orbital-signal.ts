import {apertureClip,apertureDistance,type Body} from './itinerary';
import type {Point,Vector} from './reach';
import {ports} from './cities';

type Context=CanvasRenderingContext2D;
type Station=Vector&{at:number;size?:number};
type Signal={
  kind:Body['kind'];start:number;origin:Vector;span:number;
  lights:Station[];relays:Station[];
};
const turn=2*Math.PI;
const bound=(v:number)=>Math.min(1,Math.max(0,v));

// Store taps and receiving stations as unit normals in the body's frame.
// A turn during the signal then carries all of them with the ground.
function local(m:number[],x:number,y:number,z:number){
  return {x:m[0]*x+m[3]*y+m[6]*z,y:m[1]*x+m[4]*y+m[7]*z,z:m[2]*x+m[5]*y+m[8]*z};
}
function view(m:number[],{x,y,z}:Vector){
  return {x:m[0]*x+m[1]*y+m[2]*z,y:m[3]*x+m[4]*y+m[5]*z,z:m[6]*x+m[7]*y+m[8]*z};
}

function front(span:number,age:number){
  const p=bound((age+.012)/1.56);
  return span*p*(2-p);
}

function glow(c:Context,x:number,y:number,size:number){
  const g=c.createRadialGradient(x,y,0,x,y,size);
  g.addColorStop(0,'#fffce6');g.addColorStop(.14,'#ffdb92cf');
  g.addColorStop(.38,'#ffd78544');g.addColorStop(1,'#ffb75500');
  c.fillStyle=g;c.fillRect(x-size,y-size,2*size,2*size);
}

function ignition(c:Context,x:number,r:number,age:number){
  const flash=bound(1-age/.55);
  if(!flash)return;
  const size=Math.min(36,8+r*.12)*(1.4-.55*flash);
  c.save();c.translate(x,0);c.globalAlpha*=flash;
  // A warm penumbra keeps the spark legible against sunlit cloud tops.
  c.globalCompositeOperation='source-over';
  const haze=c.createRadialGradient(0,0,0,0,0,size);
  haze.addColorStop(0,'#fff7cd');haze.addColorStop(.16,'#f99e45de');
  haze.addColorStop(.38,'#51213583');haze.addColorStop(1,'#170f2300');
  c.fillStyle=haze;c.fillRect(-size,-size,2*size,2*size);
  c.globalCompositeOperation='lighter';
  glow(c,0,0,size*.69);
  c.scale(.09,1.7);glow(c,0,0,size);
  c.restore();
}

// In the radial frame of the tap, a small circle on the sphere projects to
// an ellipse. Stop both ends exactly where its depth crosses the horizon.
function wave(c:Context,s:{span:number;offset:number;depth:number},r:number,age:number,alpha:number){
  if(age<0||age>=1.55)return;
  const a=front(s.span,age),sin=Math.sin(a),cos=Math.cos(a);
  const limit=s.offset>0?Math.acos(bound(s.depth*cos/(s.offset*sin))):0;
  const extent=r*sin;
  c.beginPath();
  c.ellipse(r*s.offset*cos,0,extent*s.depth,extent,0,limit,turn-limit);
  c.globalAlpha=alpha*(1-age/1.55)**1.5;
  c.strokeStyle='#ffeac325';c.lineWidth=Math.min(10,2+extent*.062);c.stroke();
  c.strokeStyle='#ffefd942';c.lineWidth=2.6;c.stroke();
  c.strokeStyle='#fffff2';c.lineWidth=.92;c.stroke();
}

function relay(c:Context,site:Station,r:number,age:number,side:number){
  if(age<0||age>1.58)return;
  const azimuth=Math.atan2(site.y,site.x),tilt=Math.asin(Math.min(1,Math.hypot(site.x,site.y)));
  const head=age/1.58,tail=bound((age-.54)/1.04);
  const bend=side>0?.44:-.31,lift=side>0?.21:.14;
  c.save();
  if(age<.32){
    c.save();c.globalAlpha*=1-age/.32;
    glow(c,r*site.x,r*site.y,Math.min(16,3+r*.037));
    c.restore();
  }
  c.globalAlpha*=bound(age/.09)*bound((1.58-age)/.37);
  let x=0,y=0,x0=0,y0=0;
  c.beginPath();
  for(let i=0;i<=22;i++){
    const t=tail+(head-tail)*i/22;
    const bearing=azimuth+bend*t*t;
    const radius=r*(1+lift*t)*Math.sin(tilt+(Math.PI/2-tilt)*t);
    x=radius*Math.cos(bearing);y=radius*Math.sin(bearing);
    if(i===0){x0=x;y0=y;c.moveTo(x,y);}
    else c.lineTo(x,y);
  }
  const gold=c.createLinearGradient(x0,y0,x,y);
  gold.addColorStop(0,'#f4ae5100');gold.addColorStop(.6,'#ffca74a8');gold.addColorStop(1,'#fff6cd');
  c.strokeStyle=gold;c.lineWidth=.95;c.stroke();
  c.save();c.globalAlpha*=.16;c.lineWidth=3.6;c.stroke();c.restore();
  glow(c,x,y,Math.min(9,3+r*.018));
  c.restore();
}

export class OrbitalSignal {
  private signals:Signal[]=[];

  hit(p:Point,bodies:readonly Body[],time:number):boolean{
    for(let i=bodies.length-1;i>=0;i--){
      const body=bodies[i],dx=p.x-body.x,dy=p.y-body.y;
      const offset=Math.hypot(dx,dy)/body.r;
      if(offset>1||body.aperture&&apertureDistance(p,body.aperture)>1)continue;
      const angle=Math.atan2(dy,dx),depth=Math.sqrt(1-offset*offset);
      const origin=local(body.rotation,dx/body.r,dy/body.r,depth);
      const cos=Math.cos(angle),sin=Math.sin(angle);
      const span=1.24/(1+body.r/1700);
      const lights:Station[]=[],relays:Station[]=[];
      // A receiver's location and ignition time come from the very same
      // advancing front. Store body coordinates so scrolling carries them.
      const station=(at:number,bearing:number)=>{
        const a=front(span,at),along=Math.sin(a)*Math.cos(bearing);
        const z=depth*Math.cos(a)-offset*along;
        if(z<=0)return null;
        const x=offset*Math.cos(a)+depth*along,y=Math.sin(a)*Math.sin(bearing);
        return {...local(body.rotation,x*cos-y*sin,x*sin+y*cos,z),at};
      };
      // Distance along the globe determines when the wave reaches each port.
      for(const town of ports[body.kind]){
        const {x,y}=town;
        const z=town.z??Math.sqrt(Math.max(0,1-x*x-y*y));
        const separation=Math.acos(Math.min(1,origin.x*x+origin.y*y+origin.z*z));
        if(separation>span)continue;
        const at=1.56*(1-Math.sqrt(1-separation/span));
        lights.push({x,y,z,at,size:town.size});
      }
      const phase=angle+time*1.83;
      for(let j=0;j<22;j++){
        const at=.06+j*.029+.038*Math.sin(j*14+phase);
        const bearing=j*2.4+.58*Math.sin(phase+j*3.72);
        const site=station(at,bearing);
        if(site)lights.push(site);
      }
      for(const side of [-1,1]){
        const at=side<0?.235:.485;
        const bearing=side*(1.67+.19*Math.sin(phase+side)+.35*offset);
        const site=station(at,bearing);
        if(site)relays.push(site);
      }
      if(this.signals.length===4)this.signals.shift();
      this.signals.push({kind:body.kind,start:time,origin,span,lights,relays});
      return true;
    }
    return false;
  }

  draw(c:Context,bodies:readonly Body[],time:number):void{
    while(this.signals.length&&time-this.signals[0].start>2.08)this.signals.shift();
    for(let i=0;i<this.signals.length;i++){
      const s=this.signals[i],body=bodies.find(b=>b.kind===s.kind);
      if(!body)continue;
      const origin=view(body.rotation,s.origin);
      if(origin.z<=0)continue;
      const angle=Math.atan2(origin.y,origin.x);
      const circle={offset:Math.hypot(origin.x,origin.y),depth:origin.z,span:s.span};
      const age=time-s.start,r=body.r;
      const strength=c.globalAlpha*.72**(this.signals.length-1-i);
      c.save();
      if(body.aperture){
        apertureClip(c,body.aperture);
        const moon=bodies.find(b=>b.kind==='moon');
        if(moon){
          c.beginPath();c.rect(0,0,c.canvas.width,c.canvas.height);
          c.moveTo(moon.x+moon.r,moon.y);c.arc(moon.x,moon.y,moon.r,0,turn);c.clip('evenodd');
        }
      }
      c.translate(body.x,body.y);
      c.globalCompositeOperation='lighter';
      c.save();c.beginPath();c.arc(0,0,r,0,turn);c.clip();
      c.globalAlpha=strength;
      c.save();c.rotate(angle);
      ignition(c,r*circle.offset,r,age);
      wave(c,circle,r,age,strength*.72);
      wave(c,circle,r,age-.135,strength*.32);
      wave(c,circle,r,age-.285,strength*.15);
      c.restore();
      for(const point of s.lights){
        const t=age-point.at;
        const life=point.size?.51:.36;
        if(t<0||t>life)continue;
        c.globalAlpha=strength*(1-t/life)**2;
        const lamp=point.size?Math.min(50,5+point.size*r*.066):Math.min(5,1.2+r*.012);
        const p=view(body.rotation,point);
        if(p.z>0)glow(c,r*p.x,r*p.y,lamp);
      }
      c.restore();
      c.globalAlpha=strength;
      s.relays.forEach((site,index)=>{
        const p=view(body.rotation,site);
        if(p.z>0)relay(c,{...p,at:site.at},r,age-site.at,index?1:-1);
      });
      c.restore();
    }
  }
}
