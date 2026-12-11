import type {Body} from './itinerary';
import {routePoint,type Point,type Reach,type Vector} from './reach';

type Context=CanvasRenderingContext2D;
type Paint=string|CanvasGradient;
type Berth=Point&{bank:number;scale:number};
const turn=2*Math.PI;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(v:number)=>{const t=clamp(v);return t*t*(3-2*t);};
const dot=(a:Vector,b:Vector)=>a.x*b.x+a.y*b.y+a.z*b.z;
const minus=(p:Vector,q:Vector)=>({x:p.x-q.x,y:p.y-q.y,z:p.z-q.z});
const mix=(a:Vector,b:Vector,c:number,s:number)=>({x:c*a.x+s*b.x,y:c*a.y+s*b.y,z:c*a.z+s*b.z});

// The quay clears the lunar ridge by its full span. Its deck is pitched
// toward approaching traffic, so we see through the roof as we fly over.
const station=routePoint(.605,.94,1.81);
const along=minus(routePoint(.605,1.94,1.81),station);
const down=minus(routePoint(.605,.94,2.81),station);
const forward={x:along.y*down.z-down.y*along.z,y:along.z*down.x-down.z*along.x,z:along.x*down.y-down.x*along.y};
const fore=mix(down,forward,.386,-Math.sqrt(1-.386**2));
const height=mix(down,forward,Math.sqrt(1-.386**2),.386);
const span=mix(along,fore,Math.cos(.31),Math.sin(.31));
const beam=mix(fore,along,Math.cos(.31),-Math.sin(.31));

// Project each short axis through the differential of the same lens as the
// flight. This preserves angles between the roof, walls and sun collectors.
function frame(reach:Reach){
  const eye=minus(station,reach.eye),q=reach.camera(station);
  const d=Math.sqrt(dot(eye,eye));
  function axis(v:Vector){
    const k=(dot(v,eye)/d+dot(v,reach.forward))/(d+q.z);
    return {x:dot(v,reach.right)-q.x*k,y:dot(v,reach.down)-q.y*k};
  }
  const right=axis(span),front=axis(beam),lower=axis(height);
  const place=(x:number,y:number,z:number)=>({
    x:right.x*x+lower.x*y+front.x*z,y:right.y*x+lower.y*y+front.y*z
  });
  const berth=(a:number,r=132,h=0)=>place(r*Math.cos(a),h,r*Math.sin(a));
  return {right,front,lower,place,berth};
}

// The plates contain the machining, railings, shadows and tiny windows.
// Only their projected bases and illuminated navigation lights change per frame.
export function plate(width:number,height:number,paint:(c:Context)=>void){
  const canvas=document.createElement('canvas');
  canvas.width=width*2;canvas.height=height*2;
  const ctx=canvas.getContext('2d')!;
  ctx.scale(2,2);paint(ctx);
  let reduced:HTMLCanvasElement|undefined;
  return {canvas,width,height,get reduced(){
    if(reduced)return reduced;
    reduced=document.createElement('canvas');
    reduced.width=Math.ceil(width*.61);reduced.height=Math.ceil(height*.61);
    const small=reduced.getContext('2d')!;
    small.imageSmoothingQuality='high';
    small.drawImage(canvas,0,0,reduced.width,reduced.height);
    return reduced;
  }};
}
export type Plate=ReturnType<typeof plate>;
export function mount(c:Context,art:Plate,origin:Point,u:Point,v:Point,small:boolean){
  if(Math.abs(u.x*v.y-u.y*v.x)<.0001)return;
  c.save();c.transform(u.x,u.y,v.x,v.y,origin.x,origin.y);
  c.drawImage(small?art.reduced:art.canvas,0,0,art.width,art.height);c.restore();
}

// A lens flare is view independent. Scale two small light textures instead
// of constructing radial gradients for each beacon and traffic lane.
const lamps:HTMLCanvasElement[]=[];
export function lamp(c:Context,x:number,y:number,r:number,warm=false){
  const index=warm?1:0;
  if(!lamps[index]){
    const light=document.createElement('canvas');
    light.width=light.height=48;
    const ctx=light.getContext('2d')!;
    const glow=ctx.createRadialGradient(24,24,0,24,24,24);
    glow.addColorStop(0,'#fffef1');glow.addColorStop(.12,warm?'#ffe7a7':'#d0f8ff');
    glow.addColorStop(.34,warm?'#ffad4569':'#509fff8a');glow.addColorStop(1,warm?'#ffa22a00':'#3862ff00');
    ctx.fillStyle=glow;ctx.fillRect(0,0,48,48);
    lamps[index]=light;
  }
  c.drawImage(lamps[index],x-r,y-r,2*r,2*r);
}

