import {apertureClip,type Body} from './itinerary';
import type {Aperture} from './orbital-arch';
import {moon as lunarWorld,type Point,type Reach,type Vector} from './reach';
import {liftSites} from './cities';
import {LunarPort,lamp,mount,plate,type Plate} from './lunar-port';
import {axes} from './spin';
import {drawLunarRelay,lunarHardware,lunarOrbits} from './lunar-relays';

type Context=CanvasRenderingContext2D;
type Finish=string|CanvasGradient;
type World='earth'|'mars';
type Dock=Point&{angle:number;length:number;world:World;behind?:Body};
type Site=Point&{world:World;radius:number;behind?:Body};
type Cable=Site&{foot:Point;index:number};
type Receiver=Site&{craft:Relay};
type Dispatch={at:number;offset:number};
type Plane=Point&{u:Point;v:Point;phase:number};
type FlightPath={phase:number;project:(angle:number)=>Point};
type Path=Plane|FlightPath;
type Ring=Plane&{start:number;end:number;radius:number;pad:number;berth:number;world:World};
type Spin={angle:number;at?:number;velocity:number;cruise:number;plane?:Path};
type Hold={spin:Spin;angle:number;anchor:number;offset:Point;sample:number;at:number;velocity:number;moved:boolean};
type Orbiter={motion:Spin;signal:number};
type LunarProbe=Orbiter&{target?:Point&{radius:number;behind?:Body}};
type Relay=Orbiter&{model:'mirror'|'sail'|'array'};
const turn=Math.PI*2;
const bound=(v:number)=>Math.max(0,Math.min(1,v));
function smooth(t:number){
  const v=bound(t);
  return v*v*(3-2*v);
}

const friction=4.6;
function spin(angle:number,cruise:number):Spin{
  return {angle,cruise,velocity:0};
}

// Six slots share an orbital plane. Each craft can be moved independently.
function constellation(angle:number,cruise:number):Relay[]{
  const models=['mirror','sail','array'] as const;
  const count=2*models.length;
  return Array.from({length:count},(_,i)=>{
    const motion=spin(angle+i*turn/count,cruise);
    return {motion,signal:-10,model:models[i%models.length]};
  });
}

function pointAt(orbit:Path,a:number){
  if('project' in orbit)return orbit.project(a);
  const ca=Math.cos(a),sa=Math.sin(a);
  return {x:orbit.x+ca*orbit.u.x+sa*orbit.v.x,y:orbit.y+ca*orbit.u.y+sa*orbit.v.y};
}

// Find the nearest point on the *projected* orbit. Scaling the pointer back
// to a circle instead makes an almost edge-on ring jump when grabbed.
function closest(orbit:Path,p:Point,start:number,end:number,steps:number){
  function distance(a:number){
    const q=pointAt(orbit,a);
    return (p.x-q.x)**2+(p.y-q.y)**2;
  }
  let best=start,d=Infinity;
  const step=(end-start)/steps;
  for(let i=0;i<=steps;i++){
    const angle=start+step*i,r=distance(angle);
    if(r<d){d=r;best=angle;}
  }
  let lo=Math.max(start,best-step),hi=Math.min(end,best+step);
  for(let i=0;i<17;i++){
    const edge=(hi-lo)/3;
    if(distance(lo+edge)<distance(hi-edge))hi-=edge;else lo+=edge;
  }
  const refined=(hi+lo)*.5;
  return distance(refined)<d?refined:best;
}

// Cover only the parts of the hardware that actually pass behind the limb.
function occlude(c:Context,x:number,y:number,r:number){
  c.beginPath();c.rect(x-2*r,y-2*r,r*4,r*4);c.moveTo(x+r,y);
  c.arc(x,y,r,0,turn);c.clip('evenodd');
}
function hidden(p:Point,body?:Body){
  return !!body&&Math.hypot(p.x-body.x,p.y-body.y)<body.r;
}

function shine(c:Context,x:number,y:number,r:number,cool=false){
  lamp(c,x,y,r,!cool);
}

const commuters:HTMLCanvasElement[]=[];
function commuter(c:Context,size:number,dir:number){
  const index=dir>0?0:1;
  if(!commuters[index]){
    const image=document.createElement('canvas');
    image.width=96;image.height=48;
    const ctx=image.getContext('2d')!;
    ctx.setTransform(10,0,0,10,70,24);
    const wake=ctx.createLinearGradient(-7,0,0,0);
    wake.addColorStop(0,'#8e9fff00');wake.addColorStop(1,dir>0?'#e4f8ff':'#ffe295');
    ctx.fillStyle=wake;ctx.fillRect(-7,-.21,7,.42);
    ctx.fillStyle='#fff5dd';ctx.beginPath();ctx.moveTo(2,0);ctx.lineTo(-1,.54);ctx.lineTo(-1,-.54);ctx.fill();
    shine(ctx,-1,0,2.4,dir>0);
    commuters[index]=image;
  }
  c.drawImage(commuters[index],-7*size,-2.4*size,9.6*size,4.8*size);
}

