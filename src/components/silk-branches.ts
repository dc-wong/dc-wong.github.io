import {selvage, type Point, type Reach} from './reach';

const smooth = (x:number) => {
  const u = Math.min(1, Math.max(0, x));
  return u*u*(3-2*u);
};
const hash = (x:number) => { const n=Math.sin(x*12.9898)*43758.5453; return n-Math.floor(n); };

// Each reach has a quiet interval between passages. Outside that interval
// a narrow bundle can lift along both hems, or let one end go into deep space.
export function drawBranches(ctx:CanvasRenderingContext2D, reach:Reach, time:number, seed:number, hitPaths:Point[][], lanes:number, strainAt:(s:number)=>number) {
  const spacing=5.3, samples=48, fibers=7;
  for (let cell=Math.floor(reach.lo/spacing)-1; cell<=Math.ceil(reach.hi/spacing); cell++) {
    const key=cell+seed*.01;
    const clock=time/(24+hash(key)*10)+hash(key+47);
    const cycle=Math.floor(clock), phase=clock-cycle;
    const strength=smooth(phase/.18)*smooth((1-phase)/.21);
    if (strength<.015) continue;
    const variation=hash(key+cycle*13+1);
    const mode=Math.floor(variation*3); // loop, departure, arrival
    const side=hash(key+cycle*13+9)>.5?1:-1;
    const start=cell*spacing-2.45+.55*(phase-.5);
    const span=4.0+hash(key+2)*1.25;
    if (start+span<reach.lo || start>reach.hi) continue;
    const release=mode===1?smooth((phase-.28)/.46):mode===2?1-smooth((phase-.12)/.54):0;
    // Once the far tip has lifted, the last fibers can unmoor as well.
    // Incoming branches do this in reverse, settling tip-first onto the weave.
    const drift=mode===1?smooth((phase-.71)/.27):mode===2?1-smooth(phase/.25):0;
    const lines:Point[][]=Array.from({length:fibers},()=>[]);
    // These are actual lane indices in the parent mesh, including on the
    // coarser mobile weave. Each fiber leaves and lands at a different point.
    const hem=Math.max(fibers-1,Math.round((lanes-1)*.12));
    for (let j=0; j<=samples; j++) {
      const u=j/samples, slice=reach.section(start+span*u);
      const strain=strainAt(slice.s);
      const loose=release*smooth(mode===2?1-u:u);

      for (let k=0; k<fibers; k++) {
        const v=k/(fibers-1);
        const windowStart=.08+.09*v, windowEnd=.83+.09*v;
        const progress=Math.max(0,Math.min(1,(u-windowStart)/(windowEnd-windowStart)));
        const bow=Math.sin(Math.PI*progress)**2;
        const lift=strength*(bow*(.68+.25*Math.sin(4*u+variation*5)) + loose*.91);
        const lane=side*(1-2*(hem-k)/(lanes-1));
        const base=reach.worldThread(slice,selvage(lane,slice.s,time),strain);
        lines[k].push(reach.project({
          x:base.x+(loose+.45*drift)*(mode===2?-.6:.6),
          y:base.y+side*(lift*(.91+.19*v)+drift*.52),
          z:base.z+lift*(.54+.23*v)+loose*2.8+drift*2.1,
        }));
      }
    }
    ctx.save();
    ctx.globalAlpha*=strength;
    for (let k=0; k<fibers; k++) {
      const line=lines[k], rgb=k%3===0?'241,211,175':'204,182,177';
      const opacity=k%3===0?.53:.36;
      // Feather along the curve itself. A single axial gradient produces a
      // bright clipped end when a departing thread turns back in projection.
      const first=1+(k%3), rise=first+10, fall=samples-13+(k%3), last=samples-(k%4);
      const stroke=(from:number,to:number,left:number,right:number)=>{
        const a=line[from], b=line[to];
        const tone=(amount:number)=>'rgba('+rgb+','+amount*opacity+')';
        if(left===right)ctx.strokeStyle=tone(left);
        else {
          const fade=ctx.createLinearGradient(a.x,a.y,b.x,b.y);
          fade.addColorStop(0,tone(left));fade.addColorStop(1,tone(right));ctx.strokeStyle=fade;
        }
        ctx.beginPath();ctx.moveTo(a.x,a.y);
        for(let j=from+1;j<=to;j++)ctx.lineTo(line[j].x,line[j].y);
        ctx.stroke();
      };
      ctx.lineWidth=k===3?.94:.7;
      stroke(first,rise,0,1);stroke(rise,fall,1,1);stroke(fall,last,1,0);
      if ((k===0||k===3||k===fibers-1)&&strength>.18) hitPaths.push(line.slice(first+2,last));
    }
    ctx.restore();
  }
}