const start=-.19,end=4.83;
const ivory='#fff1cb',pearl='#d9e6f6',brass='#ce9557',night='#101333';
function line(c:Context,paint:Paint,w:number,...points:Point[]){
  c.strokeStyle=paint;c.lineWidth=w;c.beginPath();
  for(const p of points)c.lineTo(p.x,p.y);c.stroke();
}
function finish(c:Context,x:number,y:number,x1:number,y1:number,...colors:string[]){
  const fill=c.createLinearGradient(x,y,x1,y1);
  colors.forEach((color,i)=>fill.addColorStop(i/(colors.length-1),color));
  return fill;
}
const breadth=(a:number)=>Math.sin((a-start)/(end-start)*Math.PI);

// The near and far halves of the arcade pass on opposite sides of the
// suspended observatory. Their cladding is drawn in the plane of the deck.
function arcade(first:number,last:number){
  return plate(280,280,c=>{
    c.translate(140,140);
    const at=(a:number,f:number)=>{
      const r=132-(7+39*breadth(a))*f;
      return {x:r*Math.cos(a),y:r*Math.sin(a)};
    };
    const shell=finish(c,-130,-62,92,79,'#c4e4ff',ivory,'#7883b2','#4b5071',ivory);
    const glass=finish(c,-86,-100,44,123,'#a8defa','#436eae','#1d3772','#111d4e','#598ec7');
    const piece=(a:number,b:number,f:number,g:number,paint:Paint)=>{
      c.beginPath();
      for(const p of [at(a,f),at(b,f),at(b,g),at(a,g)])c.lineTo(p.x,p.y);
      c.closePath();c.fillStyle=paint;c.fill();
    };
    const count=Math.ceil((last-first)*19);
    for(let i=0;i<count;i++){
      const a=first+(last-first)*i/count,b=first+(last-first)*(i+1)/count;
      piece(a,b+.003,0,1,night);
      piece(a+.002,b-.002,.14,.84,glass);
      piece(a,b+.002,.03,.14,i%8===1?brass:shell);
      piece(a,b,.83,.99,i%6===1?brass:shell);
      piece(a+.004,b-.005,.24,.62,i%4?'#9cd6f624':'#e6f7ff72');
      line(c,i%5===0?ivory:'#dcba91',i%5===0?1.7:.58,at(a,.02),at(a,.97));
      line(c,'#aac9ef',.75,at(a,.67),at(b,.67));
      line(c,'#f6d292',.96,at(a,.19),at(b,.19));
      line(c,'#2a375c',1.5,at(a,.93),at(b,.93));
      if(i%4)line(c,ivory,.62,at(a+.009,.93),at(b-.01,.93));
    }
    for(const [r,w,color] of [[132,3,night],[132,1.5,shell],[129,1,brass]] as const){
      c.beginPath();c.arc(0,0,r,first,last);c.strokeStyle=color;c.lineWidth=w;c.stroke();
    }
  });
}