// Build the surface finishes only once. The observatories and arrays use
// different mounting planes which reveal their undersides as we pass.
function hardware(c:Context,mars:boolean){
  const amber=mars?'#f7b566':'#e1b172';
  const porcelain=mars?'#ffdfac':'#e0e4db';
  const ink=mars?'#271c21':'#172831';
  function metal(y:number,depth:number){
    const g=c.createLinearGradient(0,y-depth,0,y+depth);
    g.addColorStop(0,porcelain);g.addColorStop(.19,'#fffbdf');
    g.addColorStop(.41,mars?'#ce7751':'#aaaaba');
    g.addColorStop(.51,'#544960');g.addColorStop(.88,'#1b203c');g.addColorStop(1,amber);
    return g;
  }
  function line(color:Finish,width:number,...xy:number[]){
    c.beginPath();
    for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function truss(x0:number,x1:number,y:number,width:number){
    const n=Math.ceil((x1-x0)/8),step=(x1-x0)/n;
    line(ink,width+2,x0,y,x1,y);
    for(let i=0;i<n;i++){
      const x=x0+step*i;
      line('#b59074',.95,x,y+width/2,x+step/2,y-width/2,x+step,y+width/2);
    }
    line(porcelain,1.6,x0,y-width/2,x1,y-width/2);
    line(amber,1.2,x0,y+width/2,x1,y+width/2);
  }
  function array(x:number,y:number,width:number,height:number){
    c.save();c.translate(x,y);
    c.transform(1,.13,-.22,1,0,0);
    const blue=c.createLinearGradient(0,0,width,height);
    blue.addColorStop(0,'#103033');
    blue.addColorStop(.24,'#1f4150');
    blue.addColorStop(.37,'#326968');
    blue.addColorStop(.51,'#c2e1d2');
    blue.addColorStop(.6,'#7fa5a2');
    blue.addColorStop(1,'#18313b');
    c.fillStyle=ink;c.fillRect(-1,-1,width+2,height+3);
    c.fillStyle=blue;c.fillRect(0,0,width,height);
    c.beginPath();
    for(let j=1;j<7;j++){const v=j*height/7;c.moveTo(0,v);c.lineTo(width,v);}
    c.moveTo(width*.5,0);c.lineTo(width*.5,height);
    c.lineWidth=.82;c.strokeStyle='#c3e5ee99';c.stroke();
    for(let j=1;j<21;j++){c.fillStyle='#193737a1';c.fillRect(0,j*height/21,width,.46);}
    for(let j=1;j<8;j++){c.fillStyle='#d6feff80';c.fillRect(j*width/8,0,.59,height);}
    c.strokeStyle=amber;c.lineWidth=1.2;c.strokeRect(0,0,width,height);
    line(porcelain,1.7,0,height,0,0,width,0);
    c.restore();
  }
  // The Martian yard redirects sunlight to the greenhouses below. A fan
  // of individually angled reflectors folds back against each truss.
  function mirrors(x:number){
    c.save();c.translate(x,5);c.scale(x<0?-1:1,1);
    line(ink,6,0,-5,6,24,37,52);
    line(porcelain,2,0,-5,6,24,38,52);
    line(amber,1.4,-19,-3,15,57,47,42,26,-3);
    for(let blade=0;blade<7;blade++){
      c.save();c.translate(0,6);c.rotate(-1.28+blade*.267);
      const reach=61-1.16*(blade-3)**2;
      const film=c.createLinearGradient(-5,19,8,reach);
      film.addColorStop(0,'#392125');film.addColorStop(.36,'#88442d');
      film.addColorStop(.62,blade%3?'#e69671':'#ffde99');
      film.addColorStop(1,'#7b412f');
      c.fillStyle=film;c.strokeStyle=amber;c.lineWidth=1.2;
      c.beginPath();c.moveTo(0,6);c.lineTo(-7,reach-12);c.lineTo(-1,reach);
      c.lineTo(7,reach-6);c.closePath();c.fill();c.stroke();
      line(porcelain,.85,0,9,-1,reach);
      for(let k=0;k<4;k++){
        const y=reach*(.39+.13*k),wide=1.8+k*1.13;
        line('#502e4a',1,-wide,y,wide,y+2);
      }
      c.restore();
    }
    c.fillStyle=metal(4,7);c.beginPath();c.arc(0,4,7,0,turn);c.fill();
    c.restore();
  }
  function module(x:number,y:number,length:number,r:number){
    c.fillStyle=ink;c.fillRect(x-1,y-r-1,length+2,r*2+2);
    c.fillStyle=metal(y,r);c.fillRect(x,y-r,length,r*2);
    c.beginPath();c.ellipse(x+length,y,r*.35,r,0,0,turn);
    c.fillStyle='#63546a';c.fill();c.lineWidth=1;c.strokeStyle=amber;c.stroke();
    for(let j=0;j<length-2;j+=7){
      c.fillStyle='#20243d';c.fillRect(x+j,y-r*.32,4,r*.52);
      c.fillStyle='#ffe4a3';c.fillRect(x+j,y-r*.32,2,1);
    }
    for(const a of [x+2,x+length-4]){
      line('#423146',2.6,a,y-r,a,y+r);line(amber,1.1,a-1,y-r,a-1,y+r);
    }
  }
  return {metal,line,truss,array,mirrors,module,amber,porcelain,ink};
}

function shipyard(mars:boolean){
  const wings=plate(280,164,c=>{
    c.translate(140,82);
    const {mirrors,array,line,ink,amber}=hardware(c,mars);
    for(const side of [-1,1]){
      c.save();c.scale(1,side);
      for(const x of [-78,65]){
        if(mars){mirrors(x);continue;}
        const height=(x<0?44:32)+(side<0?5:0);
        const tip=x-height*.22;
        line(ink,4,x,0,tip,height+18);line(amber,1.6,x,0,tip,height+18);
        line('#fff5dbb8',1,x-29,0,tip,height+16,x+20,0);
        array(x-22,14,17,height);array(x+1,16,17,height);
      }
      c.restore();
    }
  });

  const spine=plate(272,104,c=>{
    c.translate(136,72);
    const {line,ink,metal,amber,porcelain,truss,module}=hardware(c,mars);
    truss(-115,112,0,6);
    line('#504357',2,-104,-1,-36,-23,28,-20,100,0);
    line(porcelain,1,-104,-2,-36,-24,28,-21,100,-1);
    truss(-42,36,17,4);truss(-51,38,-18,4);
    for(const x of [-40,33])line(amber,2,x,-19,x,19);
    // Tall comms tower and a shallow parabolic uplink dish.
    line(ink,4,40,0,40,-45);line(porcelain,1.7,39,1,39,-63);
    line(amber,1.2,17,0,39,-43,56,0);
    c.save();c.translate(39,-46);c.rotate(.54);
    c.beginPath();c.moveTo(-12,-4);c.quadraticCurveTo(0,11,12,-4);c.closePath();
    c.fillStyle=metal(0,5);c.fill();
    line(amber,1,-10,-4,0,-13,10,-4);line(porcelain,1.5,-12,-4,12,-4);
    c.restore();
    module(-53,0,31,7);module(-24,0,49,10);module(24,0,30,6);
    module(-101,0,19,4);module(86,0,22,4);
    module(-36,-17,21,3.5);module(-9,18,24,3.4);
    line(porcelain,1.1,-123,0,-114,0,-107,10,-101,0,120,0);
    line(amber,1.5,94,1,111,-14,125,-14);
    // An inset observation promenade with brass mullions.
    c.fillStyle='#141932';c.fillRect(-18,-6,36,7);
    for(let j=0;j<13;j++){
      c.fillStyle=j%4===0?'#91dcff':'#ffdc94';c.fillRect(-17+2.7*j,-5,1.24,4);
    }
    line(porcelain,1.4,-20,-7,20,-7);line(amber,.8,-18,2,22,2);
  });

  // The paired faces of a habitat wheel are perpendicular to the axle.
  // Keep separate open spokes so the near surface can occlude the truss.
  const wheel=plate(124,124,c=>{
    c.translate(62,62);
    const {ink,amber,porcelain}=hardware(c,mars);
    const alloy=c.createLinearGradient(-44,-36,37,40);
    alloy.addColorStop(0,porcelain);alloy.addColorStop(.26,amber);
    alloy.addColorStop(.49,'#463455');alloy.addColorStop(.72,mars?'#d68b56':'#7c8893');alloy.addColorStop(1,'#fff0bd');
    const rim=(r:number,w:number,color:Finish,a=0,b=turn)=>{
      c.beginPath();c.arc(0,0,r,a,b);c.lineWidth=w;c.strokeStyle=color;c.stroke();
    };
    for(let j=0;j<10;j++){
      c.rotate(turn/10);
      c.fillStyle=ink;c.fillRect(0,-2.5,55,5);
      c.fillStyle=alloy;c.fillRect(0,-1.5,55,2);
      c.strokeStyle=amber;c.lineWidth=1.2;
      c.beginPath();c.moveTo(18,-.4);c.lineTo(49,-8);c.lineTo(52,-1);c.stroke();
    }
    rim(53,13,ink);rim(53,9,alloy);rim(53,5,'#1c213a');
    rim(46,1.4,amber);rim(58,1.5,porcelain);
    rim(38,mars?2:1,alloy);rim(12,6,ink);rim(13,2,amber);
    for(let j=0;j<60;j++){
      const a=j*turn/60;
      rim(53,j%5?2.2:6,j%5?j%4?'#fff1be':'#afcfec':alloy,a,a+.069);
      if(j%3===0)rim(48,2.3,porcelain,a,a+.107);
    }
  });
  return {wings,spine,wheel};
}

function scaled(p:Point,f:number){return {x:p.x*f,y:p.y*f};}
function offset(a:Point,b:Point,k:number){return {x:a.x+k*b.x,y:a.y+k*b.y};}
const origin={x:0,y:0};

// Reuse three wharf profiles throughout the ring. Each fits onto a single
// textured face, even when dozens of tiny windows are visible at close range.
function wharf(kind:number){
  return plate(80,44,c=>{
    const {amber,ink,porcelain,line,truss,metal}=hardware(c,kind===2);
    c.translate(40,32);
    truss(-39,39,0,6);
    const blocks=kind===0?4:6;
    for(let j=0;j<blocks;j++){
      const x=-37+74*j/blocks,w=73/blocks-1;
      const h=7+Math.sin(7.1*j+kind)*4+(j===2?5:0);
      c.fillStyle=ink;c.fillRect(x,-h-1,w,8+h);
      c.fillStyle=metal(0,h);c.fillRect(x,-h,w,h+5);
      c.fillStyle='#17213c';c.fillRect(x+1,-h+1,w-2,Math.min(6,h-1));
      c.fillStyle=porcelain;c.fillRect(x,-h-1,w-1,1.6);
      for(let k=0;k<3;k++){
        c.fillStyle=(j+k)%3?'#ffc775':'#a2dfff';
        c.fillRect(x+2+k*(w-3)/3,-h+2,1.4,2);
      }
      line(amber,1,x,6,x+w,6);
    }
    if(kind===1){
      line(ink,4,-30,-4,-17,-18,13,-18,26,-4);
      line(amber,1.6,-30,-5,-17,-19,13,-19,26,-5);
      c.fillStyle='#e8ebdb';c.fillRect(-10,-18,16,4);
    }else{
      const x=kind===2?-9:12;
      line(ink,4,x,0,x,-29);line(porcelain,1.8,x-.5,0,x-.5,-29);
      line(amber,1.2,x-10,-5,x,-22,x+12,-5);
      line(porcelain,1.8,x-7,-21,x+7,-21);
      shine(c,x,-29,3.6,true);
    }
    line(porcelain,1.3,-39,1,39,1);
    line(amber,.9,-35,9,35,9);
  });
}
function center(c:Context,art:Plate,p:Point,u:Point,v:Point,small:boolean){
  mount(c,art,offset(offset(p,u,-art.width/2),v,-art.height/2),u,v,small);
}

// In the ring frame, the yard is aligned with the tangent. The collectors
// turn independently on the axle, while both pressure rings share its normal.
function drawYard(c:Context,art:ReturnType<typeof shipyard>,mars:boolean,angle:number,ratio:number,width:number,time:number){
  c.imageSmoothingQuality='medium';
  const ca=Math.cos(angle),sa=Math.sin(angle);
  const k=Math.abs(ratio),s=Math.sqrt(bound(1-k*k));
  const axis={x:-sa,y:k*ca};
  const cross=(theta:number)=>({x:-ca*Math.cos(theta),y:(ratio<0?-1:1)*s*Math.sin(theta)-k*sa*Math.cos(theta)});
  const upright=cross(.84),depth=cross(.84+Math.PI/2);
  const small=width<172;
  center(c,art.wings,origin,axis,cross(1.17+.13*Math.sin(.082*time)),small);
  const wheel=(x:number,f:number)=>{
    const pos=scaled(axis,x);
    // Counterrotating inhabited wheels keep the net torque low.
    const a=time*(x>0?-.071:.046);
    const ca=Math.cos(a)*f,sa=Math.sin(a)*f;
    const u=offset(scaled(depth,ca),upright,sa),v=offset(scaled(upright,ca),depth,-sa);
    center(c,art.wheel,offset(pos,axis,-6),u,v,small);
    center(c,art.wheel,offset(pos,axis,4),u,v,small);
  };
  wheel(17,mars?.71:.61);wheel(-14,mars?1.03:.94);
  mount(c,art.spine,offset(scaled(axis,-136),upright,-72),axis,upright,small);
  // The closest part of each rotating glass promenade passes in front of
  // the freight spine. Project its ridges from the true cross section.
  const nearArc=(x:number,f:number)=>{
    c.save();c.transform(depth.x*f,depth.y*f,upright.x*f,upright.y*f,x*axis.x,x*axis.y);
    c.beginPath();c.arc(0,0,53,-.62,.62);
    c.lineWidth=11;c.strokeStyle='#192033';c.stroke();
    c.lineWidth=7;c.strokeStyle='#d59e60';c.stroke();
    c.lineWidth=2;c.strokeStyle='#fff6cd';c.stroke();
    c.restore();
  };
  nearArc(17,mars?.71:.61);nearArc(-14,mars?1.03:.94);
  const beacon=offset(scaled(axis,39),upright,-63);
  const cycle=.5+.5*Math.cos(time*2.3);
  shine(c,beacon.x,beacon.y,5+cycle*6);
  shine(c,-105*axis.x,-105*axis.y,7+cycle*4,true);
  shine(c,94*axis.x,94*axis.y,5+cycle*3);
  return axis;
}

type Lane={x:number;y:number;heading:number};

// Two perpendicular radii fixed in the inertial frame of the orbit.
// The major axis occurs where projected depth is zero. Its phase identifies
// the same physical berth as the eye moves around the side of the globe.
function orbit(body:Body,side:number){
  const mars=body.kind==='mars',bearing=mars?-.61:-.69;
  const inclination=mars?.491:.447;
  const c=Math.cos(bearing),s=Math.sin(bearing),tilt=Math.sqrt(1-inclination**2);
  const m=body.basis;
  const axis=(i:number)=>side*c*m[i]+s*m[i+1];
  const cross=(i:number)=>inclination*(-side*s*m[i]+c*m[i+1])-tilt*m[i+2];
  const phase=Math.atan2(-axis(6),-cross(6));
  const node=(i:number)=>axis(i)*Math.cos(phase)-cross(i)*Math.sin(phase);
  const bank=Math.atan2(node(3),side*node(0));
  const ratio=side*(axis(0)*cross(3)-axis(3)*cross(0));
  return {phase,bank,ratio};
}

// The lift terminus and the high-orbit relay use the same service bus.
// Each mirrored leaf has a tapered frame and a bank of photovoltaic cells.
function satellite(mars:boolean){
  const wing=plate(45,34,c=>{
    const {ink,amber,line,porcelain}=hardware(c,mars);
    c.translate(1,18);
    line(ink,4,0,0,43,0);line(amber,1.4,0,-1,43,-1);
    const foil=c.createLinearGradient(7,1,39,-13);
    foil.addColorStop(0,ink);foil.addColorStop(.42,mars?'#954c36':'#285861');
    foil.addColorStop(.7,mars?'#efac73':'#88c3cf');foil.addColorStop(1,mars?'#65313a':'#213e59');
    for(const side of [-1,1]){
      c.save();c.scale(1,side);
      c.beginPath();c.moveTo(5,1.2);c.lineTo(31,1.2);c.lineTo(41,15);
      c.quadraticCurveTo(19,15,5,1.2);c.closePath();
      c.fillStyle=foil;c.fill();c.lineWidth=1.7;c.strokeStyle=amber;c.stroke();
      c.clip();
      for(let j=1;j<10;j++)line('#0e204fbc',.72,8+j*2.35,0,8+j*3.54,16);
      for(let j=1;j<5;j++)line('#b6d7dcbd',.5,9,j*2.75,41,j*2.75);
      line(porcelain,1.1,6,1,41,15);
      line('#efd192',1.2,18,1.2,30,16);
      c.restore();
    }
  });
  const bus=plate(34,52,c=>{
    const {line,amber,ink,metal,porcelain}=hardware(c,mars);
    c.translate(17,34);
    line(ink,3,0,-31,0,15);line(porcelain,1,0,-31,0,15);
    for(const sign of [-1,1]){
      line(amber,1.1,0,-24,sign*11,-11,sign*4,-5);
      line(porcelain,.85,sign*6,4,sign*11,15);
      line(ink,1.8,sign*6,-5,sign*6,8);
    }
    c.fillStyle=ink;c.fillRect(-9,-11,18,20);
    c.fillStyle=metal(-1,12);c.fillRect(-8,-10,16,18);
    c.fillStyle=amber;c.fillRect(-10,-5,20,7);
    c.fillStyle='#091530';c.fillRect(-9,-4,18,5);
    for(let j=-7;j<=7;j+=3){c.fillStyle='#c6ecff';c.fillRect(j,-3,1.75,2.3);}
    line(amber,1.1,-6,6,-4,11,4,11,6,6);
    c.save();c.translate(0,-20);c.rotate(.28);
    c.fillStyle=metal(0,5);c.beginPath();c.moveTo(-10,-2);c.quadraticCurveTo(0,10,10,-2);c.closePath();c.fill();
    line(amber,1.3,-10,-2,0,-8,10,-2);
    c.beginPath();c.ellipse(0,-2,10,2.4,0,0,turn);c.fillStyle=ink;c.fill();
    c.strokeStyle=porcelain;c.lineWidth=1.1;c.stroke();c.restore();
  });
  // The free flyer carries a segmented optical mirror. The arms, glass
  // tiles and tertiary mast have their own mounting depth on the bus.
  const radiator=plate(96,22,c=>{
    const {line,ink,amber,porcelain}=hardware(c,mars);
    line(ink,5,1,11,95,11);line(porcelain,1.6,1,10,95,10);
    for(const x of [2,16,67,81]){
      c.fillStyle=ink;c.fillRect(x,1,13,20);
      const film=c.createLinearGradient(x,0,x+7,20);
      film.addColorStop(0,'#d7f2f7');film.addColorStop(.19,mars?'#776499':'#397889');
      film.addColorStop(.76,'#132140');film.addColorStop(1,mars?'#bc8971':'#8ec5dc');
      c.fillStyle=film;c.fillRect(x+1,2,11,18);
      c.strokeStyle=amber;c.lineWidth=1.1;c.strokeRect(x,1,13,20);
      for(let k=1;k<4;k++)line('#ccdff2af',.8,x,1+5*k,x+13,1+5*k);
      line('#e9f1ff91',.8,x+6.5,1,x+6.5,21);
    }
  });
  const lens=plate(44,44,c=>{
    c.translate(22,22);
    c.beginPath();c.arc(0,0,19.5,0,turn);c.fillStyle='#10152c';c.fill();
    c.strokeStyle='#f6e0b4';c.lineWidth=1.5;c.stroke();
    for(let i=0;i<6;i++){
      c.rotate(turn/6);
      const glass=c.createLinearGradient(6,-3,15,9);
      glass.addColorStop(0,i===2?'#fffbdc':'#f6cc85');
      glass.addColorStop(.68,i%2?'#a95533':'#ce8443');
      glass.addColorStop(1,'#553341');
      c.beginPath();
      for(let j=0;j<6;j++)c.lineTo(11.7+6.4*Math.cos(j*turn/6),6.4*Math.sin(j*turn/6));
      c.closePath();c.fillStyle=glass;c.fill();
      c.strokeStyle='#ffe8aa';c.lineWidth=.72;c.stroke();
    }
    c.beginPath();c.arc(0,0,4.5,0,turn);c.fillStyle='#4c84a2';c.fill();
  });
  return {wing,bus,radiator,lens};
}

function collector(c:Context,art:ReturnType<typeof satellite>,mars:boolean,time:number,flare:number,across:Point,depth:number,small:boolean){
  // Two gimbals tilt at different angles. Their projection follows the
  // viewing latitude, exposing more of the underside on the return leg.
  const pitch=.43+.095*Math.sin(time*.12)+flare*.21;
  const radius=Math.sqrt(bound(1-depth*depth));
  const span=Math.max(.001,Math.hypot(across.x,across.y));
  for(const side of [-1,1]){
    const u=scaled(across,side);
    const v={x:-across.y*Math.cos(pitch)/span,y:across.x*Math.cos(pitch)/span+side*depth*Math.sin(pitch)};
    mount(c,art.wing,offset(scaled(u,-1),v,-18),u,v,small);
  }
  const up={x:0,y:.42+.58*radius};
  mount(c,art.bus,offset(scaled(across,-17),up,-34),across,up,small);
  shine(c,0,-31*up.y,3.4+1.8*Math.sin(time*2.2)**6,true);
  shine(c,0,2,5+flare*23,!mars);
}

const relaySize={mirror:1,sail:.71,array:.62};

function antenna(c:Context,art:ReturnType<typeof satellite>,model:'mirror'|'array',across:Point,z:number,small:boolean){
  const transverse={x:-across.y,y:across.x};
  const boom=offset(scaled(across,.83),transverse,.54);
  const vertical=offset(scaled(transverse,.83),across,-.54);
  if(model==='array'){
    const wing=scaled(boom,.81);
    for(const side of [-1,1]){
      center(c,art.radiator,scaled(vertical,side*13),wing,scaled(vertical,.74),small);
    }
    center(c,art.bus,origin,boom,vertical,small);
    return scaled(vertical,-27);
  }
  center(c,art.radiator,origin,boom,scaled(vertical,.95-.34*z),small);
  center(c,art.bus,scaled(vertical,6),boom,vertical,small);
  const dish=offset(scaled(vertical,-6),boom,3);
  const axis=offset(scaled(vertical,.74+.17*z),boom,.23);
  center(c,art.lens,dish,boom,axis,small);
  const probe=offset(offset(dish,vertical,-8),boom,8);
  c.beginPath();
  for(let i=0;i<3;i++){
    const p=offset(offset(dish,boom,18*Math.cos(i*turn/3)),axis,18*Math.sin(i*turn/3));
    c.moveTo(p.x,p.y);c.lineTo(probe.x,probe.y);
  }
  c.lineWidth=1.1;c.strokeStyle='#fff5cd';c.stroke();
  return probe;
}

// The station floor foreshortens toward the horizon, but the mast stays
// upright. Only the cables and cabin positions change between trips.
function buildLift(){
  function steel(c:Context){
    const coating=c.createLinearGradient(-4,0,4,0);
    coating.addColorStop(0,'#30476c');coating.addColorStop(.35,'#fff3cb');
    coating.addColorStop(.68,'#c1cdd9');coating.addColorStop(1,'#3c314c');
    return coating;
  }
  const cabin=plate(10,18,c=>{
    c.translate(5,9);
    c.fillStyle='#18192f';c.fillRect(-4,-8,8,16);
    c.fillStyle=steel(c);c.fillRect(-3.3,-7,6.6,14);
    c.fillStyle='#242741';c.fillRect(-3.4,-4.2,6.8,4.2);
    c.fillStyle='#fff3c0';c.fillRect(-2.2,-3.6,4.4,1.2);
  }).canvas;
  const platform=plate(58,44,c=>{
    c.translate(34,18);
    c.beginPath();c.ellipse(-6,7,26,12,-.4,0,turn);
    c.fillStyle='#19132c72';c.fill();
    c.beginPath();c.ellipse(0,0,21,15,0,0,turn);
    c.fillStyle='#302b3f';c.fill();c.strokeStyle='#dbb780';c.lineWidth=1.5;c.stroke();
    for(let i=0;i<16;i++){
      c.rotate(turn/16);
      c.fillStyle=i%4?'#fff0c2':'#96efff';c.fillRect(12,-1,2,.9);
    }
  }).canvas;
  const mast=plate(36,32,c=>{
    c.translate(18,24);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      c.fillStyle='#16203c';c.fillRect(1,-21,5,23);
      c.fillStyle=steel(c);c.fillRect(2,-20,3.5,21);
      c.strokeStyle='#ecd7ac';c.lineWidth=1.7;
      c.beginPath();c.moveTo(5,-13);c.lineTo(14,1);c.lineTo(4,-4);c.stroke();
      c.restore();
    }
    shine(c,0,-4,9);
  }).canvas;
  return {cabin,platform,mast};
}
let liftArt:ReturnType<typeof buildLift>|undefined;

