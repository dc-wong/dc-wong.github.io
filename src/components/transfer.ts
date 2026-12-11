import {apertureClip,apertureDistance,bound,smooth,type Body} from './itinerary';
import {crossing,routePoint,track,type Point,type Reach,type Vector} from './reach';
import {terminals,type Town} from './cities';
import {axes,longitude} from './spin';
import type {World} from './terrain';
import type {Aperture} from './orbital-arch';

type Sample=Vector & {width:number;dx:number;dy:number;power:number;visible:boolean};
const lane=(s:number,right:number,down:number)=>{
  const p=routePoint(s,right,down);
  return [s,p.x,p.y,p.z];
};
// Station-local coordinates keep the bank anchored to the opening as the
// camera swings past. Negative axial distances are on the lunar side.
const gateLane=(s:number,right:number,down:number,along:number)=>{
  const p=routePoint(crossing,right,down,along);
  return [s,p.x,p.y,p.z];
};
// Distances are positions along the traffic corridor, independent of the
// viewer's progress. Both terminals have a short climb into the main line.
const course=[
  [0,2.67,.93,4.69],[.025,2.93,-.17,4.37],[.051,3.73,-.87,3.26],
  [.079,3.58,-1.24,.48],[.109,.05,-1.67,.31],[.143,-2.17,-1.32,5.56],
  lane(.196,4.25,2.45),lane(.262,7.84,3.9),lane(.355,9.15,6.45),
  lane(.435,7.45,6.45),lane(.518,4.4,4.47),lane(.595,1.49,2.92),
  lane(.656,.93,1.24),gateLane(.695,.53,1.65,-5.7),gateLane(.718,-.06,1.4,-3.25),
  gateLane(.735,-.51,1.06,-1.15),gateLane(crossing,-.55,.93,0),gateLane(.753,-.54,.8,1.4),
  gateLane(.775,.43,.91,6.75),gateLane(.805,1.16,1.05,18),
  lane(.838,1.48,2.45),lane(.89,2.49,1.92),
  lane(.933,3.82,.76),lane(.962,3.03,.39),[.985,-87.7,-13.46,105.91],
  [1,-89.39,-12.66,105.49]
];
const steps=292;
const gateSample=Math.round(steps*crossing);
export const transferPath=Array.from({length:steps+1},(_,i)=>{
  const t=i<=gateSample?crossing*i/gateSample:crossing+(1-crossing)*(i-gateSample)/(steps-gateSample);
  const [x,y,z]=track(t,course);
  const width=(.112+.05*Math.cos(25*t)+.042*Math.sin(t*32))*smooth(t*21)*smooth((1-t)*34);
  return {x,y,z,width};
});

const tau=2*Math.PI;
const wrap=(a:number)=>(a%tau+tau)%tau;
function portPhases(kind:World){
  const bearing=({x,y,z}:Town)=>longitude(axes[kind],{x,y,z:z??Math.sqrt(1-x*x-y*y)});
  const origin=bearing(terminals[kind][0]);
  return terminals[kind].map(site=>({site,phase:wrap(bearing(site)-origin)}));
}
const phases={earth:portPhases('earth'),mars:portPhases('mars')};

// Two ports share the line during a handoff. Each branch follows a real
// surface point until its last ferry clears the approach. Both are tangent
// to the same trunk where they join, even when crossing the date line.
export function handoff(kind:World,angle:number){
  const ports=phases[kind],phase=wrap(-angle);
  let i=0;
  while(i+1<ports.length&&ports[i+1].phase<=phase)i++;
  const a=ports[i],b=ports[(i+1)%ports.length];
  const t=(phase-a.phase)/((b.phase||tau)-a.phase);
  return {outgoing:a.site,incoming:b.site,share:smooth(t)};
}

function approach(reach:Reach,body:Body){
  const kind=body.kind;
  if(kind==='moon')return;
  const home=kind==='earth',index=home?0:steps;
  const base=reach.project(transferPath[index]);
  if(base.z<.05||base.z>47)return;
  const {outgoing,incoming,share}=handoff(kind,body.longitude);
  function anchor(site:Town,power:number){
    const point=body.surface(site.x,site.y,site.z);
    return {x:point.x-base.x,y:point.y-base.y,power:power*smooth(point.z*9)};
  }
  return {home,span:home?19:10,a:anchor(outgoing,1-share),b:anchor(incoming,share)};
}