function quay(){
  const hull=plate(30,24,c=>{
    c.fillStyle=finish(c,0,0,0,24,'#ffe6be','#8f7c94','#1b284c','#0a102d','#645174','#e9b877');c.fillRect(0,0,30,24);
    c.fillStyle=night;c.fillRect(.7,3,28.6,13);
    for(let i=0;i<8;i++){
      c.fillStyle=i%3?'#fed290':'#fffad7';c.fillRect(2+i*3.4,5,2.1,2.4);
      c.fillStyle=i%4?'#7298d7':'#ffeea4';c.fillRect(2+i*3.4,10,2.5,1.6);
      c.fillStyle=i%4?'#495876':'#a56d49';c.fillRect(2+i*3.4,18,2.5,2);
    }
    c.fillStyle=ivory;c.fillRect(0,0,30,1.2);c.fillRect(0,22,30,.8);
    c.fillStyle=brass;c.fillRect(0,1,1.3,20);c.fillRect(15,1,1,14);
  });
  const foil=plate(32,53,c=>{
    c.beginPath();c.moveTo(0,52);c.quadraticCurveTo(3,18,26,2);c.lineTo(31,52);c.closePath();
    c.fillStyle=finish(c,1,7,20,54,'#e6faff','#6593cf','#24275c','#081735');c.fill();
    c.strokeStyle=pearl;c.lineWidth=1.7;c.stroke();c.clip();
    for(let i=1;i<8;i++){
      c.fillStyle='#92cdec7d';c.fillRect(0,i*6+4,32,.62);
      line(c,i%3?'#82c2e28f':brass,.92,{x:i*4,y:52},{x:26,y:2});
    }
  });
  const tower=plate(18,52,c=>{
    c.fillStyle=finish(c,1,0,17,0,ivory,'#8c9ebb','#13234c','#283155',brass);
    c.fillRect(2,17,14,35);c.fillRect(8,1,1.4,21);
    c.fillStyle=night;c.fillRect(1,19,16,6);
    for(let j=0;j<4;j++){
      c.fillStyle=ivory;c.fillRect(2,27+j*6,14,1.2);
      c.fillStyle='#ffd483';c.fillRect(4,20+j*6,4,1.4);
    }
    c.fillStyle=ivory;c.fillRect(0,17,18,2);lamp(c,8,3,3,true);
  });
  const under=plate(280,280,c=>{
    c.translate(140,140);
    for(const [r,w,color] of [[130,8,night],[133,1.6,ivory],[129,1.4,brass],[126,1,pearl]] as const){
      c.beginPath();c.arc(0,0,r,.34,3.03);c.lineWidth=w;c.strokeStyle=color;c.stroke();
    }
    for(let j=0;j<16;j++){
      c.save();c.rotate(.4+.169*j);c.fillStyle=brass;c.fillRect(124,-1,10,2);
      c.fillStyle=ivory;c.fillRect(129,-4,2,4);c.restore();
    }
  });
  const dome=plate(82,82,c=>{
    c.translate(41,41);
    const light=c.createRadialGradient(-14,-20,2,-8,-11,39);
    light.addColorStop(0,'#fffef0');light.addColorStop(.33,'#c7eafa');
    light.addColorStop(.58,'#598bcd');light.addColorStop(.77,'#1c2e62');
    light.addColorStop(.94,'#11143d');light.addColorStop(1,'#678eca');
    c.fillStyle=light;c.beginPath();c.arc(0,0,29,0,turn);c.fill();
    c.strokeStyle='#c5e9ff';c.lineWidth=1.2;c.stroke();
    for(let i=-3;i<=3;i++){
      c.beginPath();c.ellipse(0,0,Math.abs(i)*8+.1,29,0,i>0?-Math.PI/2:Math.PI/2,i>0?Math.PI/2:Math.PI*1.5);
      c.strokeStyle='#fff2d3a0';c.lineWidth=.78;c.stroke();
    }
    for(let j=-2;j<=2;j++){
      const y=j*9,w=Math.sqrt(29*29-y*y);
      c.beginPath();c.moveTo(-w,y);c.quadraticCurveTo(0,y+7,w,y);
      c.lineWidth=.78;c.strokeStyle='#d3edff9f';c.stroke();
    }
    lamp(c,-18,-20,11);
  });
  return {front:arcade(start,Math.PI),rear:arcade(Math.PI,end),hull,foil,tower,under,dome};
}

function tug(c:Context,x:number,y:number,heading:number,size:number,thrust=1){
  c.save();c.translate(x,y);c.rotate(heading);c.scale(size,size);
  if(thrust>.01){
    const tail=-7-25*thrust,trail=c.createLinearGradient(tail,0,-5,0);
    trail.addColorStop(0,'#89bdff00');trail.addColorStop(1,'#badfff');
    c.fillStyle=trail;c.beginPath();c.moveTo(tail,0);c.lineTo(-5,1.35);c.lineTo(-5,-1.35);c.fill();
  }
  c.fillStyle='#0c1938';c.beginPath();c.moveTo(-7,-3.6);c.lineTo(2,-2.5);c.lineTo(9,0);
  c.lineTo(-6,3.7);c.closePath();c.fill();c.strokeStyle='#f8d889';c.lineWidth=1.1;c.stroke();
  c.fillStyle='#f4f7ff';c.fillRect(-5,-2.6,7,2.2);
  lamp(c,-7,0,2+3*thrust);c.restore();
}