// Art is immutable. Dialog cameras share it with the flight; orbit angles,
// hit regions, and active launches remain local to each observer.
let lunarArt:ReturnType<typeof lunarHardware>|undefined;
const wharves:Plate[]=[];
const yards:Partial<Record<World,ReturnType<typeof shipyard>>>={};
const relayArt:Partial<Record<World,ReturnType<typeof satellite>>>={};

export class OrbitalHabitat{
  private lunar=new LunarPort();
  private orbiters:LunarProbe[]=[
    {motion:spin(-.156,.018),signal:-10},
    {motion:spin(.22,-.027),signal:-10}
  ];
  private dock:Dock|null=null;
  private cables:Cable[]=[];
  private dispatch:Record<World,Dispatch[]>={earth:[],mars:[]};
  private receivers:Receiver[]=[];
  private rim?:Ring;
  private rings={earth:spin(0,-.0044),mars:spin(0,-.0052)};
  private satellites={earth:constellation(-.11,.0128),mars:constellation(.085,-.0138)};
  private held?:Hold;
  private holdingLunar=false;
  private portal?:Aperture;
  private moon?:Body;
  private launch:Record<World,number>={earth:-10,mars:-10};

  private visible(p:Point){
    if(this.portal){
      const {x,y,angle,rx,r}=this.portal;
      const dx=p.x-x,dy=p.y-y;
      const a=(dx*Math.cos(angle)+dy*Math.sin(angle))/rx;
      const b=(dy*Math.cos(angle)-dx*Math.sin(angle))/r;
      if(Math.hypot(a,b)>.91)return false;
      const moon=this.moon;
      if(moon&&Math.hypot(p.x-moon.x,p.y-moon.y)<moon.r)return false;
    }
    return true;
  }

