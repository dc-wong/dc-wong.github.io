import type {ScoutTarget} from './mobile-pilot';
import {BronzeHunter,drawSpaceports,type HunterContact} from './spaceports';
import {Shoals} from './shoals';
import {GalacticSky, drawRing} from './galaxy';
import {drawBranches} from './silk-branches';
import {swimCourse} from './flight';
import {distantLight,makeReach,selvage,type Point,type Vector,type Reach} from './reach';
export type {Point} from './reach';
export type Stop={name:string;point:Point;href:string};
export type Frame={w:number;h:number;distance:number;stops:Stop[]};
const fullMesh={lanes:68,steps:218},smallMesh={lanes:38,steps:112};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const fract=(x:number)=>x-Math.floor(x);
const noise=(i:number)=>fract(Math.sin(i*78.2+2.5)*32781.34);
const silk=Array.from({length:fullMesh.lanes},(_,k)=>{
  const n=k/(fullMesh.lanes-1),edge=Math.sin(Math.PI*n);
  return 'hsla('+(26+15*n)+', '+(35+31*edge)+'%, '+(60+23*edge)+'%, '+(.045+.32*edge)+')';
});
type Pulse={at:number;p:Point;strength:number;s:number};
type Route={guide:Vector[];swimmers:Vector[][];at:number;duration:number};
function samplePath(points:Point[],count:number):Point[]{
  const lengths=[0];
  for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y));
  let j=1;
  return Array.from({length:count},(_,i)=>{
    const d=lengths[lengths.length-1]*i/(count-1);
    while(j<points.length-1&&lengths[j]<d)j++;
    const f=(d-lengths[j-1])/(lengths[j]-lengths[j-1]||1);
    return {x:mix(points[j-1].x,points[j].x,f),y:mix(points[j-1].y,points[j].y,f)};
  });
}
// Round the corners of a sampled gesture while preserving both landing points.
function trace(c:CanvasRenderingContext2D,points:Point[],w=1,h=1){
  c.beginPath();
  c.moveTo(points[0].x*w,points[0].y*h);
  for(let i=1;i<points.length-1;i++){
    const p=points[i],next=points[i+1];
    c.quadraticCurveTo(p.x*w,p.y*h,(p.x+next.x)*w/2,(p.y+next.y)*h/2);
  }
  const end=points[points.length-1];
  c.lineTo(end.x*w,end.y*h);
  c.stroke();
}
export class Current{
  time=0;
  hand:Point|null=null;
  link:Point|null=null;
  private look={x:0,y:0};
  private view:Reach|null=null;
  private frame:Frame|null=null;
  private route:Route|null=null;
  private echo:Pulse[]=[];
  private seed=Math.floor(Math.random()*1_000_000);
  private shoals=new Shoals(this.seed);
  private sky=new GalacticSky(this.seed);
  private hunter=new BronzeHunter();
  scout:ScoutTarget|null=null;
  hunterContact:HunterContact|null=null;
  private hunterTime=0;
  advanceHunter(dt:number){this.hunterTime+=dt;}
  private mesh=fullMesh;
  private xs=new Float32Array(fullMesh.lanes*fullMesh.steps);
  private ys=new Float32Array(fullMesh.lanes*fullMesh.steps);
  private depths=new Float32Array(fullMesh.steps);
  private visited=new Set<string>();
  step(dt:number){
    this.time+=dt;
    const follow=1-Math.exp(-dt*2.5);
    this.look.x=mix(this.look.x,this.hand?this.hand.x-.5:0,follow);
    this.look.y=mix(this.look.y,this.hand?this.hand.y-.5:0,follow);
    this.echo=this.echo.filter(e=>this.time-e.at<7);
    if(this.route&&this.time-this.route.at>this.route.duration+.9)this.route=null;
  }
  visit(id:string){
    if(this.visited.has(id))return;
    this.visited.add(id);
    if(this.link)this.pulse(this.link);
  }
  private closest(p:Point){
    let best=0,min=Infinity;
    const frame=this.frame!;
    const {steps,lanes}=this.mesh;
    for(let j=0;j<steps;j++){
      const i=Math.floor(lanes/2)*steps+j,d=Math.hypot(this.xs[i]-p.x*frame.w,this.ys[i]-p.y*frame.h);
      if(d<min){best=j;min=d;}
    }
    return mix(this.view!.lo,this.view!.hi,best/(steps-1));
  }
  private branchPaths:Point[][]=[];
  touchesSilk(p:Point,padding=18){
    if(!this.frame||!this.view)return false;
    const {steps,lanes}=this.mesh,x=p.x*this.frame.w,y=p.y*this.frame.h;
    const near=(ax:number,ay:number,bx:number,by:number)=>{
      if(x<Math.min(ax,bx)-padding||x>Math.max(ax,bx)+padding||y<Math.min(ay,by)-padding||y>Math.max(ay,by)+padding)return false;
      const dx=bx-ax,dy=by-ay,u=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1));
      return (x-ax-u*dx)**2+(y-ay-u*dy)**2<=padding**2;
    };
    // Test continuous longitudinal threads, including both selvages and
    // the visible branches. The projected spacing between cross-sections is uneven.
    for(let lane=0;lane<lanes;lane+=4){
      const base=lane*steps;
      for(let i=base+1;i<base+steps;i++)if(near(this.xs[i-1],this.ys[i-1],this.xs[i],this.ys[i]))return true;
    }
    for(let i=(lanes-1)*steps+1;i<lanes*steps;i++)if(near(this.xs[i-1],this.ys[i-1],this.xs[i],this.ys[i]))return true;
    for(const path of this.branchPaths)for(let i=1;i<path.length;i++){
      if(near(path[i-1].x,path[i-1].y,path[i].x,path[i].y))return true;
    }
    return false;
  }
  pulse(p:Point){
    if(!this.view||!this.frame)return;
    const s=this.closest(p);
    this.echo.push({p,s,at:this.time,strength:1});
    if(this.echo.length>4)this.echo.shift();
  }
  poke(point:Point){
    return this.frame?this.shoals.poke({x:point.x*this.frame.w,y:point.y*this.frame.h},this.time):false;
  }
  write(points:Point[]){
    const reach=this.view,f=this.frame;
    if(!reach||!f||points.length<2)return;
    const begin=this.closest(points[0]),end=this.closest(points[points.length-1]);
    const raw=samplePath(points.map(p=>({x:p.x*f.w,y:p.y*f.h})),80);
    // A gesture conducts a flight along the silk. Filter hand jitter from
    // the flight plan; its shape never gets multiplied across the whole weave.
    const guide=raw.map((p,i)=>{
      const a=raw[Math.max(0,i-1)],b=raw[Math.min(raw.length-1,i+1)];
      const z=reach.thread(reach.section(mix(begin,end,i/(raw.length-1))),0).z;
      if(i===0||i===raw.length-1)return {...p,z};
      return {x:(2*p.x+a.x+b.x)/4,y:(2*p.y+a.y+b.y)/4,z};
    });
    const length=guide.reduce((sum,p,i)=>i?sum+Math.hypot(p.x-guide[i-1].x,p.y-guide[i-1].y):0,0);
    const duration=2.65+Math.min(1.65,length/470);
    const amplitude=Math.min(29,Math.min(f.w,f.h)*.041,length*.11);
    const phase=this.time*.72+points[0].y*Math.PI+this.seed*.013;
    const place=(p:Vector)=>reach.unproject(p,p.z);
    const swimmers=Array.from({length:7},(_,i)=>swimCourse(guide,duration,i,phase,amplitude).map(place));
    this.pulse(points[0]);
    this.route={guide:guide.map(place),swimmers,at:this.time,duration};
    this.shoals.invite(this.route.guide,reach,this.time,duration,f.w,f.h);
  }
  paint(c:CanvasRenderingContext2D,frame:Frame,light:boolean,draft:Point[]){
    const {w,h}=frame;
    this.mesh=Math.min(w,h)<=600?smallMesh:fullMesh;
    const {steps,lanes}=this.mesh;
    const camera=makeReach(w,h,frame.distance,this.look,this.time);
    const reach:Reach={...camera,section:(s)=>this.shoals.bend(camera.section(s))};
    this.view=reach;this.frame=frame;
    const g=c.createLinearGradient(0,0,w*.82,h);
    g.addColorStop(0,light?'#f6f0e5':'#171722');g.addColorStop(.62,light?'#ece4d7':'#28222a');g.addColorStop(1,light?'#f6f1e5':'#151923');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.save();
    const reading=Math.min(1,Math.max(0,(frame.distance-1.4)/2.4));
    c.globalAlpha=light?1:1-.46*reading;
    this.sky.paint(c,reach,w,h);
    this.shoals.water(c,reach,w,light);
    distantLight(c,reach,w,h,light,this.time);
    this.branchPaths=[];
    drawRing(c,reach,this.time,w,h);
    const ink=light?'#947358':'#e3bb91';
    const strainAt=(s:number)=>{
      let strain=0;
      for(const echo of this.echo){
        const age=this.time-echo.at,d=(Math.abs(s-echo.s)-age*1.12)/.52;
        strain+=Math.exp(-d*d-age*.55)*Math.sin(d*2.2);
      }
      return Math.tanh(strain);
    };
    const drawSilk=()=>{
      drawBranches(c,reach,this.time,this.seed,this.branchPaths,lanes,strainAt);
      for(let j=0;j<steps;j++){
        const s=mix(reach.lo,reach.hi,j/(steps-1)),slice=reach.section(s);
        const strain=strainAt(s);
        for(let k=0;k<lanes;k++){
          const v=selvage(k/(lanes-1)*2-1,s,this.time);
          const p=reach.thread(slice,v,strain);
          const i=k*steps+j;this.xs[i]=p.x;this.ys[i]=p.y;
          if(k===Math.floor(lanes/2))this.depths[j]=p.z;
        }
      }
      // Broad, continuous bands of glazing. Highlights run with the grain.
      for(let k=0;k<lanes-1;k+=4){
        const hi=Math.min(lanes-1,k+4),a=k*steps,b=hi*steps;
        c.beginPath();c.moveTo(this.xs[a],this.ys[a]);
        for(let j=1;j<steps;j++)c.lineTo(this.xs[a+j],this.ys[a+j]);
        for(let j=steps-1;j>=0;j--)c.lineTo(this.xs[b+j],this.ys[b+j]);
        c.closePath();
        const v=k/(lanes-1);
        const sheen=Math.exp(-((v-.57)**2)/.030);
        c.fillStyle=light?'rgba(172,134,99,'+(.08+.1*sheen)+')':
          'rgba('+Math.round(105+100*sheen)+','+Math.round(111+43*sheen)+','+Math.round(104+11*sheen)+','+(.045+.22*sheen+.07*Math.sin(Math.PI*v))+')';
        c.fill();
      }
      for(let k=0;k<lanes;k++){
        const off=k*steps;c.beginPath();c.moveTo(this.xs[off],this.ys[off]);
        for(let j=1;j<steps;j++)c.lineTo(this.xs[off+j],this.ys[off+j]);
        c.strokeStyle=light?'#956c4d62':silk[Math.round(k*(silk.length-1)/(lanes-1))];c.lineWidth=k%11===0?1.15:.72;c.stroke();
      }
      // A travelling reflection cuts across the grain. Each fiber catches a
      // different length of light as the cloth turns away from the viewer.
      for(let k=1;k<lanes-1;k+=2){
        const v=k/(lanes-1),off=k*steps;
        const center=.42+.68*v+.8*Math.sin(v*3.8+this.time*.13);
        const span=.48+.36*Math.sin(Math.PI*v);
        for(let s=center+Math.ceil((reach.lo-center)/4.8)*4.8;s<reach.hi;s+=4.8){
          const scale=(steps-1)/(reach.hi-reach.lo);
          const a=Math.max(0,Math.floor((s-span-reach.lo)*scale));
          const b=Math.min(steps-1,Math.ceil((s+span-reach.lo)*scale));
          if(b<=a||this.xs[off+b]<0||this.xs[off+a]>w)continue;
          const shine=c.createLinearGradient(this.xs[off+a],this.ys[off+a],this.xs[off+b],this.ys[off+b]);
          const tint=light?'132,93,59':'255,228,189';
          shine.addColorStop(0,'rgba('+tint+',0)');
          shine.addColorStop(.52,'rgba('+tint+','+(.12+.50*Math.sin(Math.PI*v))+')');
          shine.addColorStop(1,'rgba('+tint+',0)');
          c.strokeStyle=shine;c.lineWidth=.9;c.beginPath();
          c.moveTo(this.xs[off+a],this.ys[off+a]);
          for(let j=a+1;j<=b;j++)c.lineTo(this.xs[off+j],this.ys[off+j]);
          c.stroke();
        }
      }
      // Carriers keep world coordinates as the reader moves past them.
      const first=Math.floor((reach.lo-this.time*.30)*3);
      for(let id=first;id<first+Math.ceil((reach.hi-reach.lo)*3);id++){
        const phase=noise(id+11)*Math.PI*2;
        const s=id/3+this.time*.30+.11*Math.sin(this.time*.81+phase);
        const lane=(at:number)=>(noise(id)-.5)*1.30+.21*Math.sin(2.7*at+phase)+.09*Math.sin(4.1*at-phase);
        const v=lane(s);
        const p=reach.thread(reach.section(s),v);
        if(p.x<-30||p.x>w+30||p.y<-30||p.y>h+30)continue;
        const behind=s-.04-.10*noise(id+8);
        const tail=reach.thread(reach.section(behind),lane(behind));
        c.strokeStyle=light?'#926a4594':'#f8dbb4bf';c.lineWidth=1.25;
        c.beginPath();c.moveTo(tail.x,tail.y);c.lineTo(p.x,p.y);c.stroke();
      }
      drawSpaceports(c,reach,w,h,this.time,this.seed);
    };
    this.shoals.draw(c,reach,w,h,this.time,this.hand,this.echo,light,drawSilk);
    // Touchpoints grow from the closest thread as short tangent continuations.
    for(const stop of frame.stops){
      const p=stop.point;
      if(p.y<-20||p.y>h+20)continue;
      const s=this.closest({x:p.x/w,y:p.y/h});
      const from=reach.thread(reach.section(s),.86);
      const dx=p.x-from.x,dy=p.y-from.y;
      c.beginPath();c.moveTo(from.x,from.y);
      c.bezierCurveTo(from.x+dx*.57,from.y+dy*.12,p.x-dx*.23,p.y,p.x,p.y);
      c.strokeStyle=light?'#9c765b66':'#c6ac826b';c.lineWidth=.78;c.stroke();
    }
    c.restore();
    if(this.route){
      const {guide,swimmers,at,duration}=this.route,age=this.time-at,progress=clamp(age/duration);
      const fade=clamp((duration+.9-age)/.9);
      c.save();c.globalAlpha=(.55-.36*progress)*fade;c.strokeStyle=ink;c.lineWidth=1.1;
      trace(c,guide.map(p=>reach.project(p)));
      swimmers.forEach((track,n)=>{
        const u=progress*(track.length-1),i=Math.min(track.length-2,Math.floor(u)),f=u-i;
        const a=reach.project(track[i]),b=reach.project(track[i+1]);
        const x=mix(a.x,b.x,f),y=mix(a.y,b.y,f);
        const stern=reach.project(track[Math.max(0,i-2)]);
        const angle=Math.atan2(y-stern.y,x-stern.x);
        c.globalAlpha=fade*(1-n*.075);
        c.fillStyle=light?'#895b3b':n===0?'#fff0c2':'#d5c7f5';
        c.beginPath();c.ellipse(x,y,3.8-n*.26,1.55-n*.09,angle,0,Math.PI*2);c.fill();
        const wake=reach.project(track[Math.max(0,i-5)]);
        c.globalAlpha*=.42;c.beginPath();c.moveTo(wake.x,wake.y);
        c.quadraticCurveTo(stern.x,stern.y,x,y);c.stroke();
      });
      c.restore();
    }
    this.hunterContact=this.hunter.draw(c,reach,w,h,this.hunterTime,this.scout??this.hand,this.scout?.viewport,this.scout?.course);
    if(draft.length){
      c.save();c.strokeStyle=ink;c.lineWidth=.9;c.globalAlpha=.55;
      trace(c,draft,w,h);
      const tip=draft[draft.length-1];
      c.fillStyle=light?'#784d34':'#fff0ce';c.globalAlpha=.96;
      c.fillRect(tip.x*w-1.75,tip.y*h-1.75,3.5,3.5);
      c.restore();
    }
  }
  foreground(c:CanvasRenderingContext2D,boxes:DOMRect[],w:number,h:number,light:boolean){
    const {lanes,steps}=this.mesh;
    c.clearRect(0,0,w,h);if(!boxes.length)return;
    c.save();c.beginPath();for(const r of boxes)c.rect(r.x,r.y,r.width,r.height);c.clip();
    c.strokeStyle=light?'#b0865a66':'#edc99899';c.lineWidth=.7;
    for(let k=7;k<lanes;k+=10){
      c.beginPath();let joined=false;
      for(let j=0;j<steps;j++){
        if(this.depths[j]>3.65){joined=false;continue;}
        const i=k*steps+j;
        if(joined)c.lineTo(this.xs[i],this.ys[i]);else c.moveTo(this.xs[i],this.ys[i]);joined=true;
      }
      c.stroke();
    }
    c.restore();
  }
}