let quayArt:ReturnType<typeof quay>|undefined;
export class LunarPort{
  private bay?:Berth;
  private dispatch=-10;
  private signal=-10;
  private grip?:Point;
  private shift={x:0,y:0};
  private docked=0;
  private offset(time:number){
    const t=this.grip?0:Math.max(0,time-this.docked)*6;
    const k=(1+t)*Math.exp(-t);
    return {x:this.shift.x*k,y:this.shift.y*k};
  }
  grab(p:Point,time:number){
    if(!this.hover(p))return false;
    this.shift=this.offset(time);
    this.grip={x:p.x-this.shift.x,y:p.y-this.shift.y};
    return true;
  }
  drag(p:Point,_time:number){
    if(!this.grip)return;
    const dx=p.x-this.grip.x,dy=p.y-this.grip.y;
    const distance=Math.hypot(dx,dy);
    const limit=135+Math.min(90,(this.bay?.scale||0)*100);
    const k=distance>0?Math.tanh(distance/limit)*limit/distance:1;
    this.shift={x:dx*k,y:dy*k};
  }
  release(time:number,immediate=false){
    this.grip=undefined;
    this.docked=time;
    if(immediate)this.shift={x:0,y:0};
  }
  hover(p:Point){
    if(!this.bay)return false;
    const {x,y,scale,bank}=this.bay,dx=p.x-x,dy=p.y-y;
    const side=dx*Math.cos(bank)+dy*Math.sin(bank),height=dy*Math.cos(bank)-dx*Math.sin(bank);
    return (side/(scale*135+10))**2+(height/(scale*102+9))**2<=1;
  }
  hit(p:Point,time:number){
    if(!this.hover(p))return false;
    this.signal=time;
    if(time-this.dispatch>6.18)this.dispatch=time;
    return true;
  }
  draw(c:Context,moon:Body|undefined,w:number,h:number,reach:Reach){
    this.bay=undefined;
    if(!moon)return;
    const {time}=reach;
    const center=reach.project(station);
    if(center.z<=0)return;
    const offset=this.offset(time);
    const x=center.x+offset.x,y=center.y+offset.y;
    const scale=center.scale*1.29/270;
    if(y-165*scale>h||y+165*scale<0||x+160*scale<0||x-160*scale>w)return;
    const {right,lower,front,berth,place}=frame(reach);
    const bank=Math.atan2(right.y,right.x);
    const fade=smooth(scale*8);
    if(fade>.3)this.bay={x,y,scale,bank};
    const age=time-this.dispatch,signal=time-this.signal;
    c.save();c.globalAlpha*=fade;
    const {x:groundX,y:groundY,z:altitude}=moon.surface(.66,-.26);
    const gate=berth(.05,128,2);
    const dx=x+scale*gate.x-groundX,dy=y+scale*gate.y-groundY;
    const t=time*.254,journey=.5-.5*Math.cos(t),s=smooth(journey);
    const curve=Math.sin(s*Math.PI)*.26,banking=Math.cos(s*Math.PI)*Math.PI*.26;
    const bearing=Math.atan2(dy+dx*banking,dx-dy*banking)+(Math.sin(t)<0?Math.PI:0);
    c.save();c.globalAlpha*=smooth((.5-Math.abs(.5-journey))/.13)*smooth(altitude*12);
    tug(c,groundX+dx*s-dy*curve,groundY+dy*s+dx*curve,bearing,Math.max(.43,scale*(.58+s)));
    c.restore();

    c.translate(x,y);c.scale(scale,scale);c.imageSmoothingQuality='medium';
    const art=quayArt??=quay();
    const small=scale*c.canvas.width/w<.43;
    const deck=place(-140,0,-140);
    const upright=(sheet:Plate,a:number,r:number,h:number,wide:number,tall:number)=>{
      const base=berth(a,r,h),u=place(-Math.sin(a)*wide/sheet.width,0,Math.cos(a)*wide/sheet.width);
      const v=place(0,tall/sheet.height,0);
      mount(c,sheet,{x:base.x-.5*u.x*sheet.width-v.x*sheet.height,y:base.y-.5*u.y*sheet.width-v.y*sheet.height},u,v,small);
    };
    mount(c,art.rear,deck,right,front,small);
    for(let i=0;i<4;i++)upright(art.foil,3.48+.322*i,117,0,32,[25,49,58,33][i]);
    const hub=place(-7,-10,0);
    for(const a of [.15,2.31,3.53,4.6]){
      const p=berth(a,132-36*breadth(a));
      line(c,'#ffdc9fca',1.42,p,place(-7,4,0));
      line(c,'#a2c3ecbf',.9,p,place(-7,-27,0));
    }
    const mast=place(-7,-84,0);
    line(c,brass,2,mast,hub);lamp(c,mast.x,mast.y,7,true);
    line(c,ivory,1.4,place(-16,-36,0),place(-7,-65,0),place(2,-36,0));
    line(c,brass,2.9,place(-18,-42,0),place(4,-42,0));
    c.drawImage(small?art.dome.reduced:art.dome.canvas,hub.x-41,hub.y-41,82,82);
    // The observation decks cross the sphere on the near side only.
    for(const h of [-6,1]){
      c.beginPath();
      for(let i=0;i<=18;i++){
        const a=i*Math.PI/18,p=place(-7+33*Math.cos(a),h,33*Math.sin(a));
        c.lineTo(p.x,p.y);
      }
      c.strokeStyle=night;c.lineWidth=4.6;c.stroke();c.strokeStyle=h>0?brass:ivory;c.lineWidth=1.9;c.stroke();
    }
    mount(c,art.under,place(-140,34,-140),right,front,small);
    c.beginPath();
    for(let i=0;i<12;i++){
      const a=.44+.23*i,p=berth(a,129,34),q=berth(a,128,10);
      c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);
    }
    c.lineWidth=4.4;c.strokeStyle=night;c.stroke();c.lineWidth=1.6;c.strokeStyle=brass;c.stroke();
    // A cylindrical perimeter, with one glazed facade per curved segment.
    // Cull the panels turned away from the observer.
    const count=reach.compact&&small?10:19;
    for(let i=0;i<count;i++){
      const a=start+i*(Math.PI+.46)/count,b=start+(i+1)*(Math.PI+.46)/count;
      const p=berth(a),q=berth(b),u={x:(q.x-p.x)/29.8,y:(q.y-p.y)/29.8};
      if(u.x*lower.y-u.y*lower.x>=0)continue;
      const v=place(0,.23+.76*breadth(a),0);
      mount(c,art.hull,p,u,v,small);
    }
    mount(c,art.front,deck,right,front,small);
    for(const a of [2.63,2.48,2.33,.84,.67]){
      upright(art.tower,a,111,0,15,a===2.48?51:a===.67?34:19);
    }
    for(let i=0;i<2;i++){
      const a=1.67+Math.sin(time*.31+i*Math.PI)*1.19;
      const p=berth(a,128,34);lamp(c,p.x,p.y,6.8,i===1);
    }
    if(signal<2.5){
      const flash=clamp(signal*10)*clamp(1.2-signal);
      if(flash>0)lamp(c,hub.x,hub.y,flash*53);
      for(let i=0;i<25;i++){
        const a=end-(end-start)*i/24,p=berth(a);
        const pulse=1-Math.abs(signal-i*.064-.25)*1.9;
        if(pulse>0)lamp(c,p.x,p.y,pulse*19,i%4===0);
      }
    }
    for(let i=0;i<3;i++){
      const launch=clamp((age-.48-.25*i)/5.2);
      const a=.48+i*.307,p=berth(a,128,34);
      if(launch===0||launch===1){
        tug(c,p.x,p.y,bank,.88,0);
        continue;
      }
      const swing=Math.PI*launch,away=Math.sin(swing);
      const distance=(85+35*i)*Math.min(1,Math.max(.68,((w-x)/scale-108)/86));
      const path=place(distance*away,Math.sin(2*swing)*(22+i*9)-away*(52-30*i),away*39);
      const tangent=place(distance*Math.cos(swing),Math.cos(2*swing)*(44+18*i)-Math.cos(swing)*(52-30*i),Math.cos(swing)*39);
      const thrust=smooth(away*4);
      const course=Math.atan2(tangent.y,tangent.x);
      tug(c,p.x+path.x,p.y+path.y,bank+(course-bank)*thrust,.88+.46*away,thrust);
      if(launch>0&&launch<1)lamp(c,p.x,p.y,6+8*away,true);
    }
    c.restore();
  }
}