  private onDock(p:Point){
    if(!this.dock)return false;
    const {x,y,angle,length,behind}=this.dock;
    if(hidden(p,behind))return false;
    const dx=p.x-x,dy=p.y-y,cos=Math.cos(angle),sin=Math.sin(angle);
    const along=dx*cos+dy*sin,across=dy*cos-dx*sin;
    return (along/(length*.5+15))**2+(across/(length*.29+17))**2<=1;
  }

  private onRelay(p:Point){
    for(let i=this.receivers.length-1;i>=0;i--){
      const relay=this.receivers[i];
      if(!hidden(p,relay.behind)&&Math.hypot(p.x-relay.x,p.y-relay.y)<relay.radius)return relay;
    }
  }

  private onOrbiter(p:Point){
    for(const probe of this.orbiters){
      const q=probe.target;
      if(q&&!hidden(p,q.behind)&&Math.hypot(p.x-q.x,p.y-q.y)<q.radius)return probe;
    }
  }

  elevatorAt(p:Point){
    if(!this.visible(p))return;
    for(const head of this.cables){
      if(hidden(p,head.behind))continue;
      const dx=head.foot.x-head.x,dy=head.foot.y-head.y;
      const x=p.x-head.x,y=p.y-head.y;
      const t=bound((x*dx+y*dy)/(dx*dx+dy*dy));
      if(Math.hypot(x,y)<head.radius||Math.hypot(x-t*dx,y-t*dy)<12)return head;
    }
  }