function samples(){
  return transferPath.map(()=>({x:0,y:0,z:0,dx:0,dy:0,power:0,width:0,visible:false}));
}

// A ferry and its wake are smaller than a dozen pixels for most of the
// crossing. Keep both directions in two small stamps shared by all readers.
const ferryImages:HTMLCanvasElement[]=[];
function ferryImage(direction:number){
  const canvas=document.createElement('canvas');
  canvas.width=120;canvas.height=12;
  const c=canvas.getContext('2d')!;
  c.setTransform(20,0,0,20,100,6);
  const wake=c.createLinearGradient(-5,0,0,0);
  wake.addColorStop(0,'#a7d5ff00');wake.addColorStop(1,direction>0?'#ffd397bb':'#a8dcffbb');
  c.fillStyle=wake;c.fillRect(-5,-.073,5,.146);
  c.fillStyle='#fff8d7';c.beginPath();c.moveTo(-.4,-.23);c.lineTo(.83,0);
  c.lineTo(-.4,.23);c.lineTo(-.24,0);c.fill();
  c.fillStyle=direction>0?'#ffb868':'#97dbff';c.fillRect(-.65,-.09,.43,.18);
  return canvas;
}

function ferry(c:CanvasRenderingContext2D,route:Sample[],t:number,lane:number,direction:number){
  const i=Math.floor(t*steps),a=route[i],b=route[i+1];
  if(!a.visible||!b.visible||a.power<.01)return;
  const k=t*steps-i;
  const startX=a.x+a.width*lane*a.dx,startY=a.y+a.width*lane*a.dy;
  const dx=b.x+b.width*lane*b.dx-startX,dy=b.y+b.width*lane*b.dy-startY;
  const x=startX+dx*k,y=startY+dy*k;
  const size=Math.min(14,1.2+34/(a.z+1));
  const scale=direction*size/(Math.sqrt(dx*dx+dy*dy)||1);
  const image=ferryImages[direction>0?0:1]??=ferryImage(direction);
  c.save();
  c.globalAlpha=bound(a.power*smooth(Math.min(t,1-t)*55));
  c.transform(dx*scale,dy*scale,-dy*scale,dx*scale,x,y);
  c.drawImage(image,-5,-.3,6,.6);
  c.restore();
}

// The weave is intrinsic to the lane, independent of the lens. Precompute
// each offset once, grouping strands with the same paint into a single path.
type Ink={width:number;color:string;alpha:number;offsets:Float32Array[]};
type Stroke={path:Path2D;ink:Ink;opacity:number};
const weaves=new Map<number,Ink[]>();
function strandOffsets(position:number){
  const offsets=new Float32Array(steps+1);
  for(let i=0;i<=steps;i++){
    const phase=i/steps*33+position*.71;
    offsets[i]=position+.135*Math.sin(phase)+.037*Math.cos(phase*2+position);
  }
  return offsets;
}
const leftEdge=strandOffsets(-1),rightEdge=strandOffsets(1);
function weave(count:number){
  const saved=weaves.get(count);
  if(saved)return saved;
  const groups:Ink[]=[];
  for(let i=0;i<count;i++){
    const v=i*2/(count-1)-1,rim=i===0||i===count-1;
    const color=v<-.32?'#a1d5ec':rim?'#ffe5ab':'#ecbb74';
    const alpha=rim?.54:(i%3===0?.34:.145)*(count===7?1.45:1);
    let group=groups.find(g=>g.alpha===alpha&&g.color===color);
    if(!group){
      group={width:rim?1.02:.64,color,alpha,offsets:[]};
      groups.push(group);
    }
    group.offsets.push(i===0?leftEdge:i===count-1?rightEdge:strandOffsets(v));
  }
  weaves.set(count,groups);
  return groups;
}

