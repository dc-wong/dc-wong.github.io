import type {Point,Vector} from './reach';
import type {World} from './terrain';

export const identity=[1,0,0,0,1,0,0,0,1];
export function product(a:number[],b:number[]){
  const result=[];
  for(let i=0;i<9;i+=3)for(let j=0;j<3;j++){
    result.push(a[i]*b[j]+a[i+1]*b[j+3]+a[i+2]*b[j+6]);
  }
  return result;
}

// South poles, expressed in the same tilted frames as the two surveys.
// Positive longitude moves east. The flight camera can roll independently.
function pole(latitude:number,roll:number){
  const a=latitude*Math.PI/180,b=roll*Math.PI/180;
  return {x:-Math.sin(b)*Math.cos(a),y:Math.cos(b)*Math.cos(a),z:-Math.sin(a)};
}
export const axes={earth:pole(-18,0),mars:pole(-59,-11)};

export function longitude(axis:Vector,site:Vector){
  const {x,y,z}=axis;
  const length=Math.hypot(x,y);
  const east=(site.x*y-site.y*x)/length;
  const forward=site.z*length-(site.x*x+site.y*y)*z/length;
  return Math.atan2(east,forward);
}

export class Spin {
  pose=identity;
  angle=0;
  private held=false;
  private speed=0;
  private last={x:0,y:0};
  private tangent={x:1,y:0};
  private at=0;
  private axis:Vector;
  constructor(world:World){this.axis=axes[world];}

  grab(p:Point,clock:number,disc:Point&{r:number;basis:number[]},radius:number,touch:boolean){
    this.last=p;this.at=clock;
    const {x,y,z}=this.axis,m=disc.basis;
    const ax=m[0]*x+m[1]*y+m[2]*z,ay=m[3]*x+m[4]*y+m[5]*z,az=m[6]*x+m[7]*y+m[8]*z;
    const nx=(p.x-disc.x)/disc.r,ny=(p.y-disc.y)/disc.r,nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny));
    // Project the parallel under the finger, so dragging on a banked world
    // still follows its east-west arc. Vertical touch gestures belong to scroll.
    const tx=ay*nz-az*ny,ty=az*nx-ax*nz;
    const scale=1/Math.max(52,radius);
    const length=Math.hypot(tx,ty);
    this.tangent=touch||length<.09?{x:(tx<-.12?-1:1)*scale,y:0}:{x:tx*scale/length,y:ty*scale/length};
    this.held=true;this.speed=0;
  }
  drag(p:Point,clock:number){
    const delta=(p.x-this.last.x)*this.tangent.x+(p.y-this.last.y)*this.tangent.y;
    if(!delta)return;
    this.turn(delta);
    const dt=Math.max(.004,clock-this.at);
    const rate=Math.max(-3.8,Math.min(3.8,delta/dt));
    this.speed+=(rate-this.speed)*(1-Math.exp(-dt*32));
    this.last=p;this.at=clock;
  }
  release(clock:number,immediate:boolean){
    this.held=false;
    this.speed*=immediate?0:Math.exp(-Math.max(0,clock-this.at-.025)*24);
  }
  step(dt:number){
    if(this.held||Math.abs(this.speed)<.005)return false;
    const decay=Math.exp(-dt*5.1);
    this.turn(this.speed*(1-decay)/5.1);
    this.speed*=decay;
    return true;
  }
  turn(delta:number){
    // Rebuild from a single longitude. Repeated turns cannot add tilt or roll.
    this.angle=(this.angle+delta)%(2*Math.PI);
    const {x,y,z}=this.axis;
    const c=Math.cos(this.angle),s=Math.sin(this.angle),t=1-c;
    this.pose=[
      c+x*x*t,x*y*t-z*s,x*z*t+y*s,
      y*x*t+z*s,c+y*y*t,y*z*t-x*s,
      z*x*t-y*s,z*y*t+x*s,c+z*z*t
    ];
  }
}