  // Keep the cabin's current position on repeated calls. Only the selected
  // port accelerates and its counterweight travels in the opposite direction.
  private travel(world:World,index:number,time:number){
    const trip=this.dispatch[world][index];
    return trip?trip.offset+.31*smooth((time-trip.at)/2.65):0;
  }

  hit(p:Point,time:number){
    if(this.lunar.hit(p,time))return true;
    const probe=this.onOrbiter(p);
    if(probe){
      probe.signal=time;
      return true;
    }
    if(!this.visible(p))return false;
    const cable=this.elevatorAt(p);
    const head=this.onRelay(p)??cable;
    if(head){
      if('craft' in head){
        head.craft.signal=time;
      }else{
        for(const relay of this.receivers)if(relay.world===head.world)relay.craft.signal=time;
      }
      const target=cable??this.cables.find(site=>site.world===head.world);
      if(target){
        const {world,index}=target;
        this.dispatch[world][index]={at:time,offset:this.travel(world,index,time)%1};
      }
      return true;
    }
    if(!this.dock||!this.onDock(p))return false;
    this.launch[this.dock.world]=time;
    return true;
  }

  private angle(spin:Spin,time:number){
    if(this.held?.spin===spin)return this.held.angle;
    // Initialize on first approach. An analytical orbit keeps moving
    // offscreen without depending on how many frames were drawn.
    spin.at??=time;
    const age=Math.max(0,time-spin.at);
    return spin.angle+spin.cruise*age+spin.velocity*(1-Math.exp(-friction*age))/friction;
  }

  private target(p:Point){
    const probe=this.onOrbiter(p);
    if(probe)return {spin:probe.motion};
    if(!this.visible(p))return;
    const relay=this.onRelay(p),rim=this.rim;
    if(relay)return {spin:relay.craft.motion};
    if(!rim)return;
    const spin=this.rings[rim.world];
    if(this.onDock(p))return {spin,contact:rim.berth};
    const d=Math.hypot(p.x-rim.x,p.y-rim.y);
    if(d>Math.hypot(rim.u.x,rim.u.y)+rim.pad||d<Math.hypot(rim.v.x,rim.v.y)-rim.pad)return;
    const contact=closest(rim,p,rim.start,rim.end,48);
    const q=pointAt(rim,contact);
    if(Math.hypot(q.x-p.x,q.y-p.y)>rim.pad||(Math.sin(contact)>0&&d<rim.radius))return;
    return {spin,contact};
  }

  hover(p:Point){
    return this.lunar.hover(p)||!!this.target(p);
  }

  grab(p:Point,time:number){
    if(this.lunar.grab(p,time)){
      this.holdingLunar=true;
      return true;
    }
    const target=this.target(p);
    if(!target)return false;
    const {spin}=target;
    if(!spin.plane)return false;
    const angle=this.angle(spin,time),contact=target.contact??angle;
    const q=pointAt(spin.plane,contact);
    this.held={spin,angle,anchor:contact-angle-spin.plane.phase,offset:{x:p.x-q.x,y:p.y-q.y},
      sample:angle,at:time,velocity:0,moved:false};
    return true;
  }

  drag(p:Point,time:number){
    if(this.holdingLunar){this.lunar.drag(p,time);return;}
    const grip=this.held,plane=grip?.spin.plane;
    if(!grip||!plane)return;
    const a=grip.anchor+grip.angle+plane.phase;
    const q={x:p.x-grip.offset.x,y:p.y-grip.offset.y};
    // Follow the local arc, including through the angle wrap. This avoids
    // switching to the opposite half when two foreshortened arcs overlap.
    // On a very close pass the near and far arcs can project a few
    // pixels apart. Follow the current branch before widening the search.
    const local='project' in plane?closest(plane,q,a-.12,a+.12,8):undefined;
    const next=local!==undefined&&Math.abs(local-a)<.119?local:closest(plane,q,a-1.15,a+1.15,16);
    grip.angle+=next-a;
    grip.moved=true;
    const dt=time-grip.at;
    if(dt>=.005){
      const speed=(grip.angle-grip.sample)/dt;
      let span:number;
      if('project' in plane){
        const p0=plane.project(grip.angle),p1=plane.project(grip.angle+.001);
        span=Math.hypot(p1.x-p0.x,p1.y-p0.y)*1000;
      }else span=Math.max(Math.hypot(plane.u.x,plane.u.y),Math.hypot(plane.v.x,plane.v.y));
      const limit=Math.min(4.5,1550/Math.max(1,span));
      grip.velocity+=(Math.min(limit,Math.max(-limit,speed))-grip.velocity)*(1-Math.exp(-dt*24));
      grip.sample=grip.angle;grip.at=time;
    }
  }

