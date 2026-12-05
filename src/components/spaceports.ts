import type {ScoutTarget} from './mobile-pilot';
import {flightPoint} from './flight';
import {seamOffset,type Point,type Reach,type Vector} from './reach';

const tau=Math.PI*2;

export function drawSpaceports(c:CanvasRenderingContext2D,reach:Reach,w:number,h:number,time:number,seed:number){
  c.save();
  for(let cell=Math.floor(reach.lo/4);cell<=Math.ceil(reach.hi/4);cell++){
    const phase=cell*2.39+seed%61;
    const berth=cell*4+.32*Math.sin(time*.052+phase);
    const bank=cell%2===0?1:-1;
    const sun=reach.thread(reach.section(berth),bank*.83);
    const port=reach.thread(reach.section(berth+.78),bank*.62);
    if(Math.max(sun.x,port.x)<-22||Math.min(sun.x,port.x)>w+22||
       Math.max(sun.y,port.y)<-24||Math.min(sun.y,port.y)>h+24)continue;
    const r=Math.max(2.3,Math.min(4.6,reach.focal*.019/port.z));
    const halo=c.createRadialGradient(sun.x,sun.y,0,sun.x,sun.y,r*3.5);
    halo.addColorStop(0,'#fff0c5');halo.addColorStop(.14,'#efd2a7dd');halo.addColorStop(.35,'#f4c18e35');halo.addColorStop(1,'#edbd9000');
    c.fillStyle=halo;c.fillRect(sun.x-r*3.5,sun.y-r*3.5,r*7,r*7);

    // The terminator faces away from the local sun. Port lights sit on the night side.
    const angle=Math.atan2(sun.y-port.y,sun.x-port.x);
    c.save();c.translate(port.x,port.y);c.rotate(angle);
    const shade=c.createLinearGradient(-r,0,r,0);
    shade.addColorStop(0,'#252334');shade.addColorStop(.60,'#504958');shade.addColorStop(.83,'#a89d96');shade.addColorStop(1,'#efd9b3');
    c.fillStyle=shade;c.beginPath();c.arc(0,0,r,0,tau);c.fill();
    c.strokeStyle='#d5c8b378';c.lineWidth=.65;
    c.beginPath();c.ellipse(0,0,r*1.85,r*.46,.28,0,tau);c.stroke();
    c.fillStyle='#f9ce96';c.fillRect(-r*.59,-r*.17,.85,.85);c.fillRect(-r*.32,r*.26,.7,.7);
    c.restore();

    // One packet boat in each direction. Both linger at the terminals.
    for(let i=0;i<2;i++){
      const clock=(time/(13+2*Math.cos(phase))+phase/tau+i*.53)%1;
      const u=Math.max(0,Math.min(1,(clock+1)%1*1.4-.2));
      if(u===0||u===1)continue;
      const from=i?port:sun,to=i?sun:port;
      const p=flightPoint(from,to,u,r*3,phase);
      const ahead=flightPoint(from,to,Math.min(1,u+.012),r*3,phase);
      c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(ahead.y-p.y,ahead.x-p.x));
      c.fillStyle='#e7ded2';c.beginPath();c.moveTo(2.5,0);c.lineTo(-1.7,-1.2);c.lineTo(-.9,0);c.lineTo(-1.7,1.2);c.closePath();c.fill();
      c.fillStyle='#b9b2ee90';c.fillRect(-3.8,-.4,1.6,.8);c.restore();
    }
  }
  c.restore();
}

export type HunterContact=Point&{speed:number;heading:number;catchAge:number};

export class BronzeHunter{
  private position:Vector|null=null;
  private heading=0;
  private lastTime:number|null=null;
  private caughtAt=-Infinity;
  private latched=false;

