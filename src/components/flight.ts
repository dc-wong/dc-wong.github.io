import type {Point, Vector} from './reach';

// Sample in screen units so a banked turn keeps its shape on a narrow display.
// The envelope vanishes at both ends, keeping departure and arrival on target.
export function flightPoint(from:Point,to:Point,u:number,bend:number,phase:number):Point {
  const dx=to.x-from.x, dy=to.y-from.y;
  const length=Math.hypot(dx,dy);
  if(!length||u<=0)return from;
  if(u>=1)return to;
  const t=u-.40*Math.sin(2*Math.PI*u)/(2*Math.PI);
  const envelope=Math.sin(Math.PI*t)**2;
  const cross=envelope*bend*(.40+.91*Math.sin(2*Math.PI*t+phase)+.19*Math.sin(4*Math.PI*t-phase));
  return {x:from.x+dx*t-dy/length*cross,y:from.y+dy*t+dx/length*cross};
}

// Bake the short pursuit at release. A fixed step makes steering consistent at
// every display refresh rate. Coordinates are pixels until the caller places
// the track back in the world at the guide's depth.
export function swimCourse(guide:Vector[],duration:number,index:number,phase:number,amplitude:number):Vector[]{
  const frames=Math.ceil(duration*60),dt=duration/frames;
  const track:Vector[]=[guide[0]];
  let x=guide[0].x,y=guide[0].y,vx=0,vy=0;
  const variation=(n:number)=>{
    const v=Math.sin(index*43.27+phase*.71+n*12.34)*43517.8;
    return v-Math.floor(v);
  };
  const stiffness=49+28*variation(1),drag=6.3+2.5*variation(2);
  const rate=3.8+2.7*variation(3),beat=2*Math.PI*variation(4);
  const drift=(variation(5)-.5)*1.38,offset=.045*index+.14*variation(6);
  const stride=duration-.68;
  for(let tick=1;tick<frames;tick++){
    const time=tick*dt;
    const travel=Math.max(0,Math.min(1,(time-offset)/stride));
    const t=travel+.043*Math.sin(Math.PI*travel)**2*Math.sin(2*Math.PI*travel+beat);
    const u=(t-.58*Math.sin(t*2*Math.PI)/(2*Math.PI))*(guide.length-1);
    const i=Math.min(guide.length-2,Math.floor(u)),f=u-i;
    const a=guide[i],b=guide[i+1];
    const gx=a.x+(b.x-a.x)*f,gy=a.y+(b.y-a.y)*f;
    const before=guide[Math.max(0,i-1)],after=guide[Math.min(guide.length-1,i+2)];
    const dx=after.x-before.x,dy=after.y-before.y,len=Math.hypot(dx,dy)||1;
    const envelope=Math.sin(Math.PI*t)**.65;
    const beatPhase=time*rate+beat+.64*Math.sin(time*1.9+phase+index);
    const stroke=amplitude*envelope*(drift+Math.sin(beatPhase)+.28*Math.sin(time*2.3-beat));
    // The steering force points at a guide ahead. Velocity survives the turn,
    // so a sharp bend naturally carries the swimmer across the guide.
    vx+=dt*(stiffness*(gx-dy/len*stroke-x)-drag*vx);
    vy+=dt*(stiffness*(gy+dx/len*stroke-y)-drag*vy);
    x+=vx*dt;y+=vy*dt;
    const error=Math.hypot(x-gx,y-gy),limit=amplitude*2+8;
    const settle=Math.min(1,(duration-time)/.18);
    const gain=(error>0?limit*Math.tanh(error/limit)/error:1)*Math.max(0,settle);
    track.push({x:gx+(x-gx)*gain,y:gy+(y-gy)*gain,z:a.z+(b.z-a.z)*f});
  }
  track.push(guide[guide.length-1]);
  return track;
}