  release(time:number,immediate=false){
    if(this.holdingLunar){
      this.lunar.release(time,immediate);
      this.holdingLunar=false;
      return;
    }
    const grip=this.held;
    if(!grip)return;
    this.held=undefined;
    grip.spin.at=time;
    grip.spin.angle=grip.angle;
    // Only the difference from cruise decays after the hand lets go.
    const pause=Math.max(0,time-grip.at-.028);
    const excess=grip.velocity*Math.exp(-17*pause)-grip.spin.cruise;
    grip.spin.velocity=immediate?0:excess;
  }

  private hardwareFor(world:World){
    return relayArt[world]??=satellite(world==='mars');
  }

  private lunarRelays(c:Context,moon:Body|undefined,w:number,h:number,reach:Reach){
    for(const probe of this.orbiters)probe.target=undefined;
    if(!moon)return;
    const q=reach.camera(lunarWorld);
    const tangentSq=q.x*q.x+q.y*q.y+q.z*q.z-lunarWorld.radius**2;
    // The survey craft is in a lower orbit. Draw it underneath the larger
    // relay as the camera flies between their two trajectories.
    for(let i=this.orbiters.length-1;i>=0;i--){
      const probe=this.orbiters[i],orbit=lunarOrbits[i];
      const angle=this.angle(probe.motion,reach.time);
      const world=orbit.position(angle),p=reach.project(world);
      // A near pass is no longer an ellipse in screen space. A grab must
      // follow the same stereographic curve, even when partly off screen.
      probe.motion.plane={phase:0,project:a=>reach.project(orbit.position(a))};
      if(p.z<=0)continue;
      const camera=reach.camera(world);
      const distanceSq=camera.x**2+camera.y**2+camera.z**2;
      const span=p.scale*(i===0?.41:.44);
      const limit=Math.min(w*.294,h*.203,i===0?184:121);
      const scale=span/(Math.sqrt(1+(span/limit)**2)*(i===0?127:116));
      const radius=scale*71;
      if(p.x< -radius||p.x>w+radius||p.y< -radius||p.y>h+radius)continue;
      const behind=distanceSq>tangentSq?moon:undefined;
      const limb=Math.hypot(p.x-moon.x,p.y-moon.y)-moon.r;
      if(behind&&limb< -radius)continue;
      const alpha=smooth((span-3.1)/7.3)*smooth((distanceSq-.026)/.27);
      if(alpha<.008)continue;
      if(alpha>.25)probe.target={x:p.x,y:p.y,radius:Math.max(w<=680?21:14,radius*.88),behind};
      c.save();c.globalAlpha*=alpha;
      if(behind&&limb<radius)occlude(c,moon.x,moon.y,moon.r);
      c.translate(p.x,p.y);c.scale(scale,scale);c.imageSmoothingQuality='medium';
      const art=lunarArt??=lunarHardware();
      const age=reach.time-probe.signal,signal=1-smooth(age/1.34);
      const focus=drawLunarRelay(c,art,i,reach,world,angle,scale*c.canvas.width/w<.44,signal);
      const held=this.held?.spin===probe.motion&&this.held.moved;
      shine(c,focus.x,focus.y,(held?15:6)+signal*34,i===0);
      if(signal>0){
        c.globalAlpha*=signal;
        c.strokeStyle=i?'#ffe0a9':'#c9f0ff';c.lineWidth=1.8;
        c.beginPath();c.arc(focus.x,focus.y,14+45*smooth(age/1.33),0,turn);c.stroke();
      }
      c.restore();
    }
  }

  private relays(c:Context,body:Body,w:number,h:number,time:number){
    if(body.kind==='moon'||body.r<165)return;
    const {kind,x,y,r,basis:m}=body;
    const mars=kind==='mars';
    const alpha=smooth((r-165)/300);
    if(alpha<.01)return;
    // The survey orbit is steeper than the inhabited transport ring.
    const latitude=mars?.844:.828,tilt=Math.sqrt(1-latitude*latitude);
    const ray=(i:number)=>-latitude*m[i+1]+tilt*m[i+2];
    const distance=r*(mars?1.244:1.271);
    const u={x:ray(0)*distance,y:ray(3)*distance};
    const v={x:m[0]*distance,y:m[3]*distance};
    const plane={x,y,u,v,phase:0};
    const size=Math.min(.93,r*(mars?.00063:.00048));
    for(const craft of this.satellites[kind]){
      const {motion,model}=craft;
      motion.plane=plane;
      const a=this.angle(motion,time),ca=Math.cos(a),sa=Math.sin(a);
      const dx=ca*u.x+sa*v.x,dy=ca*u.y+sa*v.y;
      const px=x+dx,py=y+dy;
      const outsideX=px< -55||px>w+55;
      const outsideY=py< -55||py>h+55;
      if(outsideX||outsideY)continue;
      const z=ca*ray(6)+sa*m[6];
      const scale=size*relaySize[model]*(1+.14*z);
      const d=Math.max(.0001,Math.hypot(dx,dy));
      const behind=z<0?body:undefined;
      if(behind&&d+scale*53<r)continue;
      if(alpha>.25){
        const radius=Math.max(22,scale*51);
        this.receivers.push({x:px,y:py,radius,world:kind,behind,craft});
      }
      // Project the local tangent into the craft's radial frame.
      const tx=-sa*ray(0)+ca*m[0],ty=-sa*ray(3)+ca*m[3];
      const across={x:(-dy*tx+dx*ty)/d,y:-(dx*tx+dy*ty)/d};
      const art=this.hardwareFor(kind);
      const signal=1-smooth((time-craft.signal)/.93);
      const held=this.held?.spin===motion&&this.held.moved;
      c.save();c.globalAlpha*=alpha;c.imageSmoothingQuality='medium';
      if(behind&&d-scale*53<r)occlude(c,x,y,r);
      c.translate(px,py);c.rotate(Math.atan2(dx,-dy));c.scale(scale,scale);
      const small=scale*c.canvas.width/w<.53;
      if(model==='sail'){
        collector(c,art,mars,time,held?1:signal,across,z,small);
      }else{
        const focus=antenna(c,art,model,across,z,small);
        shine(c,focus.x,focus.y,(held?10:4.5)+1.8*Math.sin(time)+signal*25,true);
      }
      c.restore();
    }
  }

  private elevators(c:Context,body:Body,w:number,h:number,time:number){
    if(body.kind==='moon'||body.r<70)return;
    const {kind,r}=body;
    if(!liftSites[kind].length)return;
    // Each site stays attached to its surveyed coordinates. Ease between
    // neighbouring meridians, losing the smallest details first at a slant.
    const ports=liftSites[kind].map((site,index)=>{
      const foot=body.surface(site.x,site.y,site.z);
      const margin=Math.max(0,-foot.x,foot.x-w,-foot.y,foot.y-h);
      const score=foot.z-Math.min(.4,margin/r)+(index===0?.054:0);
      return {foot,score,index};
    }).sort((a,b)=>b.score-a.score);
    // Both candidates fade against the next site's depth. A handoff at a
    // crowded longitude then occurs at zero opacity, not in a single frame.
    const best=ports[0].score;
    const floor=Math.max(best-(kind==='earth'?.12:.094),ports[2]?.score??-Infinity);
    for(const {foot,score,index} of ports){
      if(score<=floor)break;
      const visibility=smooth((score-floor)/Math.max(.015,best-floor))*smooth((foot.z+.32)/.49);
      if(visibility>.004)this.elevator(c,body,w,h,time,index,foot,visibility);
    }
  }