  draw(c:CanvasRenderingContext2D,reach:Reach,w:number,h:number,time:number,target:Point|null,viewport?:ScoutTarget['viewport'],course?:Point):HunterContact|null{
    const dt=this.lastTime===null?0:Math.min(.10,Math.max(0,time-this.lastTime));
    this.lastTime=time;
    if(!this.position){
      if(!target)return null;
      this.position=reach.unproject({x:w*.87,y:h*.65},6);
    }
    const ship=this.position;
    const speed=viewport?Math.min(58,Math.max(35,Math.min(viewport.width,viewport.height)*.11)):0;
    if(target){
      const here=reach.project(ship);
      let dxScreen=target.x*w-here.x, dyScreen=target.y*h-here.y;
      if(viewport){
        dxScreen=seamOffset(dxScreen,viewport.width);
        dyScreen=seamOffset(dyScreen,viewport.height);
      }
      const pixels=Math.hypot(dxScreen,dyScreen);
      if(viewport&&course){
        // Cut across the scout's course at a distance; aim directly at close range.
        const lead=Math.min(.8,Math.max(0,(pixels-16)/180));
        dxScreen=seamOffset(dxScreen+course.x*lead,viewport.width);
        dyScreen=seamOffset(dyScreen+course.y*lead,viewport.height);
      }
      const mark=reach.unproject({x:here.x+dxScreen,y:here.y+dyScreen},here.z);
      const dx=mark.x-ship.x,dy=mark.y-ship.y,dz=mark.z-ship.z;
      const gap=Math.hypot(dx,dy,dz);
      const step=viewport?speed*dt*gap/(Math.hypot(dxScreen,dyScreen)||1):dt*.19;
      const stride=Math.min(gap,step);
      if(gap>.001){
        ship.x+=dx/gap*stride;ship.y+=dy/gap*stride;ship.z+=dz/gap*stride;
        const wanted=Math.atan2(dyScreen,dxScreen);
        const turn=Math.atan2(Math.sin(wanted-this.heading),Math.cos(wanted-this.heading));
        this.heading+=turn*(1-Math.exp(-dt*3));
      }
      if(pixels>48)this.latched=false;
      const contactRadius=viewport?11:6; // Both mobile hulls have a visible nose and wings.
      if(pixels<contactRadius&&!this.latched){this.latched=true;this.caughtAt=time;}
    }
    const p=reach.project(ship);
    if(viewport){
      const lapsX=Math.floor((p.x-viewport.left)/viewport.width);
      const lapsY=Math.floor((p.y-viewport.top)/viewport.height);
      if(lapsX||lapsY){
        p.x-=lapsX*viewport.width;p.y-=lapsY*viewport.height;
        this.position=reach.unproject(p,p.z);
      }
    }
    if(p.x<0||p.x>w||p.y<0||p.y>h)return null;
    c.save();c.translate(p.x,p.y);c.rotate(this.heading);
    c.fillStyle='#b885606b';c.beginPath();c.moveTo(-3.5,-1.1);c.lineTo(-8-Math.sin(time*3),0);c.lineTo(-3.5,1.1);c.fill();
    c.fillStyle='#765541';c.strokeStyle='#c7a17c';c.lineWidth=.7;
    c.beginPath();c.moveTo(6,0);c.lineTo(0,-1.1);c.lineTo(-3.6,-3.2);c.lineTo(-3,0);c.lineTo(-4,2.5);c.lineTo(1,1.8);c.closePath();c.fill();c.stroke();
    c.beginPath();c.arc(-.9,-.65,1.8,.2,5.8);c.stroke();c.restore();
    const age=time-this.caughtAt;
    if(age<3.8){
      c.save();c.globalAlpha=Math.min(1,(3.8-age)/.8);c.font='13px "Chakra Petch", sans-serif';
      const line='i caught you!',x=Math.max(5,Math.min(w-c.measureText(line).width-5,p.x+10)),y=Math.max(18,p.y-9);
      c.strokeStyle='#211d24';c.lineWidth=3;c.strokeText(line,x,y);c.fillStyle='#efd2b3';c.fillText(line,x,y);c.restore();
    }
    return viewport?{x:p.x,y:p.y,speed,heading:this.heading,catchAge:age}:null;
  }
}