// Give the incoming silk a silhouette against the illuminated station. Walk
// the two outside strands in opposite directions to close the fabric between
// them, using the same quadratic interpolation as the embroidered lines.
function addFabric(path:Path2D,route:Sample[],start:number,end:number){
  for(const edge of [leftEdge,rightEdge]){
    const reverse=edge===rightEdge;
    let prevX=0,prevY=0;
    for(let step=0;step<=end-start;step++){
      const i=reverse?end-step:start+step;
      const p=route[i],offset=p.width*edge[i];
      const x=p.x+p.dx*offset,y=p.y+p.dy*offset;
      if(step===0){
        if(reverse)path.lineTo(x,y);
        else path.moveTo(x,y);
      }else path.quadraticCurveTo(prevX,prevY,(x+prevX)/2,(y+prevY)/2);
      prevX=x;prevY=y;
    }
    path.lineTo(prevX,prevY);
  }
  path.closePath();
}

// Pairs of guide lights mark the shoulders. Count the gaps between them to
// feel the change of speed as the camera clears the fold.
function guideLights(c:CanvasRenderingContext2D,p:Sample,time:number,index:number){
  if(!p.visible||p.width<1.35)return;
  const size=Math.min(7,p.width*.19);
  const lamp=.5+.5*Math.cos(time*2.6-index*.63);
  c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(-p.dx,p.dy));
  c.globalCompositeOperation='source-over';
  for(const side of [-1,1]){
    const y=side*(p.width*1.31+1);
    c.globalAlpha=bound(p.power*smooth((p.width-1.35)/3));
    c.fillStyle='#131829';
    c.strokeStyle=side>0?'#ead5a3':'#a7dedc';
    c.lineWidth=.78;
    c.beginPath();c.moveTo(-size,y);c.lineTo(size*1.4,y);
    c.lineTo(-size,y+side*size*.72);c.closePath();c.fill();c.stroke();
    c.globalAlpha*=.25+.75*lamp;
    c.fillStyle=side>0?'#ffdb92':'#bcffff';
    c.fillRect(-size-.6,y-.85,1.7,1.7);
  }
  c.restore();
}

export class Transfer{
  private strokes:Stroke[]=[];
  private farStrokes:Stroke[]=[];
  private fabric?:Path2D;
  private backlight?:CanvasGradient;
  private gate?:Aperture;
  private view?:{reach:Reach;longitude?:number};
  private route=samples();
  private branch=samples();
  private forkStart=0;
  private forkEnd=0;
  private ripples:{at:number;time:number}[]=[];