  private elevator(c:Context,body:Body,w:number,h:number,time:number,index:number,foot:Vector,visibility:number){
    if(body.kind==='moon')return;
    const {kind,x,y,r}=body;
    const mars=kind==='mars';
    // A cable is radial in the planet's frame. Both the painted terminal
    // and the moving cabin use the same site through the entire flyby.
    const site=liftSites[kind][index];
    const {x:gx,y:gy,z}=foot;
    const dx=gx-x,dy=gy-y;
    const radial=Math.hypot(dx,dy);
    const weight=index===0?1:.65+.36*site.size;
    const altitude=radial*(mars?.355:.177)*weight;
    if(altitude<8)return;
    const topX=gx+altitude*dx/radial,topY=gy+altitude*dy/radial;
    if(Math.min(gx,topX)>w+56||Math.max(gx,topX)<-56||
       Math.min(gy,topY)>h+56||Math.max(gy,topY)<-56)return;
    const size=Math.min(1.6,r*(mars?.00102:.00061))*weight;
    const fade=smooth((altitude-8)/29)*visibility;
    const age=time-(this.dispatch[kind][index]?.at??-10),boost=1-smooth(age/1.8);
    if(fade>.38)this.cables.push({x:topX,y:topY,foot,index,world:kind,radius:Math.max(19,size*36),behind:z<0?body:undefined});

    c.save();c.globalAlpha*=fade;
    if(z<0)occlude(c,x,y,r);
    c.translate(gx,gy);c.rotate(Math.atan2(dx,-dy));
    c.scale(size,size);
    const length=altitude/size;
    const phase=(time*.039/weight+(mars?.31:.06)+index*.381966+this.travel(kind,index,time))%1;
    const lift=smooth((1-Math.abs(phase*2-1)-.052)/.896);
    const art=liftArt??=buildLift();
    // A paired, tensioned cable carries the express and its counterweight.
    for(const side of [-1,1]){
      const x=side*3.9;
      c.fillStyle='#0b1832a6';c.fillRect(x-1.15,-length,2.3,length);
      c.fillStyle=side===1?'#f1d6a6de':'#bbdfffe8';c.fillRect(x-.56,-length,1.12,length);
      const t=side>0?lift:1-lift;
      c.save();c.translate(x,-12-t*(length-22));
      c.drawImage(art.cabin,-5,-9,10,18);
      shine(c,0,4.8,5+boost*6,side>0);
      c.restore();
    }
    if(z>0)c.drawImage(art.platform,-34,-18*z,58,44*z);
    c.drawImage(art.mast,-18,-24,36,32);
    // The crossarm follows local east, even on the reverse of the survey.
    const m=body.rotation,pole=axes[kind];
    const depth=site.z??Math.sqrt(Math.max(0,1-site.x*site.x-site.y*site.y));
    const ex=pole.y*depth-pole.z*site.y,ey=pole.z*site.x-pole.x*depth,ez=pole.x*site.y-pole.y*site.x;
    const den=Math.hypot(ex,ey,ez);
    const eastX=(m[0]*ex+m[1]*ey+m[2]*ez)/den,eastY=(m[3]*ex+m[4]*ey+m[5]*ez)/den;
    const across={x:(-dy*eastX+dx*eastY)/radial,y:-(dx*eastX+dy*eastY)/radial};
    c.translate(0,-length);
    collector(c,this.hardwareFor(kind),mars,time,boost,across,z,size<.57);
    if(age<1.7)shine(c,0,length*smooth(age/1.7),10+boost*3,true);
    c.restore();
  }

  draw(c:Context,bodies:Body[],w:number,h:number,reach:Reach,gate?:Aperture){
    const {time}=reach;
    this.dock=null;this.cables.length=0;this.receivers.length=0;this.rim=undefined;
    this.portal=gate;
    const moon=this.moon=bodies.find(body=>body.kind==='moon');
    for(const body of bodies){
      if(body.kind==='moon'||body.r<22)continue;
      const {x,y,r,kind}=body, mars=kind==='mars',side=mars?-1:1;
      if(x-r*1.5>w||x+r*1.5<0||y-r*1.5>h)continue;
      c.save();
      if(mars&&gate){
        apertureClip(c,gate);
        if(moon){
          c.beginPath();c.rect(0,0,w,h);c.moveTo(moon.x+moon.r,moon.y);
          c.arc(moon.x,moon.y,moon.r,0,turn);c.clip('evenodd');
        }
      }
      this.elevators(c,body,w,h,time);
      this.relays(c,body,w,h,time);
      // The planet turns underneath this orbit. The camera's approach,
      // rather than surface longitude, determines its apparent inclination.
      const major=r*(mars?1.225:1.268);
      const {phase:node,bank,ratio}=orbit(body,side);
      const motion=this.rings[kind],phase=node+this.angle(motion,time);
      const flip=ratio<0?-1:1;
      const thickness=Math.min(16,.48+r*(mars?.0078:.0038));
      // The camera can see the track completely edge-on. Keep the
      // projected axis continuous as the visible face of the rail changes.
      const minor=Math.max(.001,major*Math.abs(ratio));
      const cos=Math.cos(bank),sin=Math.sin(bank);
      const screenX=(dx:number,dy:number)=>x+side*(dx*cos-dy*flip*sin);
      const screenY=(dx:number,dy:number)=>y+dx*sin+dy*flip*cos;
      // Project the ascending node and the two points where the planet
      // occults the back half. Everything in motion uses this same ellipse.
      const cut=Math.asin(Math.sqrt(bound((major*major-r*r)/Math.max(.001,major*major-minor*minor))));
      const start=-Math.PI-cut,end=cut;
      const alpha=smooth((r-22)/57);
      const arrival=time-this.launch[kind];
      const position=(a:number)=>a+phase-turn*Math.floor((a+phase-start)/turn);
      const orbital=position(mars?-.912:-.94);
      if(alpha>.2){
        const u={x:side*major*cos,y:major*sin},v={x:-side*flip*minor*sin,y:flip*minor*cos};
        this.rim={x,y,u,v,phase:node,start,end,radius:r,pad:Math.max(w<=680?22:16,thickness+12),berth:orbital,world:kind};
        motion.plane=this.rim;
      }
      const unit=Math.min(270,Math.max(8,r*(mars?.127:.104)));
      const lane=(a:number,offset=0):Lane=>{
        const ca=Math.cos(a),sa=Math.sin(a);
        const heading=Math.atan2(minor*ca,-major*sa);
        return {x:major*ca-offset*Math.sin(heading),y:minor*sa+offset*Math.cos(heading),heading};
      };
      c.translate(x,y);c.scale(side,1);c.rotate(bank);c.scale(1,flip);
      c.globalAlpha*=alpha;
      const base=c.globalAlpha;
      const rail=(offset:number,width:number,color:Finish)=>{
        c.beginPath();
        c.ellipse(0,0,major+offset*thickness,minor+offset*Math.min(minor,thickness),0,start,end);
        c.lineWidth=width*thickness;c.strokeStyle=color;c.stroke();
      };
      const alloy=c.createLinearGradient(-major,0,major,0);
      alloy.addColorStop(0,'#73665d');alloy.addColorStop(.22,'#ffda9b');
      alloy.addColorStop(.43,mars?'#b77447':'#a5b9b6');alloy.addColorStop(.68,mars?'#fbcb8c':'#ebe0ba');
      alloy.addColorStop(.89,'#fff5cf');alloy.addColorStop(1,'#b58461');
      const detail=smooth((r-95)/520);
      const dark=mars?'#251b1e':'#152c32';
      rail(-.14,1.59,'#0a101aab');
      rail(0,1.16,alloy);
      rail(0,.84,dark);
      if(thickness>1.5){
        // Two decks of glazing and a recessed service truss between them.
        // Foreshortening comes from projecting each panel onto the ellipse.
        const panels=(mars?456:640)/(reach.compact?2:1);
        const step=turn/panels;
        const covers=new Path2D();
        c.beginPath();
        for(let j=Math.ceil((start-phase)/step);j*step+phase<end-step;j++){
          const a=j*step+phase,ca=Math.cos(a),sa=Math.sin(a);
          const cx=major*ca,cy=minor*sa;
          const sx=screenX(cx,cy),sy=screenY(cx,cy);
          if(sx< -50||sx>w+50||sy< -50||sy>h+50)continue;
          const index=(j%panels+panels)%panels;
          const depth=thickness*.46,diagonal=step*(index%2?1:-1);
          c.moveTo((major-depth)*ca,(minor-depth)*sa);
          c.lineTo((major+depth)*Math.cos(a+diagonal),(minor+depth)*Math.sin(a+diagonal));
          if(index%4===0){
            c.moveTo((major-depth)*ca,(minor-depth)*sa);
            c.lineTo((major+depth)*ca,(minor+depth)*sa);
          }
          if(!reach.compact&&index%6!==1&&index%7!==2){
            const rise=thickness*.23;
            covers.moveTo((major+rise)*ca,(minor+rise)*sa);
            covers.lineTo((major+rise)*Math.cos(a+.89*step),(minor+rise)*Math.sin(a+.89*step));
          }
        }
        c.globalAlpha=base*detail*.69*smooth(minor/(2*thickness));
        c.lineWidth=Math.max(.53,thickness*.11);c.strokeStyle=alloy;c.stroke();
        rail(-.24,.083,'#d8a55db0');
        rail(.49,.12,'#fff3d3');
        rail(-.83,.09,alloy);
        if(!reach.compact){c.lineWidth=thickness*.32;c.strokeStyle=alloy;c.stroke(covers);}
        c.globalAlpha=base;
      }
      // Industrial islands along the spine, separated by long, unlit spans.
      // Their size falls away on the far side of the limb.
      for(let j=0;j<34;j+=reach.compact?2:1){
        const a=position(j*turn/34+.047*Math.sin(j*36.5));
        const {x:cx,y:cy,heading}=lane(a);
        const sx=screenX(cx,cy),sy=screenY(cx,cy);
        if(sx< -56||sx>w+56||sy< -56||sy>h+56)continue;
        const behind=Math.sin(a)>0;
        const limb=Math.hypot(cx,cy)-r;
        const extent=thickness*5+6;
        if(behind&&limb< -extent)continue;
        const rank=.5+.5*Math.cos(j*8.53);
        const lit=.5+.5*Math.cos(j*1.52+time*.52);
        const depth=.76-.24*Math.sin(a);
        const length=(1.5+rank*2+thickness*(3.7+rank*4))*depth;
        c.globalAlpha=base*depth;
        c.save();
        if(behind&&limb<extent)occlude(c,0,0,r);
        c.translate(cx,cy);c.rotate(heading);
        if(detail>.04&&length>=5){
          const model=j%3;
          const art=wharves[model]??=wharf(model);
          const sy=(thickness+.42*detail)/8;
          const u={x:length/80,y:0};
          // The tangent remains on the track. Radial uprights lean in
          // opposite directions on either side of the ascending node.
          const v={x:.43*sy*Math.sin(2*a)*(1-ratio*ratio),y:sy};
          mount(c,art,offset(scaled(u,-40),v,-32),u,v,length<40);
        }
        c.fillStyle=j%4?'#ffdf94':'#d0edff';c.fillRect(-length*.49,-.55,length*.98,1.1);
        shine(c,length*.28,0,(1+detail*(2+rank*4))*(1+lit*.25),j%4===0);
        c.restore();
      }
      // Catch light at the exact grasped panel, even in the long intervals
      // between wharves. The contact passes behind the same limb as the yard.
      if(this.held?.spin===motion&&this.held.moved){
        const a=position(this.held.anchor);
        if(a<end){
          const p=lane(a);
          c.globalAlpha=base*.88;
          shine(c,p.x,p.y,8+thickness*1.25,true);
        }
      }
      // Two opposing commuter services, with the aft service passing behind
      // the planet. Delayed departures leave the central berths on a tap.
      const active=arrival>=0&&arrival<3.8;
      const regular=reach.compact?8:14;
      const traffic=regular+(active?3:0);
      for(let j=0;j<traffic;j++){
        const launched=j>=regular;
        const age=arrival-(j-regular)*.23;
        if(launched&&age<=0)continue;
        const dir=j%2?-1:1;
        const speed=.019+.009*(j%3);
        const a=launched?orbital+dir*age*age*.13:position(j*2.47+time*speed*dir);
        if(a<start||a>end)continue;
        const away=launched?Math.sin(Math.min(age,2.6)*1.21)*unit*.44:0;
        const p=lane(a,dir*(thickness*1.11+away));
        const sx=screenX(p.x,p.y),sy=screenY(p.x,p.y);
        if(sx< -75||sx>w+75||sy< -75||sy>h+75)continue;
        const fade=smooth(Math.min(a-start,end-a)*16);
        const bright=launched?smooth((3.2-age)*1.7):.78;
        c.globalAlpha=base*fade*bright;
        c.save();c.translate(p.x,p.y);c.rotate(p.heading+(dir<0?Math.PI:0));
        const size=(launched?2:1)*(.6+thickness*.18);
        commuter(c,size,dir);
        c.restore();
      }
      const port=lane(orbital);
      const px=screenX(port.x,port.y),py=screenY(port.x,port.y);
      const behind=Math.sin(orbital)>0?body:undefined;
      const limb=Math.hypot(port.x,port.y)-r;
      if((!behind||limb>-.66*unit)&&px>=-unit&&px<w+unit&&py>=-unit&&py<h+unit){
        if(base>.2)this.dock={x:px,y:py,angle:side*(bank+flip*port.heading),length:unit,world:kind,behind};
        if(behind&&limb<.66*unit)occlude(c,0,0,r);
        const art=yards[kind]??=shipyard(mars);
        const width=unit*c.canvas.width/w;
        c.globalAlpha=base;
        c.translate(port.x,port.y);
        c.scale(unit/234,unit/234);
        const axis=drawYard(c,art,mars,orbital,ratio,width,time);
        if(active){
          const flash=1-smooth(arrival/1.6);
          c.globalAlpha=base*flash;
          shine(c,0,0,35*flash+1,true);
          for(let i=0;i<4;i++){
            const light=(arrival*1.15-.12*i)%1;
            if(light<0)continue;
            for(const dir of [-1,1])shine(c,dir*light*120*axis.x,dir*light*120*axis.y,8);
          }
        }
      }
      c.restore();
    }
    this.lunarRelays(c,moon,w,h,reach);
    this.lunar.draw(c,moon,w,h,reach);
  }
}