  closest(p:Point){
    let distance=Infinity,at=0;
    const outside=this.gate&&apertureDistance(p,this.gate)>1;
    const scan=(route:Sample[],first:number,last:number)=>{
      for(let i=first+1;i<=last;i++){
        const a=route[i-1],b=route[i];
        if(!a.visible||!b.visible||a.power+b.power<.1)continue;
        if(i>gateSample&&outside)continue;
        const dx=b.x-a.x,dy=b.y-a.y;
        const t=bound(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1));
        const gap=Math.hypot(a.x+t*dx-p.x,a.y+t*dy-p.y)-a.width;
        if(gap<distance){distance=gap;at=(i+t-1)/steps;}
      }
    };
    scan(this.route,0,steps);
    scan(this.branch,this.forkStart,this.forkEnd);
    return {distance,at};
  }

  pulse(p:Point,time:number){
    const {at,distance}=this.closest(p);
    if(!Number.isFinite(distance))return;
    this.ripples.push({at,time});
    if(this.ripples.length>6)this.ripples.shift();
  }

  prepare(reach:Reach,w:number,h:number,bodies:Body[],gate?:Aperture){
    this.gate=gate;
    const world=bodies.find(body=>body.kind!=='moon');
    const last=this.view,prev=last?.reach;
    // The silk is stationary in world space. While the view holds, keep
    // streaming traffic over the same projected curves and hit-test samples.
    if(!prev||prev.u!==reach.u||prev.centerX!==reach.centerX||prev.centerY!==reach.centerY||
      Math.abs(prev.yaw-reach.yaw)+Math.abs(prev.pitch-reach.pitch)>.000035||prev.compact!==reach.compact||
      last.longitude!==world?.longitude||this.ripples.length){
      this.project(reach,w,h,bodies,gate,world);
      this.view=this.ripples.length?undefined:{reach,longitude:world?.longitude};
    }
  }

  draw(c:CanvasRenderingContext2D,time:number,side:'near'|'far'){
    const far=side==='far',strokes=far?this.farStrokes:this.strokes;
    if(!strokes.length)return;
    c.save();
    if(far&&this.gate)apertureClip(c,this.gate);
    if(!far&&this.fabric&&this.gate){
      if(!this.backlight){
        // A translucent weave is easiest to see against the brass and its
        // halo. Let starlight pass freely through it in the open channel.
        const {x,y,rx,r}=this.gate;
        const radius=Math.sqrt(rx*r);
        const light=c.createRadialGradient(x,y,0,x,y,radius*1.75);
        light.addColorStop(0,'#10233500');
        light.addColorStop(.45,'#10233500');
        light.addColorStop(.50,'#10233555');
        light.addColorStop(.58,'#102335d9');
        light.addColorStop(.67,'#102335cd');
        light.addColorStop(.83,'#10233532');
        light.addColorStop(1,'#10233500');
        this.backlight=light;
      }
      c.globalCompositeOperation='source-over';
      c.globalAlpha=this.gate.fade;
      c.fillStyle=this.backlight;
      c.fill(this.fabric);
    }
    c.globalCompositeOperation='lighter';
    for(const {ink,path,opacity} of strokes){
      c.strokeStyle=ink.color;c.lineWidth=ink.width;c.globalAlpha=opacity;
      c.stroke(path);
    }
    const first=far?gateSample:0,last=!far&&this.gate?gateSample:steps;
    this.traffic(c,this.route,time,first,last);
    const start=Math.max(first,this.forkStart),end=Math.min(last,this.forkEnd);
    if(end>start)this.traffic(c,this.branch,time,start,end);
    c.restore();
  }

  private project(reach:Reach,w:number,h:number,bodies:Body[],gate?:Aperture,world?:Body){
    const {time,u}=reach;
    this.strokes.length=this.farStrokes.length=0;
    this.fabric=undefined;
    this.backlight=undefined;
    const fork=world&&approach(reach,world);
    const route=this.route;
    this.forkStart=this.forkEnd=0;
    if(fork&&fork.b.power>.001){
      this.forkStart=fork.home?0:steps-fork.span;
      this.forkEnd=fork.home?fork.span:steps;
    }
    const distance=32+15*smooth((u-.15)/.16);
    while(this.ripples.length&&time-this.ripples[0].time>3.5)this.ripples.shift();
    for(let i=0;i<=steps;i++){
      const wp=transferPath[i],p=route[i],t=i/steps;
      const q=reach.project(wp);
      p.visible=false;
      const split=fork&&(fork.home?i:steps-i)<=fork.span;
      if(split)this.branch[i].visible=false;
      if(q.z<=.1||q.z>distance||u<crossing&&i>gateSample&&!gate)continue;
      const power=smooth((distance-q.z)/24)*smooth(q.z*2);
      const width=wp.width*q.scale;
      if(split){
        const k=(fork.home?i:steps-i)/fork.span;
        const pull=1-smooth(k);
        for(let j=0;j<2;j++){
          const site=j?fork.b:fork.a,lane=j?this.branch[i]:p;
          if(site.power<=.001&&k<1)continue;
          const x=q.x+site.x*pull,y=q.y+site.y*pull;
          lane.x=x;lane.y=y;lane.z=q.z;
          lane.width=width;
          lane.power=power*(k===1&&!j?1:site.power);
          lane.visible=x>=-w*.32&&x<=w*1.32&&y>=-h*.3&&y<=h*1.3;
        }
        continue;
      }
      if(q.x< -w*.24||q.x>1.24*w||q.y< -h*.24||q.y>1.24*h)continue;
      if(bodies.some(b=>{
        // Continue beyond the lunar limb before clipping to the silhouette.
        const r=b.kind==='moon'?b.r-85:b.r;
        if(r<=0||(q.x-b.x)**2+(q.y-b.y)**2>=r*r)return false;
        if(b.kind==='moon')return true;
        return b.z<q.z&&!(b.kind==='earth'&&t<.08||b.kind==='mars'&&t>.938);
      }))continue;
      p.x=q.x;p.y=q.y;p.z=q.z;p.power=power;p.width=width;p.visible=true;
    }
    // Split at occultations and the near plane. Tangents are measured on the
    // projected lane so neither the sails nor their wakes flip on a bank.
    const inks=weave(reach.compact?7:w<720?9:15);
    this.trace(route,inks,time,0,steps);
    if(this.forkEnd>this.forkStart)this.trace(this.branch,inks,time,this.forkStart,this.forkEnd);
  }

  private trace(route:Sample[],inks:Ink[],time:number,first:number,limit:number){
    let from=first;
    while(from<limit){
      if(!route[from].visible){from++;continue;}
      let end=from;
      while(end<limit&&route[end+1].visible)end++;
      if(end>from){
        for(let j=from;j<=end;j++){
          const a=route[Math.max(from,j-1)],b=route[Math.min(end,j+1)],p=route[j];
          const length=Math.hypot(b.x-a.x,b.y-a.y)||1;
          p.dx=(a.y-b.y)/length;p.dy=(b.x-a.x)/length;
          let wave=0;
          for(const ripple of this.ripples){
            const age=time-ripple.time,drift=Math.abs(j/steps-ripple.at)-age*.058;
            wave+=Math.exp(-drift*drift*4800)*(1-age/3.5);
          }
          p.width*=1+wave*.43;
          p.power+=wave;
        }
        // Both passes use the same tangent, width and strand endpoints at the
        // crossing. Only the far pass is seen through the station's opening.
        if(this.gate&&from<gateSample){
          addFabric(this.fabric??=new Path2D(),route,from,Math.min(gateSample,end));
        }
        if(this.gate&&end>gateSample){
          if(from<gateSample)this.ink(route,inks,from,gateSample,this.strokes);
          this.ink(route,inks,Math.max(from,gateSample),end,this.farStrokes);
        }else this.ink(route,inks,from,end,this.strokes);
      }
      from=end+1;
    }
  }

  private ink(route:Sample[],inks:Ink[],from:number,end:number,strokes:Stroke[]){
    // Each short stretch has a single exposure. Distance controls the
    // brightness and resolving power of the lanes as they converge.
    for(let j=from;j<end;){
      const split=j<19?19:j<steps-10?steps-10:steps;
      const span=j<19||j>=steps-10?3:9;
      let last=Math.min(j+span,split,end);
      const mid=route[(j+last)>>1];
      if(mid.power<.008){j=last;continue;}
      const power=mid.power*Math.min(1,.4+mid.width*.19);
      // Adjacent stretches often have the same exposure, especially
      // near the lens. One continuous path also avoids seams there.
      while(last<split&&last<end){
        const next=Math.min(last+span,split,end),p=route[(last+next)>>1];
        const nextPower=p.power*Math.min(1,.4+p.width*.19);
        if(Math.abs(nextPower-power)>.028)break;
        last=next;
      }
      for(const ink of inks){
        const path=new Path2D();
        for(const offsets of ink.offsets){
          let prevX=0,prevY=0;
          for(let k=Math.max(from,j-1);k<=last;k++){
            const p=route[k],off=p.width*offsets[k];
            const x=p.x+off*p.dx,y=p.y+off*p.dy;
            if(k===j)path.moveTo(j===from?x:(x+prevX)/2,j===from?y:(y+prevY)/2);
            if(k>j)path.quadraticCurveTo(prevX,prevY,(prevX+x)/2,(prevY+y)/2);
            if(k===end&&last===end)path.lineTo(x,y);
            prevX=x;prevY=y;
          }
        }
        strokes.push({path,ink,opacity:bound(power*ink.alpha)});
      }
      j=last;
    }
  }

  private traffic(c:CanvasRenderingContext2D,route:Sample[],time:number,first:number,limit:number){
    for(let i=10;i<limit;i+=14)if(i>=first)guideLights(c,route[i],time,i);
    for(let i=0;i<54;i++){
      const direction=i%3===1?-1:1;
      const t=(1+(time*(.009+(i%5)*.0021)*direction+i*.618034)%1)%1;
      if(t*steps>=first&&t*steps<limit)ferry(c,route,t,direction*(.31+.154*(i%5)),direction);
    }
  }
}
