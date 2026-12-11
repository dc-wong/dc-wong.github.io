import {courseAt,crossing,earth,mars,moon,routePoint,track,type Point,type Reach,type Vector} from './reach';
import type {Body} from './itinerary';

type Hull=Point&{bow:Point;mast:Point};
type Contact=Hull&{id:number;angle:number;spars?:Spar[];length:number;behind?:Body};
type Maneuver={start:number;side:number;strength:number};
type Displacement=Point&{limit:number;released:number};
type Handle={id:number;press:Point;start:Point;limit:number};
type Context=CanvasRenderingContext2D;
type Finish=string|CanvasGradient;

const tau=Math.PI*2;
const clamp=(t:number)=>Math.max(0,Math.min(1,t));
function ease(t:number){const x=clamp(t);return x*x*(3-2*x);}
function envelope(t:number,a:number,b:number,c:number,d:number){
  return ease((t-a)/(b-a))*ease((d-t)/(d-c));
}

// Only the articulated parts move. Bake the enamel, many small windows,
// engraved seams and optical effects just once, at their largest useful size.
type Plate={image:HTMLCanvasElement;distant?:HTMLCanvasElement;x:number;y:number;w:number;h:number};
function paint(x:number,y:number,w:number,h:number,density:number,draw:(c:Context)=>void):Plate{
  const image=document.createElement('canvas');
  image.width=Math.ceil(w*density);image.height=Math.ceil(h*density);
  const c=image.getContext('2d')!;
  c.setTransform(density,0,0,density,-x*density,-y*density);
  draw(c);
  return {image,x,y,w,h};
}
// Fine gold wires and individual portholes otherwise sparkle as the full
// texture crosses pixel boundaries. Prefilter once, then issue one blit.
function reduced(image:HTMLCanvasElement){
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(image.width/3);canvas.height=Math.ceil(image.height/3);
  const c=canvas.getContext('2d')!;
  c.imageSmoothingQuality='high';
  c.drawImage(image,0,0,canvas.width,canvas.height);
  return canvas;
}
function stamp(ctx:Context,p:Plate){
  // Include the backing scale and all parent transforms, even for a tender
  // launching from another ship. Choose the mip by its longer projected axis.
  const {a,b,c,d}=ctx.getTransform();
  const scale=Math.sqrt(Math.max(a*a+b*b,c*c+d*d));
  const distant=scale*p.w*4.2<p.image.width;
  const texture=distant?(p.distant??=reduced(p.image)):p.image;
  ctx.drawImage(texture,p.x,p.y,p.w,p.h);
}
function place(c:Context,plate:Plate,at:Point,x:Point,y:Point,span:number){
  const a=(x.x-at.x)/span,b=(x.y-at.y)/span,d=(y.x-at.x)/span,e=(y.y-at.y)/span;
  c.save();
  c.transform(a,b,d,e,at.x,at.y);
  stamp(c,plate);
  c.restore();
}

const lights:HTMLCanvasElement[]=[];
function light(c:Context,x:number,y:number,r:number,hot:boolean){
  const index=hot?1:0;
  if(!lights[index]){
    lights[index]=paint(-1,-1,2,2,40,ctx=>{
      const glow=ctx.createRadialGradient(0,0,0,0,0,1);
      glow.addColorStop(0,hot?'#fff8dc':'#e9feff');
      glow.addColorStop(.13,hot?'#ffbc72':'#a2e6ff');
      glow.addColorStop(.42,hot?'#ffac5947':'#a3bfff52');
      glow.addColorStop(1,hot?'#f7841d00':'#9d8fff00');
      ctx.fillStyle=glow;ctx.fillRect(-1,-1,2,2);
    }).image;
  }
  c.drawImage(lights[index],x-r,y-r,2*r,2*r);
}

let jet:Plate|undefined;
function exhaust(c:Context,p:Point,length:number,r:number){
  jet??=paint(-100,-4,104,8,4,ctx=>{
    const plume=wash(ctx,-100,0,101,0,'#a384ff00','#a092ff12','#9fb8ff4d','#b9d7ffa0','#ebffff');
    shape(ctx,plume,[0,-1],[-70,-2.7],[-100,-2.9],[-100,2.9],[0,1]);
    // Feather the exhaust across its width before adding the hot core.
    ctx.globalCompositeOperation='destination-in';
    ctx.fillStyle=wash(ctx,0,-2.8,0,5.6,'#fff0','#fff1','#fff5','#ffff','#fff5','#fff1','#fff0');
    ctx.fillRect(-100,-4,104,8);
    ctx.globalCompositeOperation='source-over';
    // Receding compression cells and the cooler light at the outer shear.
    // These scale with the engine plume without a particle system.
    for(let i=0;i<6;i++){
      const x=-3-i*6.92,width=5.3+i*.53;
      ctx.globalAlpha=.61-i*.09;
      shape(ctx,'#d1f8ff',[x,0],[x-width*.55,-.83],[x-width,0],[x-width*.55,.83]);
    }
    ctx.globalAlpha=1;
    for(const side of [-1,1]){
      edge(ctx,plume,.15,[0,side*.58],[-16,side*1.59,-57,side*1.12,-96,side*2.47]);
    }
    shape(ctx,plume,[0,-.27],[-96,0],[0,.27]);
    shape(ctx,'#edffff',[0,-.67],[-23,0],[0,.67]);
  });
  c.drawImage(jet.image,p.x-length,p.y-r*4,length*1.04,r*8);
  light(c,p.x,p.y,r*4.3,false);
}

type Segment=[number,number]|[number,number,number,number]|[number,number,number,number,number,number];

function trace(c:Context,path:Segment[]){
  c.beginPath();
  for(const p of path){
    if(p.length===2)c.lineTo(...p);
    else if(p.length===4)c.quadraticCurveTo(...p);
    else c.bezierCurveTo(...p);
  }
}
function shape(c:Context,finish:Finish,...path:Segment[]){
  trace(c,path);c.closePath();c.fillStyle=finish;c.fill();
}
function edge(c:Context,finish:Finish,width:number,...path:Segment[]){
  trace(c,path);c.strokeStyle=finish;c.lineWidth=width;c.stroke();
}
function wash(c:Context,x:number,y:number,dx:number,dy:number,...colors:string[]){
  const g=c.createLinearGradient(x,y,x+dx,y+dy);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
function glint(c:Context,x:number,y:number,r:number){
  light(c,x,y,r*2.2,true);
  shape(c,'#fffbe7',[x-r*1.3,y],[x-r*.15,y-r*.13],[x,y-r],[x+r*.13,y-r*.13],
    [x+r*1.3,y],[x+r*.13,y+r*.13],[x,y+r],[x-r*.15,y+r*.13]);
}

// Recessed, gold-rimmed ports recur at different scales on the fleet.
function porthole(c:Context,x:number,y:number,r:number){
  for(const [scale,finish] of [[1.1,'#59423f'],[1,'#f3ce8c'],[.82,'#112237'],[.58,'#506784']] as const){
    c.beginPath();c.arc(x,y,r*scale,0,tau);c.fillStyle=finish;c.fill();
  }
  c.beginPath();c.arc(x,y,r*.69,3.45,5.55);
  c.lineWidth=r*.19;c.strokeStyle='#bce3fc';c.stroke();
  c.fillStyle='#ffeda4';c.fillRect(x-r*.31,y-r*.1,r*.57,r*.25);
}

// A single material pass in the offscreen painter. Each field is bounded
// by its own plating seam, with a hairline of light on the raised lip.
function panels(c:Context,x:number,y:number,w:number,h:number,count:number){
  const pitch=w/count;
  for(let i=0;i<count;i++){
    const left=x+pitch*i;
    const top=y+h*((i*7)%5)*.039;
    const width=pitch-(i%3?.37:.85);
    c.fillStyle=i%3===0?'#eec47b25':i%2===0?'#233c5832':'#fffbea36';
    c.fillRect(left,top,width,y+h-top);
    c.fillStyle='#1815268c';c.fillRect(left,top,.48,y+h-top);
    c.fillStyle='#fff8cd9c';c.fillRect(left+.48,top,.39,y+h-top);
    c.fillStyle='#27314aa3';c.fillRect(left+width*.31,top+h*.22,width*.36,h*.17);
    if(i%4===0){
      c.fillStyle='#ffd288';c.fillRect(left+width*.26,top+h*.67,width*.45,h*.11);
    }
  }
}

// Each sail pivots on its own knuckle. Its backlit membrane hangs between
// two curved spars, with transverse seams following the same changing camber.
function foil(c:Context,x:number,y:number,tipX:number,tipY:number,width:number,amber:boolean,detail:boolean){
  c.save();c.translate(x,y);c.rotate(Math.atan2(tipY-y,tipX-x));
  c.scale(Math.hypot(tipX-x,tipY-y)/100,width/20);
  const film=amber
    ?wash(c,14,-7,83,12,'#371b49fa','#99505cca','#fcab548c','#ffe198bf','#ffedc7dc')
    :wash(c,8,-6,91,10,'#231f54fa','#383a8ed2','#6c86dbac','#92d9f898','#ffdfb4d1');
  const gold=wash(c,0,0,100,0,'#674246','#ffce76','#a76d3d','#ffedb6','#fff9e9');
  shape(c,film,[0,0],[22,-15,63,-21,100,0],[68,-3,50,9,17,6],[8,5,0,0]);
  shape(c,amber?'#ffb84b26':'#46cbfb23',[3,0],[39,-11,64,-16,100,0],[56,-8,40,7,3,0]);
  if(detail){
    c.save();c.clip();
    for(let i=1;i<12;i++){
      const n=i/12;
      edge(c,i%3===0?'#fce7b378':'#d8fbff40',i%3===0?.45:.24,
        [1,0],[21+23*n,-15+23*n,68,-20+20*n,100,0]);
    }
    for(let i=1;i<9;i++){
      const px=11*i;
      edge(c,i%3===0?'#fff3d192':'#c2e9ff50',.38,[px-6,-20],[px+8,-1,px+1,10]);
    }
    c.restore();
  }
  edge(c,'#19172f',2.4,[0,0],[22,-15,63,-21,100,0]);
  edge(c,gold,1.3,[0,-.5],[22,-15.5,63,-21.5,100,-.5]);
  edge(c,'#fff2cebb',.56,[13,5.3],[53,10,68,-3,100,0]);
  shape(c,gold,[0,0],[22,-9,41,-8],[18,-4,14,2],[6,2]);
  shape(c,'#fff5dc',[72,-9.5],[84,-8,100,0],[79,-8,72,-9.5]);
  c.restore();
}

type Spar={root:Point;tip:Point;r:number};

// Coordinates on each ship are longitudinal, vertical and transverse.
// Project individual mount points, including the ends of the spars. Even
// near a stern-on view the ship retains its full depth across the beam.
function frameOf(reach:Reach,origin:Vector,keel:Vector,mast:Vector,length:number,units:number){
  const beam=cross(keel,mast),step=length/units;
  const eye=unit(advance(reach.eye,origin,-1));
  const aspect=-(eye.x*keel.x+eye.y*keel.y+eye.z*keel.z);
  const at=(x:number,y:number,z:number)=>{
    return reach.project({
      x:origin.x+step*(keel.x*x+mast.x*y+beam.x*z),
      y:origin.y+step*(keel.y*x+mast.y*y+beam.y*z),
      z:origin.z+step*(keel.z*x+mast.z*y+beam.z*z)
    });
  };
  return {at,aspect,pixel:step*reach.scale(origin)};
}
type Rig=ReturnType<typeof frameOf>;

let bell:Plate|undefined;
function paintBell(c:Context){
  const ring=wash(c,-2,-10,4,20,'#fff4cc','#9eadbd','#34374d','#161524','#bc9861');
  for(const [r,finish] of [[10,ring],[8.9,'#0a1224'],[6.9,ring],[5.9,'#060e1b']] as const){
    c.fillStyle=finish;c.beginPath();c.arc(0,0,r,0,tau);c.fill();
  }
  for(let i=0;i<20;i++){
    c.beginPath();c.arc(0,0,7.88,i*tau/20+.03,(i+1)*tau/20-.031);
    c.lineWidth=i%5===0?1.7:1.1;c.strokeStyle=i%5===0?'#fdd18d':'#8da3b4';c.stroke();
  }
  c.beginPath();c.arc(0,0,5.15,0,tau);c.strokeStyle='#98d3ff';c.lineWidth=.56;c.stroke();
  light(c,0,0,14,false);
  c.fillStyle='#ecffff';c.beginPath();c.arc(0,0,3.2,0,tau);c.fill();
}

function engine(c:Context,rig:Rig,x:number,y:number,z:number,r:number,trail:number){
  const {at,aspect,pixel}=rig;
  const nozzle=at(x,y,z),point=at(x+12,y,z);
  const dx=point.x-nozzle.x,dy=point.y-nozzle.y;
  const projected=Math.hypot(dx,dy)/12;
  c.save();
  c.translate(nozzle.x,nozzle.y);c.rotate(Math.atan2(dy,dx));
  exhaust(c,{x:0,y:0},trail*projected,Math.max(.42,r*pixel*.37));
  c.restore();
  if(aspect>.01&&pixel*r>.9){
    bell??=paint(-14,-14,28,28,5,paintBell);
    place(c,bell,nozzle,at(x,y,z+r),at(x,y+r,z),10);
  }
}

// A moving reflection along the raised ridge is separate from the baked
// paint. It is brightest where the sun and the viewing direction align.
function catchSun(c:Context,rig:Rig,x:number,y:number,z:number,energy:number){
  const p=rig.at(x,y,z);
  const radius=Math.max(.68,rig.pixel*energy);
  light(c,p.x,p.y,radius*2.4,true);
  c.fillStyle='#ffffec';
  c.fillRect(p.x-radius,p.y-.31,radius*2,.62);
  c.fillRect(p.x-.29,p.y-radius*.58,.58,radius*1.16);
}

const sails=[
  {x:-23,y:12,tx:-123,ty:32,tz:-39,width:12},
  {x:-15,y:18,tx:-103,ty:61,tz:-22,width:17},
  {x:-9,y:18,tx:-70,ty:84,tz:5,width:19},
  {x:-3,y:16,tx:-34,ty:101,tz:29,width:21},
];

const blades:Plate[]=[];
let spar:Plate|undefined;
function fan(c:Context,rig:Rig,side:number,bank:number,time:number,targets:Spar[]){
  const {at,pixel}=rig;
  const fold=(bank-.74)*.37+.044*Math.sin(time*.41+side);
  const span=Math.cos(fold),sweep=Math.sin(fold);
  for(let i=0;i<sails.length;i++){
    const f=sails[i],type=i===0||i===3?1:0;
    const root=at(f.x,f.y*side,side*4);
    const tip=at(f.tx,side*f.ty*span,f.tz+side*(f.ty*sweep+4));
    const dx=tip.x-root.x,dy=tip.y-root.y;
    const distance=Math.hypot(dx,dy)||1;
    const width=pixel*f.width*(.87+.13*Math.cos(fold+i*.52))*(1+side*.06);
    const perpendicular=-side*width/(20*distance);
    const blade=blades[type]??=paint(-2,-19,105,30,4,p=>foil(p,0,0,100,0,20,!!type,true));
    c.save();
    c.transform(dx/100,dy/100,-dy*perpendicular,dx*perpendicular,root.x,root.y);
    stamp(c,blade);
    c.restore();
    targets.push({root,tip,r:width*.71});
    if(i===3&&pixel>.55)light(c,tip.x,tip.y,pixel*(3.2+Math.cos(time*.8+side)),true);
  }
  spar??=paint(-89,1,118,80,4,paintSpar);
  place(c,spar,at(0,0,side*4),at(45,0,side*4),at(0,45*side*span,side*(4+sweep*45)),45);
}

function paintSpar(c:Context){
  const gilt=wash(c,-70,40,75,-25,'#83543e','#ffde99','#996040','#fbe6ab');
  // A forked porcelain spar carries the torque around an open cutout.
  shape(c,'#110f27',[-52,7],[-33,23,-30,28],[-3,43,4,16],[14,6],[-13,10]);
  shape(c,gilt,[-61,13],[-38,21,-37,33,-21,34],[-10,36,1,27,8,9],
    [1,15],[-18,49,-35,17,-61,13]);
  shape(c,'#f9ead9',[-37,21],[-23,32,-8,26,3,9],[10,7],[-3,33,-19,39,-37,21]);
  shape(c,'#5e4e72',[-73,14],[-34,14,-23,27],[-19,27],[-30,19,-46,15],[-67,12]);
  edge(c,gilt,1.5,[-86,17],[-41,7,-32,27,-22,29]);
  shape(c,gilt,[20,6],[1,16,1,52,-33,77],[-14,51,-8,26,-3,17],[9,7]);
  shape(c,'#fff3dc',[25,6],[3,15,0,44,-17,58],[-4,39,-6,18,7,10]);
  shape(c,'#201a3b',[-20,21],[-11,12],[-6,18],[-8,26],[-17,27]);
  c.beginPath();c.ellipse(-13,21,5.1,4.7,0,0,tau);c.strokeStyle=gilt;c.lineWidth=1.4;c.stroke();
  glint(c,-13,21,3.1);
  for(let i=0;i<4;i++)edge(c,'#ffde94',.74,[-5-i,27+i*3],[-9-i,30+i*3]);
  edge(c,'#fff6cf99',.63,[-37,19],[-63,26,-70,39,-93,47]);
  edge(c,'#ffcf8788',.57,[-17,30],[-19,47,-34,63,-68,73]);
}

function paintCruiser(c:Context){
  const ivory=wash(c,-72,-10,140,12,'#9d96ad','#fff3d8','#fffff2','#c9c2cc','#fff5dd');
  const gold=wash(c,-72,-15,150,28,'#976039','#fdd68a','#fff5ba','#995826','#ffdb86','#fff2c3');
  const metal=wash(c,-24,-19,9,39,'#413267','#1a1f40','#090e29','#5a4878','#17102c');
  const glass=wash(c,2,-20,6,18,'#8bcced','#3d558d','#191839','#4f397b');
  // A double crescent aft wraps the drives; the two halves never touch the
  // sapphire suspended in the gap. Cross-light from it catches the inner rim.
  shape(c,metal,[-90,-6],[-64,-18,-42,-23,-24,-12],[-40,-11,-57,-5,-67,0],
    [-56,3,-33,16,-22,12],[-38,24,-63,21,-88,7]);
  shape(c,gold,[-90,-5],[-82,-18,-57,-26,-38,-20],[-61,-19,-72,-14,-82,-4]);
  shape(c,ivory,[-77,-15],[-66,-18,-57,-20,-44,-18],[-67,-15,-73,-9,-82,-9]);
  shape(c,gold,[-88,5],[-70,17,-51,26,-32,16],[-49,20,-75,8,-80,5]);
  for(const side of [-1,1]){
    c.save();c.scale(1,side);
    shape(c,'#181530',[-80,7],[-69,3],[-69,10],[-79,13]);
    edge(c,'#ffd99c',.8,[-81,7],[-68,4]);
    c.restore();
  }
  shape(c,'#181229',[-91,-5],[-83,-8],[-72,-5],[-72,5],[-84,8],[-91,5]);
  for(let x=-88;x<=-76;x+=3)edge(c,x===-88?'#c2ecff':'#a18569',.9,[x,-5],[x+1,0,x,5]);

  const coreX=-44,coreY=-2;
  c.beginPath();c.ellipse(coreX,coreY,15.6,16.4,.3,0,tau);c.fillStyle='#0b0f24';c.fill();
  for(const side of [-1,1]){
    c.beginPath();c.ellipse(coreX,coreY,18,18.5+side*2,side*.34,.37,tau-.29);
    c.lineWidth=side<0?2.7:1.3;c.strokeStyle=side<0?metal:gold;c.stroke();
  }
  {
    c.save();c.translate(coreX,coreY);
    for(let i=0;i<16;i++){
      c.rotate(tau/16);
      c.beginPath();c.arc(0,0,13.8,.053,.322);
      c.strokeStyle=i%4===0?'#f6d993':'#8292bc';c.lineWidth=i%4===0?1.5:.6;c.stroke();
    }
    c.restore();
  }
  light(c,coreX,coreY,16,false);
  c.beginPath();c.ellipse(coreX,coreY,5.4,6.5,0,0,tau);c.fillStyle='#a7eaff';c.fill();
  c.beginPath();c.ellipse(coreX-1,coreY-1,3.6,4.9,-.5,0,tau);c.fillStyle='#f7ffff';c.fill();
  edge(c,'#f9dca5',.85,[-66,coreY+6],[-54,coreY-4,-24,coreY-6]);
  edge(c,'#b7ddffae',.5,[coreX-3,coreY-13],[coreX+2,coreY+11]);
  const flare=wash(c,-88,0,93,0,'#8edcfe00','#cbfdffbf','#8edcfe00');
  edge(c,flare,.82,[-89,coreY],[4,coreY]);

  // Cathedral decks, dark window galleries, and a long forked sunward prow.
  shape(c,metal,[-36,-10],[-9,-20,16,-18,45,-11],[71,-5,94,-4,111,-7],
    [78,1,80,12,28,16],[4,20,-18,15,-34,10],[-24,6,-25,-5,-36,-10]);
  shape(c,'#12102d',[-19,9],[6,14,66,10,107,-1],[81,10,32,22,5,21],[-25,15]);
  shape(c,gold,[-35,9],[-5,17,25,22,72,9],[46,20,14,26,-20,16]);
  shape(c,ivory,[-34,-11],[-9,-22,20,-14,51,-10],[78,-6,89,-8,114,-12],
    [82,-3,76,-2,41,-2],[14,-6,3,-12,-30,-5]);
  shape(c,gold,[-18,-11],[17,-13,40,-2,78,-5],[40,2,16,-11,-18,-8]);
  shape(c,glass,[-21,-9],[-7,-23,7,-23,28,-13],[30,-9,-12,-5,-21,-9]);
  shape(c,ivory,[-27,-9],[-18,-18,-11,-24,7,-25],[-4,-21,-9,-17,-13,-11]);
  edge(c,gold,1,[-22,-9],[-8,-26,9,-23,29,-13]);
  shape(c,gold,[-17,-7],[-4,-12,19,-10,38,-6],[12,-8,-6,-5,-17,-5]);
  shape(c,ivory,[-24,0],[-4,5,8,4,29,2],[72,-1,86,5,114,-6],
    [86,14,17,15,-8,9],[-20,5]);
  shape(c,'#87768d',[-9,6],[26,11,50,7,75,5],[60,11,26,14,7,11]);
  edge(c,'#ffdf95',1.5,[-16,6],[23,15,75,11,107,-2]);
  edge(c,'#fff9dc',.75,[49,-9],[73,-5,91,-8,115,-12]);
  {
    for(let i=0;i<3;i++){
      const y=5+i*1.35;
      edge(c,i===0?'#fffbe3':'#a4785d',.52,[8,y],[28,y+.7,61,y-1.5,75,y-2.2-i]);
    }
    for(let i=0;i<18;i++){
      const x=-17+i*4.8;
      const y=-1.4-2.6*Math.sin(Math.PI*i/17);
      edge(c,i%5===0?'#90d4ff':'#ffe3ad',.9,[x,y],[x+2.1,y+.12]);
    }
    for(let i=0;i<8;i++){
      const x=4+i*5;
      edge(c,'#f8ce8d',.7,[x,13.2],[x+1,15.4]);
    }
    for(let i=-2;i<3;i++){
      const x=2+i*5.6;
      edge(c,'#a699aa',.58,[x,-20+i*i*.68],[x+2,-10]);
    }
    edge(c,gold,.7,[-18,-14],[-8,-32],[-8,-21]);
    edge(c,'#efc989',.6,[64,9],[117,-3]);
    shape(c,'#f7ce86',[7,7],[19,6],[24,4],[22,6],[35,6],[20,9]);
  }
  // Etching, inset plates and a few scale cues inside the window gallery.
  for(let i=0;i<20;i++){
    const x=1+i*3.25,y=3.5-.00055*x*x;
    edge(c,'#3f39485a',.54,[x,y],[x+1,y+4.4]);
    edge(c,'#fdf1cc85',.39,[x+.6,y],[x+1.6,y+4.4]);
  }
  for(let x=-71;x<-55;x+=3)edge(c,'#957351',.68,[x,6],[x+2,10]);
  // Twin sun shields wrap around the cockpit. Their ribs terminate at the
  // dark observation strip instead of cutting through the cabin lights.
  edge(c,'#fffaea',.57,[-24,-13],[-6,-27,9,-24,28,-14]);
  for(let x=-12;x<14;x+=4){
    const y=-18+.023*x*x;
    edge(c,'#cfdef996',.52,[x,y],[x+1,-11]);
  }
  panels(c,-8,10,35,3,12);
  porthole(c,37,4,1.9);
  edge(c,'#716499',.54,[34,6],[51,6,81,3,99,-2]);
  edge(c,'#ffffec',.46,[35,5.4],[54,5.4,80,2.2,99,-2]);
}

// Wrap a second, raised silver hull around the pressure vessel. This plate
// lies across the keel and the beam. It becomes visible as we pass above it.
function paintDeck(c:Context){
  const shell=wash(c,6,-19,1,38,'#30354a','#8b8991','#ebe4cf','#a2937b','#393e53');
  shape(c,shell,[-85,0],[-73,-20,-24,-18,21,-15],[61,-10,83,-3,108,0],
    [83,3,61,10,21,15],[-24,18,-73,20,-85,0]);
  for(const side of [-1,1]){
    c.save();c.scale(1,side);
    edge(c,'#d4ad74',1.2,[-75,4],[-51,20,13,17,81,4]);
    edge(c,'#43475b',.72,[-75,2],[-51,18,13,15,81,2]);
    for(let i=0;i<18;i++){
      const x=-63+7*i;
      edge(c,'#15202e77',.7,[x,1],[x+2,12-Math.abs(x)*.094]);
      edge(c,'#fff7d685',.4,[x+1,1],[x+3,12-Math.abs(x)*.094]);
    }
    c.restore();
  }
  shape(c,'#27314b',[-55,-3],[41,-3],[73,0],[41,3],[-55,3]);
  for(let x=-50;x<47;x+=5){
    c.fillStyle=x%15===0?'#eee2a5':'#778198';c.fillRect(x,-1.2,2.5,2.4);
  }
}

let deck:Plate|undefined,cruiserSkin:Plate|undefined;
function cruiser(c:Context,rig:Rig,bank:number,thrust:number,time:number,targets:Spar[]){
  const {at,aspect,pixel}=rig;
  const hull=cruiserSkin??=paint(-96,-34,216,65,4,paintCruiser);
  const top=deck??=paint(-90,-21,202,42,3,paintDeck);
  fan(c,rig,-1,bank,time,targets);
  place(c,top,at(0,-9,0),at(65,-9,0),at(0,-9,65),65);
  place(c,top,at(0,9,0),at(65,9,0),at(0,9,65),65);
  // Run each nacelle right into the pressure vessel. With their feet on
  // different planes these supports open up as we look up the keel.
  const housing=cowl??=paint(-2,-19,155,39,2,paintCowl);
  place(c,housing,at(-89,0,0),at(-40,0,9),at(-89,92,0),149);
  for(const side of [-1,1]){
    place(c,housing,at(-77,side*10.5,3),at(-43,side*8,8),at(-77,side*10.5+49,3),149);
  }
  const stern=at(-89,0,9),prow=at(111,0,9),center=at(0,0,9);
  c.save();
  const vertical=at(0,16,9);
  c.transform((prow.x-stern.x)/200,(prow.y-stern.y)/200,
    (vertical.x-center.x)/16,(vertical.y-center.y)/16,stern.x,stern.y);
  c.translate(89,0);stamp(c,hull);
  c.restore();
  const reactor=at(-44,-2,10);
  light(c,reactor.x,reactor.y,pixel*(12.3+1.4*Math.sin(time*1.7)),false);
  fan(c,rig,1,bank,time,targets);
  engine(c,rig,-89,0,0,8.2,130*thrust);
  for(const side of [-1,1])engine(c,rig,-77,side*10.5,3,4.25,84*thrust);
  catchSun(c,rig,54-27*aspect,-8,10,2.1+2.9*aspect);
  catchSun(c,rig,-8,-22,9,2.1);
}

function paintFreighter(c:Context){
  const metal=wash(c,-4,-21,9,43,'#eee3d1','#a9a9b0','#5a6373','#26283a','#121527');
  const copper=wash(c,-2,-23,2,40,'#f6deb0','#dda565','#a06339','#372b32','#121729');
  shape(c,'#101524',[-97,-8],[-70,-17],[62,-17],[103,-1],[76,13],[-76,16],[-97,8]);
  shape(c,metal,[-91,-9],[-63,-18],[60,-18],[105,-3],[74,2],[-85,9]);
  for(let i=0;i<5;i++){
    const x=-66+i*24;
    shape(c,i%2?metal:copper,[x,-16],[x+4,-22],[x+19,-22],[x+22,-17],[x+22,15],[x+16,19],[x+4,19],[x,12]);
    edge(c,'#f2dfb9',.83,[x,-16],[x+4,-22],[x+17,-22]);
    panels(c,x+2,-14,18,19,4);
    edge(c,'#fff0ce',.68,[x+3,-17],[x+17,-17],[x+20,-12]);
    edge(c,'#11182c',1.4,[x+3,6],[x+9,1],[x+17,6]);
    edge(c,'#edce9a',.65,[x+3,6.8],[x+9,1.8],[x+17,6.8]);
    edge(c,'#412c30',.85,[x+3,13],[x+8,17],[x+16,17]);
    edge(c,'#a88a62',1.3,[x,11],[x+21,11]);
    c.fillStyle='#f6ca81';c.fillRect(x+3,7,4,1.5);
  }
  shape(c,metal,[50,-16],[59,-23],[79,-18],[104,-4],[92,3],[58,6]);
  edge(c,'#fff1d9',1.4,[56,-19],[61,-23],[79,-18],[104,-4]);
  edge(c,'#1a314a',3.4,[64,-16],[78,-12],[90,-7]);
  porthole(c,66,-6,4.6);
  panels(c,55,1,28,4,6);
  edge(c,copper,2.1,[-81,13],[68,13],[99,1]);
  shape(c,metal,[-97,-8],[-88,-14],[-67,-8],[-67,6],[-90,11],[-97,7]);
  for(let x=-96;x<-73;x+=5)edge(c,'#23273e',1.3,[x,-8],[x,7]);
}

// A Martian clipper. Copper radiator vanes cradle a long porcelain keel.
// The separated nacelles leave a strip of sky along each edge of the hull.
function paintClipper(c:Context){
  const porcelain=wash(c,-7,-17,2,38,'#fff2de','#c9c9c9','#989ab0','#4f506d','#141931','#514052');
  const bronze=wash(c,-79,-28,170,43,'#a04f2f','#eca862','#ffe3a5','#9d592f','#f7c284');
  const shadow='#111527';
  shape(c,shadow,[-91,0],[-66,-18,-7,-23,33,-14],[79,-7,105,-4,118,-9],[87,5,33,23,-12,20],[-68,16]);
  shape(c,porcelain,[-84,-3],[-65,-24,12,-24,49,-13],[76,-6,90,-6,119,-10],
    [79,5,31,12,-42,13],[-75,8]);
  shape(c,shadow,[-68,-3],[-28,-10,33,-2,107,-8],[58,3,-8,9,-58,5]);
  shape(c,bronze,[-80,-6],[-50,-16,10,-6,57,-7],[31,-5,-49,-8,-80,-2]);
  shape(c,bronze,[-71,7],[-20,19,27,9,96,-1],[32,15,-9,23,-66,13]);
  shape(c,porcelain,[-19,-15],[-5,-33,21,-24,47,-13],[14,-13,-6,-17,-19,-15]);
  shape(c,'#26374f',[-10,-17],[12,-28,29,-18,39,-15],[10,-17,-10,-17]);
  edge(c,'#ffedc5',1.2,[-57,-14],[2,-24,37,-13,78,-8]);
  for(let i=0;i<31;i++){
    const x=-59+i*4.4,y=-1.5-.00068*x*x;
    c.fillStyle=i%6===0?'#9ad7ff':i%9===0?'#61627d':'#ffe3ac';
    c.fillRect(x,y,2.3,1.42);
    if(i%2===0)edge(c,'#33334c75',.64,[x,-8],[x+1,-15+Math.abs(x)*.086]);
  }
  for(let i=0;i<3;i++){
    const y=5+i*2.2;
    edge(c,i===0?'#fff5cf':'#6e573f',.7,[-7,y],[25,y-1,56,y-5,81,y-9]);
  }
  panels(c,-44,-15,27,4.5,7);
  panels(c,-32,7,30,4,9);
  for(let i=0;i<9;i++){
    const x=-5+4.3*i;
    edge(c,'#d6e5fa',.47,[x,-18.6-.012*x*(20-x)],[x+1,-16.5]);
  }
  porthole(c,-45,1,4.3);
  edge(c,'#ae783f',.78,[-46,-11],[-52,0,-47,11]);
  edge(c,'#b6b6ca',.77,[25,3],[37,1,61,1,86,-4]);
  edge(c,'#fff2cf',.42,[25,3.8],[37,1.8,61,1.8,86,-3.2]);
  for(let x=6;x<50;x+=4){
    c.fillStyle='#342431a6';c.fillRect(x,12.6-(x-6)*.092,2.6,.94);
  }
  for(const side of [-1,1]){
    c.save();c.scale(1,side);
    shape(c,porcelain,[-94,7],[-78,6],[-26,13],[-46,16],[-94,14]);
    for(let x=-91;x<-66;x+=4)edge(c,'#644936',1,[x,7],[x+1,14]);
    c.restore();
  }
}
function paintVane(c:Context){
  const copper=wash(c,-99,2,132,24,'#70402e','#ca773e','#ffdb95','#99502f','#ffe7b5');
  const titanium=wash(c,0,10,0,32,'#ddd4c1','#8f8d9a','#444453','#1d1d2b','#757589');
  shape(c,copper,[35,5],[11,9,-29,21,-58,24],[-88,27,-103,19,-115,10],
    [-82,15,-52,20,-7,2]);
  edge(c,'#ffe2af',1.15,[-112,11],[-60,25,4,0,23,4]);
  for(let i=0;i<23;i++){
    const x=-90+i*4;
    edge(c,'#292231aa',.77,[x,16-(x+60)**2*.0029],[x+4,24-(x+60)**2*.0036]);
  }
  shape(c,titanium,[-90,14],[-38,26,3,18,68,3],[18,26,-70,34,-90,14]);
  edge(c,'#f8e5c6',.9,[-77,17],[-36,25,0,17,49,8]);
  edge(c,copper,1.2,[-105,12],[-40,42,37,18,78,1]);
}

function paintEscort(c:Context,longWing:boolean){
  const span=longWing?74:49;
  const trim=wash(c,-90,0,155,20,'#824f31','#ffe29d','#b77f42','#fff0bd');
  for(const side of [-1,1]){
    c.save();c.scale(1,side);
    foil(c,-12,10,longWing?-57:-80,span,24,!longWing,true);
    shape(c,trim,[-80,18],[-47,35,-10,31,30,4],[9,7],[-32,30,-52,22]);
    shape(c,'#fff0d1',[-66,19],[-45,23,-32,21,-19,18],[-36,28,-67,23]);
    edge(c,'#f7d39b',.82,[-72,18],[-40,35,-18,27,16,9]);
    edge(c,'#9b8663',1.2,[-57,17],[-39,10,-32,15,-22,21]);
    porthole(c,-25,21,3);
    c.restore();
  }
  shape(c,'#131832',[-76,0],[-59,-13,-5,-26,43,-8],[96,0],[47,14,-40,22,-76,0]);
  shape(c,'#e2dfd7',[-67,-8],[-12,-26,33,-10,93,-3],[40,0,-3,-8,-18,-2]);
  shape(c,'#7b7caa',[-49,6],[0,11,61,3,95,0],[31,13,-20,17,-49,6]);
  edge(c,trim,3,[-60,7],[1,22,64,5,85,2]);
  shape(c,trim,[-23,-6],[-6,-32,18,-25,40,-11],[-2,-14,-23,-6]);
  shape(c,'#273855',[-17,-8],[-3,-23,12,-23,29,-13],[4,-15,-17,-8]);
  edge(c,'#a5e0f8',1.5,[-8,-14],[4,-22,16,-17,27,-13]);
  for(let x=-43;x<48;x+=7){
    c.fillStyle=x%3===0?'#fbde9c':'#ffe9cd';c.fillRect(x,.5,3.9,1.65);
  }
  panels(c,-65,-7,18,12,5);
  edge(c,'#fcffef',1,[-38,-12],[4,-6,58,-8,92,-2]);
  edge(c,'#28345c',1.3,[-25,9],[36,8,65,0,94,0]);
  light(c,-9,-3,12,true);
}

const passengers:Plate[]=[];
let radiator:Plate|undefined;
function shuttle(c:Context,id:number,hull:Hull,rig:Rig,bank:number,thrust:number,compact:boolean){
  const {at,pixel,aspect}=rig;
  const escort=id===2||id===3||id===11||id===21;
  const cargo=id===12||id===14||id===22;
  const kind=escort?(id%2===0?0:1):cargo?2:3;
  const skin=passengers[kind]??=escort
    ?paint(-97,-90,205,180,2,p=>paintEscort(p,kind===0))
    :paint(-103,-31,226,59,2,cargo?paintFreighter:paintClipper);
  if(!escort&&!cargo&&pixel>(compact?.21:.078)){
    radiator??=paint(-120,-5,204,38,3,paintVane);
    const fold=.49+bank*.35;
    for(const side of [-1,1]){
      place(c,radiator,at(0,0,-7),at(60,0,-7),
        at(0,side*60*Math.cos(fold),60*Math.sin(fold)-7),60);
      engine(c,rig,-94,side*10.5,0,3.6,85*thrust);
    }
  }
  c.save();
  mount(c,hull,200);
  stamp(c,skin);
  c.restore();
  engine(c,rig,cargo?-95:escort?-71:-84,0,0,cargo?8:5.2,127*thrust);
  if(pixel>(compact?.19:.095))catchSun(c,rig,cargo?71:32+24*aspect,cargo?-15:-17,1,4.2);
}

const berths=[-109,-64,-19,26,71];

// A service liner carries five launches in an open keel. Its heat sinks and
// shuttle deck sit behind the long pressure hull on separate depth planes.
function paintCarrier(aft:Context,hull:Context){
  const metal=wash(hull,-30,-55,8,113,'#e1d8c0','#7b8c9e','#354055','#141d2e','#080b19');
  const gold=wash(hull,-225,15,475,-37,'#7b5140','#d4a56b','#f9e2a2','#a57748','#ffe2a1','#c49758');
  const shell=wash(hull,-8,-63,6,96,'#f5ede1','#dccfbb','#8d96a2','#627181','#111b2a');
  const steel=wash(aft,-130,-53,9,134,'#6e788b','#29374e','#171b30','#444f65','#141829');
  const shadow='#0e1422';
  const iris=wash(aft,-205,-101,101,44,'#554338','#ad8a55','#555379','#3e5c83','#a4bbc9');
  for(let i=0;i<3;i++){
    const x=-205+52*i,y=-101+11*i;
    shape(aft,steel,[x+21,-19],[x+16,-59,x-16,y],[x+29,y+7,x+68,-16]);
    shape(aft,iris,[x+26,-31],[x+15,-65,x-12,y+4],[x+16,y+10,x+59,-26]);
    aft.save();aft.clip();
    for(let k=0;k<14;k++){
      const v=k/14;
      const top=y+(-19-y)*v;
      edge(aft,'#14162d99',1.45,[x-20,top],[x+55,top+15]);
      edge(aft,'#ffe7b892',.51,[x-20,top+.89],[x+55,top+15.89]);
    }
    for(let k=0;k<4;k++)edge(aft,'#0d243588',.82,[x-14,y],[x+26+k*10,-19]);
    aft.restore();
    edge(aft,gold,1.8,[x+21,-19],[x+16,-59,x-16,y],[x+29,y+7,x+68,-16]);
    edge(aft,'#ffefc3',.8,[x-16,y],[x+11,y+9,x+28,y+29]);
    porthole(aft,x+21,-46+4*i,3.6);
  }
  shape(aft,steel,[-189,40],[-61,55,62,57,154,34],[124,74],[75,91],[-114,91],[-173,69]);
  edge(aft,shell,4,[-181,44],[-53,59,47,59,151,37]);
  edge(aft,gold,2,[-173,65],[-119,82],[80,82],[125,69]);
  panels(aft,-121,53,205,7,37);
  for(const side of [-1,1]){
    const x=side===1?111:-147;
    porthole(aft,x,60,8.2);
    edge(aft,'#ac875d',1.3,[x-6,69],[x+9,69],[x+20,50]);
    edge(aft,'#c3d0de',.65,[x-6,70],[x+10,70],[x+21,50]);
  }
  for(const x of berths){
    shape(aft,shadow,[x-19,62],[x+19,62],[x+17,85],[x+13,93],[x-14,93],[x-19,84]);
    edge(aft,'#b19268',1.4,[x-17,86],[x-18,64],[x+18,64],[x+17,86]);
    edge(aft,'#adccdf',2,[x-13,67],[x+14,67]);
    for(let y=72;y<89;y+=4)edge(aft,'#323e57',1.7,[x-12,y],[x+12,y]);
    for(const side of [-1,1]){
      edge(aft,'#6e7e93',.86,[x+side*12,88],[x+side*12,73],[x+side*9,70]);
      aft.fillStyle=side>0?'#9adbf8':'#ffc487';aft.fillRect(x+side*15-1,81,2.2,3.7);
    }
    light(aft,x,67,5.1,false);
  }

  // One long glass promenade rising out of the hull. Its window mullions
  // converge into the crown, matching the vaulted command deck forward.
  const canopy=wash(hull,0,-73,0,30,'#d5effb','#6089b1','#1b3456','#15182d','#7e664b');
  shape(hull,canopy,[-138,-36],[-82,-80,4,-70,78,-44],[64,-25],[-107,-24]);
  hull.save();hull.clip();
  for(let x=-113;x<80;x+=5){
    edge(hull,'#1b253a',1.5,[x-3,-71],[x+1,-46]);
    edge(hull,x%3===0?'#f8dbaa':'#a0c9f2',.56,[x-2,-71],[x+2,-46]);
  }
  edge(hull,'#f5ce93',1.8,[-137,-30],[-82,-74,4,-64,78,-38]);
  hull.restore();
  edge(hull,gold,1.05,[-138,-36],[-82,-80,4,-70,78,-44]);
  edge(hull,'#eff6fb',.68,[-118,-49],[-78,-69,-23,-69,23,-60]);
  for(const x of [-97,-69,-41,-13,15,43]){
    const y=-64+.0018*(x+29)**2;
    edge(hull,gold,1.32,[x-1,y],[x+1,y+7],[x+3,-44]);
  }
  // The belly is matte and dark. Direct sunlight catches the shoulders and
  // repeated circumferential ribs along the habitation ring.
  shape(hull,metal,[-216,-29],[-143,-34],[-97,-52],[78,-50],[169,-32],[253,-2],
    [203,18,123,27,67,32],[-119,34],[-197,13],[-220,4]);
  shape(hull,shell,[-216,-28],[-124,-45],[-62,-63,62,-54,108,-48],
    [198,-28,237,-11,253,-2],[163,-23,113,-9,66,-7],[-135,-12]);
  shape(hull,shadow,[-124,-7],[111,-1],[229,-6],[205,3,99,11,68,10],[-102,12]);
  edge(hull,gold,3,[-184,-19],[82,-15],[200,-18,250,-2]);
  edge(hull,'#fff6d6',1.55,[-152,-40],[-53,-70,130,-59,203,-23]);
  edge(hull,'#a5b6be',1.3,[-109,30],[93,29],[172,20,216,13,240,5]);
  for(let i=0;i<13;i++){
    const x=-112+16*i,y=-54+Math.abs(x)*.083;
    edge(hull,'#2831417a',1,[x,y],[x+3,-19],[x+2,-9]);
    edge(hull,'#fff3d48f',.83,[x+1,y],[x+4,-19],[x+3,-9]);
    hull.fillStyle='#4b5564';hull.fillRect(x+3,-33,6,3);
    hull.fillStyle='#b2c0c8';hull.fillRect(x+3,-29,9,1);
  }
  for(const x of [-126,-78,40,99]){
    shape(hull,metal,[x-6,-47],[x+3,-48],[x+8,-8],[x+4,21],[x-3,23],[x,0]);
    edge(hull,gold,1.7,[x-6,-47],[x,-4],[x-3,23]);
  }
  for(let i=0;i<48;i++){
    const x=-115+i*6.5;
    hull.fillStyle=i%9===0?'#9cccea':i%6===0?'#40465c':'#edc287';
    hull.fillRect(x,1-.00015*x*x,3.1,1.63);
  }
  // A swept command blister, off-axis communications mast and paired drives.
  shape(hull,metal,[98,-42],[123,-59],[153,-51],[178,-30]);
  edge(hull,shell,2.6,[98,-42],[123,-59],[153,-51]);
  shape(hull,canopy,[113,-45],[124,-54],[149,-48],[166,-35]);
  edge(hull,'#91c5ee',1.4,[117,-47],[152,-40],[165,-33]);
  for(let x=121;x<154;x+=5)edge(hull,'#f1d293',.75,[x,-53+(x-120)*.216],[x+1,-45+(x-120)*.216]);
  edge(hull,gold,1.16,[111,-43],[123,-57],[149,-51],[172,-33]);
  edge(hull,'#48434b',1.14,[141,-34],[183,-24],[207,-13]);
  porthole(hull,120,-30,6.1);
  edge(hull,gold,1.6,[77,-40],[68,-86]);edge(hull,'#bbcbdb',.75,[70,-71],[54,-71]);
  edge(hull,'#7689a583',.82,[51,-51],[68,-84],[97,-49]);
  edge(hull,'#f6d193',1.2,[56,-62],[84,-62]);
  edge(hull,'#c2cce6',.9,[81,-62],[82,-76]);
  light(hull,82,-76,2.7,true);
  light(hull,68,-86,4.2,true);
  // Service hatches, embossed edge bands and an illuminated clerestory.
  for(let i=0;i<16;i++){
    const x=-114+14*i;
    hull.fillStyle='#141d29';hull.fillRect(x,16,10,3);
    hull.fillStyle=i%4===0?'#dfb279':'#606a76';hull.fillRect(x,19,10,1);
    edge(hull,'#6b747e',.66,[x,26],[x+4,21],[x+8,26]);
    edge(hull,'#8f7767',.63,[x,-41],[x+9,-41]);
    hull.fillStyle='#514e51';hull.fillRect(x,-38,2,2);
  }
  for(let i=0;i<52;i++){
    const x=-159+i*6.7;
    const y=-22-Math.sin(i/52*Math.PI)*3;
    hull.fillStyle=i%5===0?'#7e6251':'#454c59';hull.fillRect(x,y,4,2.6);
    hull.fillStyle=i%3===0?'#ffe7a0':'#baceec';hull.fillRect(x+.7,y+.6,1.8,.82);
  }
  edge(hull,'#f0daaa',1.24,[-125,13],[88,12],[147,8]);
  panels(hull,-70,-49,100,5,23);
  panels(hull,-61,-17,79,4,20);
  panels(hull,120,-14,47,3,12);
  edge(hull,'#ffefd0',.65,[54,-37],[79,-36,97,-29,113,-31]);
  edge(hull,'#3f4759',.9,[52,-35],[77,-34,96,-27,112,-29]);
  // A tiny four-point enamel compass set in the central lock.
  porthole(hull,-23,-31,10.7);
  shape(hull,gold,[-23,-44],[-21,-33],[-13,-31],[-21,-29],[-23,-18],[-25,-29],[-33,-31],[-25,-33]);
  light(hull,-23,-31,4.6,false);
}

function paintCowl(c:Context){
  const casing=wash(c,0,-16,1,32,'#eca665','#d7c9b3','#707e91','#303d51','#0d192c','#806852');
  const trim=wash(c,0,0,142,0,'#f3d08d','#826450','#e7a154','#5c422b','#efd395');
  shape(c,'#0d1325',[0,-11],[40,-17],[146,-9],[149,8],[55,17],[0,11]);
  shape(c,casing,[0,-10],[42,-16],[146,-9],[141,4],[58,12],[0,10]);
  edge(c,trim,1.7,[0,-10],[42,-16],[146,-9]);
  for(let i=0;i<12;i++){
    const x=5+i*4.3,h=10+x*.074;
    edge(c,i%4?'#273349':'#dab37a',1.8,[x,-h],[x+1,0],[x,h]);
    edge(c,'#c6cedb',.57,[x+.9,-h],[x+1.9,-2]);
  }
  for(let y=-7;y<9;y+=3)edge(c,y===-1?'#d5bd92':'#2a3452',.9,[61,y],[126,y*.64]);
  edge(c,'#182036',2,[49,-15],[58,0],[50,14]);
  edge(c,'#fbd698',.82,[50,-15],[59,0],[51,14]);
  porthole(c,72,-1,4.6);
  panels(c,78,-9,38,3,8);
  edge(c,'#badcfa',1.3,[0,-10],[0,10]);
}

let cowl:Plate|undefined;
function driveBank(c:Context,rig:Rig,z:number,time:number){
  cowl??=paint(-2,-19,155,39,2,paintCowl);
  for(const y of [-25,10]){
    const {at}=rig;
    place(c,cowl,at(-237,y,z),at(-97,y,z),at(-237,y+140,z),140);
    engine(c,rig,-237,y,z,10.2,126+9*Math.sin(time+y));
  }
}

let tenderSkin:Plate|undefined;
function paintTender(c:Context){
  shape(c,'#131226',[-87,5],[-53,-38,38,-37,92,0],[61,34,-63,33,-87,5]);
  shape(c,'#fff2df',[-88,-7],[-22,-43,65,-28,94,0],[11,-10,-64,0]);
  edge(c,'#dda85d',7,[-77,14],[6,41,81,13]);
  for(let x=-51;x<56;x+=21){c.fillStyle='#ffe8b5';c.fillRect(x,-1,10,7);}
  shape(c,'#425478',[-44,-19],[-18,-28,29,-26,54,-13],[-37,-12]);
  edge(c,'#f4d599',2.3,[-70,-10],[8,-19,51,-11,79,-4]);
  porthole(c,-54,2,7.8);
  edge(c,'#a3d8ff',4,[-84,-6],[-84,7]);
}

// The world coordinates below are in the same units as the camera path.
// The camera can overtake a convoy, turn away and see it again in place.
function advance(from:Vector,along:Vector,distance:number):Vector{
  return {x:from.x+along.x*distance,y:from.y+along.y*distance,z:from.z+along.z*distance};
}
function blend(from:Vector,to:Vector,t:number):Vector{
  return {x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t,z:from.z+(to.z-from.z)*t};
}
function cross(a:Vector,b:Vector):Vector{
  return {x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x};
}
function rotate(a:Vector,b:Vector,radians:number):Vector{
  const c=Math.cos(radians),s=Math.sin(radians);
  return {x:a.x*c+b.x*s,y:a.y*c+b.y*s,z:a.z*c+b.z*s};
}

function berth(s:number){
  const center=courseAt(s);
  const right=advance(routePoint(s,1,0),center,-1);
  const down=advance(routePoint(s,0,1),center,-1);
  const forward=cross(right,down);
  return {center,right,down,forward};
}
const lunarBerth=berth(.485);
const martianBerth=berth(.87);
const worlds={earth,moon,mars};

function unit(v:Vector){
  const length=Math.hypot(v.x,v.y,v.z)||1;
  return {x:v.x/length,y:v.y/length,z:v.z/length};
}

type Craft={
  id:number;
  origin:Vector;
  bow:Vector;
  mast:Vector;
  length:number;
  bank:number;
};

// A single departure, in world coordinates. The outer berth has more
// clearance on the turn. The closer berth keeps the convoy visible on a phone.
const departures=[
  // Flight, outer x/y/z, inner x/y/z
  [0,    8.10, -2.65, 6.50,    5.76, -4.65, 7.50],
  [.055, 6.29, -2.16,11.54,    4.24, -4.34,12.20],
  [.113, -.50, -2.86,16.00,   -2.09, -4.11,16.32],
  [.18, -8.96, -4.22,18.44,  -10.54, -4.92,18.20],
  [.24,-13.18, -6.16,21.00,  -14.40, -7.59,20.45],
  [.31,-16.90, -8.23,23.50,  -17.42, -9.11,22.65],
  [.39,-19.34, -9.65,28.70,  -19.88,-10.38,27.22],
  [.49,-24.70,-11.00,35.30,  -24.70,-11.00,35.30]
];
const vertical={x:0,y:1,z:0};

function convoy(u:number,narrow:number,ships:Craft[]){
  const at=(s:number)=>{
    const [x,y,z,a,b,c]=track(s,departures);
    return {x:x+(a-x)*narrow,y:y+(b-y)*narrow,z:z+(c-z)*narrow};
  };
  function course(s:number){
    const bow=unit(advance(at(s+.004),at(s-.004),-1));
    const beam=unit(cross(bow,vertical));
    return {origin:at(s),bow,beam,mast:cross(beam,bow)};
  }
  const lead=course(u),before=course(Math.max(0,u-.004)),after=course(u+.004);
  const bank=2.3*cross(before.bow,after.bow).y;
  const length=1.49-.53*narrow;
  ships.push({id:1,origin:lead.origin,bow:lead.bow,mast:rotate(lead.mast,lead.beam,bank),length,bank:.76+bank});
  for(const side of [-1,1]){
    // The outer escort travels a wider arc through each turn. Take its own
    // tangent so its plume traces the route it actually took.
    const escort=(pose:typeof lead)=>{
      const trail=advance(pose.origin,pose.bow,-length*(side<0?.81:1.12));
      const abaft=advance(trail,pose.beam,side*length*(.54-.25*narrow));
      return advance(abaft,pose.mast,side*length*(.59-.13*narrow));
    };
    const bow=unit(advance(escort(after),escort(before),-1));
    const mast=unit(cross(cross(bow,vertical),bow));
    ships.push({id:side<0?2:3,origin:escort(lead),bow,mast,length:length*.21,bank:.65+bank});
  }
}

function liner(u:number,narrow:number):Craft{
  const {center,right,down,forward}=lunarBerth;
  // Two departure lanes, one crossing the near face of the Moon and one
  // climbing over the observer. Vary the lane continuously with the aperture.
  const upperDock=advance(advance(advance(center,right,-1.9),down,-2.26),forward,6.6);
  const upperCourse=rotate(rotate(right,down,-.088),forward,-.31);
  const upperVelocity={x:upperCourse.x*7.2,y:upperCourse.y*7.2,z:upperCourse.z*7.2};
  const upper=advance(upperDock,upperVelocity,u-.485);
  const dock={x:moon.x+7.25,y:moon.y-1.65,z:moon.z-7.21};
  const velocity={x:42.8,y:-11.3,z:16};
  const lower=advance(dock,velocity,u-.47);
  const origin=blend(lower,upper,narrow);
  const bow=unit(blend(velocity,upperVelocity,narrow));
  const mast=unit(cross(cross(bow,vertical),bow));
  return {id:4,origin,bow,mast,length:2.54-1.16*narrow,bank:0};
}

// Sparse inclined orbits in the Moon's own frame. The tangent gives the
// direction of travel, including on the far side of the lunar limb.
function lunarTraffic(time:number,ships:Craft[]){
  for(let i=0;i<5;i++){
    const tilt=i%2?.44:-.19;
    const plane={x:Math.cos(tilt),y:Math.sin(tilt),z:0};
    const mast={x:-plane.y,y:plane.x,z:0};
    const axis={x:0,y:0,z:1};
    const phase=i*2.42-.82+time*(i%2?.036:.051);
    const radius=moon.radius*(1.08+i*.051);
    const origin=advance(moon,rotate(plane,axis,phase),radius);
    const bow=rotate(axis,plane,-phase);
    ships.push({id:10+i,origin,bow,mast,length:.126+.027*i,bank:.29});
  }
}

function approach(u:number,narrow:number,ships:Craft[]){
  const {center,right,down,forward}=martianBerth;
  // The fleet rounds the limb in three parallel lanes. Different radii
  // change the formation on the bend without detaching bow from velocity.
  const across=rotate(right,down,2.89),normal=rotate(down,right,Math.PI-2.89);
  const point=advance(advance(center,right,1.81+.41*narrow),down,-1.28-.44*narrow);
  const dock=advance(point,forward,9.05);
  for(let i=0;i<3;i++){
    const angle=.56+(u-.874)*15-i*.33;
    const radius=3.2+i*.41;
    const lane=advance(dock,normal,i===1?.89:i===2?-.55:0);
    const arc=advance(lane,across,radius*(Math.sin(angle)-Math.sin(.56))-.55*i);
    const origin=advance(arc,forward,radius*(Math.cos(.56)-Math.cos(angle))+.63*i);
    const bow=rotate(across,forward,angle);
    const bank=.41*Math.sin(angle*2.11);
    const mast=rotate(normal,cross(bow,normal),bank);
    ships.push({id:20+i,origin,bow,mast,length:i===0?1.48-.24*narrow:i===1?.46:.82,bank});
  }
}

// Each axis has its own depth. The visible span changes with the view down
// the keel. A separate plane carries the liner's forward galleries.
function projectHull(reach:Reach,position:Vector,bow:Vector,mast:Vector,length:number,screen=reach.project(position)):Hull{
  const {x,y}=screen;
  function span(axis:Vector){
    const a=reach.project(advance(position,axis,-length*.5));
    const b=reach.project(advance(position,axis,length*.5));
    return {x:b.x-a.x,y:b.y-a.y};
  }
  return {x,y,bow:span(bow),mast:span(mast)};
}
function mount(c:Context,hull:Hull,units:number){
  const {x,y,bow,mast}=hull;
  c.transform(bow.x/units,bow.y/units,mast.x/units,mast.y/units,x,y);
}
function localPoint(hull:Hull,p:Point){
  const {x,y,bow,mast}=hull;
  const det=bow.x*mast.y-bow.y*mast.x;
  if(Math.abs(det)<.001)return;
  const dx=p.x-x,dy=p.y-y;
  return {x:(dx*mast.y-dy*mast.x)/det,y:(dy*bow.x-dx*bow.y)/det};
}
function gapTo(p:Point,a:Point,b:Point){
  const dx=b.x-a.x,dy=b.y-a.y;
  const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1));
  return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
}

let carrierPlates:Plate[]|undefined;
let carrierCoverage:Uint8ClampedArray[]|undefined;
class Carrier{
  private views:Hull[]=[];
  private rig?:Rig;
  private behind?:Body;
  private requested=-Infinity;
  private launches=berths.map(()=>-Infinity);

  private paintPlates(scale:number){
    const layers=[document.createElement('canvas'),document.createElement('canvas')];
    const [deck,hull]=layers.map(plate=>{
      plate.width=540*scale;plate.height=224*scale;
      const c=plate.getContext('2d',{willReadFrequently:scale<1})!;
      c.setTransform(scale,0,0,scale,270*scale,112*scale);
      return c;
    });
    paintCarrier(deck,hull);
    return layers;
  }

  private contains(p:Point,view:Hull,layer:number){
    const local=localPoint(view,p);
    if(!local)return false;
    const col=Math.floor((local.x*520+270)/4);
    const row=Math.floor((local.y*520+112)/4);
    if(col<0||row<0||col>=135||row>=56)return false;
    // Keep the sky visible through the launch bays and avoid a synchronous
    // readback from the full-size textures as the liner comes into view.
    carrierCoverage??=this.paintPlates(.25).map(plate=>
      plate.getContext('2d')!.getImageData(0,0,plate.width,plate.height).data);
    return carrierCoverage[layer][4*(row*135+col)+3]>=12;
  }

  hit(p:Point){
    const {rig,behind}=this;
    if(!rig||behind&&Math.hypot(p.x-behind.x,p.y-behind.y)<behind.r)return false;
    if(this.views.some((view,i)=>this.contains(p,view,i)))return true;
    // The two banks protrude from different sides of the cached hull.
    // Only project their hit capsules when the pointer is near the stern.
    const stern=rig.at(-174,-8,14);
    if(Math.hypot(stern.x-p.x,stern.y-p.y)>rig.pixel*166+10)return false;
    for(const z of [-19,48])for(const y of [-25,10]){
      if(gapTo(p,rig.at(-237,y,z),rig.at(-97,y,z))<Math.max(7,rig.pixel*13))return true;
    }
    return false;
  }

  poke(p:Point,time:number){
    if(!this.hit(p))return false;
    if(time-this.requested>4.9){
      this.requested=time;
      let delay=.06;
      for(let i=0;i<berths.length;i++){
        const age=(time+3.6*i)%18;
        if(age<4.3||age+delay>13.7)continue;
        this.launches[i]=time+delay;
        delay+=.24;
      }
    }
    return true;
  }

  clear(){
    this.views.length=0;
    this.rig=undefined;
  }

  draw(c:Context,reach:Reach,ship:Craft,front:Hull,behind?:Body){
    const {origin,bow,mast,length}=ship;
    const time=reach.time;
    const rig=frameOf(reach,origin,bow,mast,length,520);
    this.rig=rig;
    this.behind=behind;
    const rear=advance(origin,cross(bow,mast),length*.083);
    driveBank(c,rig,48,time);
    deck??=paint(-90,-21,202,42,3,paintDeck);
    // Elevation exposes either the ribbed dorsal plate or the dark keel.
    const {at}=rig;
    place(c,deck,at(-7,-32,14),at(105,-32,14),at(-7,-32,126),53);
    place(c,deck,at(-7,11,14),at(105,11,14),at(-7,11,126),53);
    const aft=projectHull(reach,rear,bow,mast,length);
    this.views.push(aft,front);
    const density=reach.compact?1:2;
    if(!carrierPlates||carrierPlates[0].image.width<540*density){
      carrierPlates=this.paintPlates(density).map(image=>({image,x:-270,y:-112,w:540,h:224}));
    }
    // These ties bridge two physical planes. Connect both projected ends
    // so the launch deck stays attached when viewed from underneath.
    const anchor=(plane:Hull,x:number,y:number):[number,number]=>[
      plane.x+(plane.bow.x*x+plane.mast.x*y)/520,
      plane.y+(plane.bow.y*x+plane.mast.y*y)/520
    ];
    for(const x of [-147,-30,105]){
      shape(c,'#3c4352',anchor(front,x-11,7),anchor(front,x+11,7),anchor(aft,x+5,62),anchor(aft,x-6,62));
      edge(c,'#d3a771',1.1,anchor(front,x-11,7),anchor(aft,x-6,62));
      edge(c,'#8391a3',.79,anchor(front,x+8,7),anchor(aft,x-6,62));
    }
    c.save();
    mount(c,aft,520);
    stamp(c,carrierPlates[0]);
    for(let i=0;i<berths.length;i++){
      const scheduled=(time+3.6*i)%18;
      const demand=time-this.launches[i];
      const phase=demand>=0?Math.min(demand,scheduled):scheduled;
      const pulse=time-this.requested-i*.08;
      if(pulse>=0&&pulse<.56)light(c,berths[i],80,16*Math.sin(pulse/.56*Math.PI)+.01,true);
      this.tender(c,i,phase,time);
    }
    c.restore();
    c.save();
    mount(c,front,520);
    stamp(c,carrierPlates[1]);
    for(const x of [-125,-8,151])light(c,x,0,8+3*Math.sin(x+time),true);
    c.restore();
    driveBank(c,rig,-19,time);
    catchSun(c,rig,111-rig.aspect*97,-51,-1,3+2*Math.cos(rig.aspect*5));
  }

  private tender(c:Context,i:number,age:number,time:number){
    const side=i<2?-1:1,port=berths[i];
    const pivot=ease(age/.34);
    const t=clamp((age-.34)/3.86);
    const route=(v:number)=>({
      x:port+side*(225+37*i)*v**2.3,
      y:91+48*ease(v*2.7)+(105+41*(i%3))*v*v+19*Math.sin(v*4.2)
    });
    const active=age<4.2,refill=ease((age-4.2)/.82);
    if(active){
      const ignition=envelope(t,0,.1,.65,1);
      light(c,port,85,16*ignition+.01,false);
      c.save();c.globalAlpha*=1-ease((t-.72)/.28);
      for(let j=1;j<=10;j++){
        const a=route(Math.max(0,t-j*.026)),b=route(Math.max(0,t-(j-1)*.026));
        edge(c,'#a4ceff',2.2-j*.16,[a.x,a.y],[b.x,b.y]);
        c.globalAlpha*=.83;
      }
      c.restore();
    }
    c.save();
    if(active){
      const pos=route(t),before=route(Math.max(0,t-.004)),after=route(t+.004);
      c.translate(pos.x,pos.y);
      // Turn in the cradle, then follow the tangent all the way out.
      c.rotate(Math.atan2(after.y-before.y,Math.abs(after.x-before.x))*side*pivot);
      c.globalAlpha*=1-ease((t-.82)/.18);
    }else{c.translate(port,91);c.globalAlpha*=refill;}
    const scale=active?.155+.09*Math.sin(Math.PI*t):.155;
    c.scale(side*scale,scale);
    if(active&&t>.06)exhaust(c,{x:-78,y:0},74*ease(t*3),5.7);
    tenderSkin??=paint(-90,-38,186,75,1,paintTender);
    stamp(c,tenderSkin);
    if(active)light(c,72,0,23+4*Math.sin(time*3+i),true);
    c.restore();
  }
}

// Evaluate the flight plan independently of the observer's bearing. Only the
// choice of berth changes for portrait screens.
export function fleetAt(u:number,time:number,aspect:number,nearMoon:boolean){
  const ships:Craft[]=[];
  const narrow=ease((1.26-aspect)/.71);
  if(u<.49)convoy(u,narrow,ships);
  if(u<.64)ships.push(liner(u,narrow));
  if(nearMoon)lunarTraffic(time,ships);
  if(u>crossing)approach(u,narrow,ships);
  return ships;
}

export class OrbitalFleet{
  private contacts:Contact[]=[];
  private turns=new Map<number,Maneuver>();
  private carrier=new Carrier();
  private handle:Handle|null=null;
  private offsets=new Map<number,Displacement>();
  private limit=100;

  private contact(p:Point){
    let hit:Contact|undefined,nearest=Infinity;
    for(const ship of this.contacts){
      const {length,behind}=ship;
      if(behind&&Math.hypot(p.x-behind.x,p.y-behind.y)<behind.r)continue;
      const gap=gapTo(p,{x:ship.x-ship.bow.x*.41,y:ship.y-ship.bow.y*.41},
        {x:ship.x+ship.bow.x*.52,y:ship.y+ship.bow.y*.52});
      const sail=ship.spars?.some(s=>gapTo(p,s.root,s.tip)<s.r+4);
      if((sail||gap<Math.max(15,length*.16))&&gap<nearest){hit=ship;nearest=gap;}
    }
    return hit;
  }

  hover(p:Point):boolean{
    return this.carrier.hit(p)||!!this.contact(p);
  }

  grab(p:Point,time:number):boolean{
    this.release(time);
    const id=this.carrier.hit(p)?4:this.contact(p)?.id;
    if(id===undefined)return false;
    // Remember where on the silhouette we pressed, including a sail tip.
    // Merely arming a grab must leave a normal tap completely untouched.
    const offset=this.offsets.get(id);
    const {x,y}=offset?this.displacement(offset,time):{x:0,y:0};
    // Undo the soft limit before a re-grab so the first movement is continuous.
    const scale=this.limit/Math.sqrt(Math.max(1,this.limit*this.limit-x*x-y*y));
    this.handle={id,press:{...p},start:{x:x*scale,y:y*scale},limit:this.limit};
    return true;
  }

  drag(p:Point,_time:number){
    const grip=this.handle;
    if(!grip)return;
    const {id,start,press,limit}=grip;
    const dx=p.x-press.x,dy=p.y-press.y;
    if(!dx&&!dy&&!this.offsets.has(id))return;
    // Give short pulls a near one-to-one response. Resistance only builds
    // near the edge of the lane, even if the pointer leaves the viewport.
    const x=start.x+dx,y=start.y+dy;
    const scale=limit/Math.hypot(limit,x,y);
    this.offsets.set(id,{x:x*scale,y:y*scale,limit,released:Infinity});
  }

  release(time:number,immediate=false){
    if(!this.handle)return;
    const offset=this.offsets.get(this.handle.id);
    if(immediate)this.offsets.delete(this.handle.id);
    else if(offset&&offset.released===Infinity)offset.released=time;
    this.handle=null;
  }

  private displacement(offset:Displacement,time:number){
    const t=Math.max(0,time-offset.released);
    if(!t)return offset;
    // Damped return with a small cross-track arc and one soft overshoot.
    const decay=Math.exp(-5*t);
    const coast=decay*(Math.cos(4*t)+1.25*Math.sin(4*t));
    const bend=decay*7.4*t*t;
    return {x:offset.x*coast-offset.y*bend,y:offset.y*coast+offset.x*bend};
  }

  private tow(ship:Craft,reach:Reach,offset:Displacement){
    const t=Math.max(0,reach.time-offset.released);
    const {x,y}=this.displacement(offset,reach.time);
    const p=reach.project(ship.origin);
    if(p.z<=0)return;
    // Transport the entire ship at its actual depth. All drives, sail tips,
    // launch bays and their hit geometry share the resulting pose.
    const shifted=reach.unproject({x:p.x+x,y:p.y+y},p.z);
    const lateral=advance(shifted,ship.origin,-1);
    const gain=reach.scale(ship.origin)/offset.limit;
    const {bow,mast}=ship;
    const beam=cross(bow,mast);
    const pitch=.23*gain*(lateral.x*mast.x+lateral.y*mast.y+lateral.z*mast.z);
    const yaw=.18*gain*(lateral.x*beam.x+lateral.y*beam.y+lateral.z*beam.z);
    const roll=(.37*x-.17*y)/offset.limit*Math.cos(t*6.1);
    ship.origin=shifted;
    ship.bow=rotate(rotate(bow,mast,pitch),beam,yaw);
    const down=rotate(mast,bow,-pitch);
    ship.mast=rotate(down,cross(ship.bow,down),roll);
    ship.bank+=roll;
  }

  poke(p:Point,time:number):boolean{
    if(this.carrier.poke(p,time))return true;
    const hit=this.contact(p);
    if(!hit)return false;
    for(const ship of this.contacts){
      const dx=ship.x-hit.x,dy=ship.y-hit.y,d=Math.hypot(dx,dy);
      const primary=hit===ship;
      if(!primary&&d>Math.max(175,hit.length*1.32,ship.length*1.32))continue;
      const side=primary?(p.y>hit.y?-1:1):Math.sign(dy*Math.cos(ship.angle)-dx*Math.sin(ship.angle))||1;
      this.turns.set(ship.id,{start:time+(primary?0:.11+d*.001),side,strength:primary?1:.68});
    }
    return true;
  }

  draw(c:Context,w:number,h:number,reach:Reach,bodies:readonly Body[],hand:Point|null){
    const {u,time}=reach;
    this.limit=Math.min(190,Math.min(w,h)*.21);
    this.contacts.length=0;
    this.carrier.clear();
    const ships=fleetAt(u,time,w/h,bodies.some(body=>body.kind==='moon'));
    if(this.offsets.size){
      this.offsets.forEach((offset,id)=>{
        if(time-offset.released>=1.65)this.offsets.delete(id);
      });
      for(const ship of ships){
        const offset=this.offsets.get(ship.id);
        if(offset)this.tow(ship,reach,offset);
      }
    }

    // The view changes depth order as we pull alongside the two escorts.
    const visible=ships.map(ship=>({ship,depth:reach.camera(ship.origin).z}))
      .filter(({depth})=>depth>0).sort((a,b)=>b.depth-a.depth);
    for(const {ship,depth} of visible){
      const {id,length,bow,mast}=ship;
      const primary=id===1,liner=id===4;
      const turn=this.turns.get(id);
      const age=turn?time-turn.start:-1;
      const arc=turn?turn.strength*turn.side*envelope(age,0,.52,.68,2.26):0;
      const boost=turn?turn.strength*envelope(age,0,.085,.25,1.35):0;
      const origin=arc?advance(ship.origin,mast,arc*Math.min(.71,.21+length*.28)):ship.origin;
      const steering=arc*.27*Math.cos(age*2.24);
      const heading=arc?rotate(bow,mast,steering):bow;
      const upright=arc?rotate(mast,bow,-steering):mast;
      const position=reach.project(origin);
      if(position.z<=0)continue;
      const size=length*position.scale;
      const radius=size*(liner?.8:1.13);
      if(position.x+radius<0||position.x-radius>w||position.y+radius<0||position.y-radius>h)continue;
      // On the far side of the gate the drive glow resolves before the hull.
      const outbound=id>=20?envelope(u,crossing,.775,.796,.85):0;
      const distanceFade=id>=20?ease((56-depth)/24)*ease((u-crossing)/.023):ease((40-depth)/22);
      const alpha=ease((size-3)/12)*distanceFade;
      if(alpha<.005)continue;
      const behind=bodies.find(body=>{
        if(Math.hypot(position.x-body.x,position.y-body.y)>body.r+radius)return false;
        // The tangent plane at the apparent limb separates the visible
        // near-side night flights from traffic passing behind the sphere.
        const world=worlds[body.kind];
        const toEye=advance(reach.eye,world,-1),toShip=advance(origin,world,-1);
        return toEye.x*toShip.x+toEye.y*toShip.y+toEye.z*toShip.z<world.radius*world.radius;
      });
      if(behind&&Math.hypot(position.x-behind.x,position.y-behind.y)<behind.r-radius)continue;
      const hull=projectHull(reach,origin,heading,upright,length,position);
      const {x,y}=hull;
      c.save();
      c.globalAlpha*=alpha;
      if(behind){
        c.beginPath();c.rect(0,0,w,h);
        c.moveTo(behind.x+behind.r,behind.y);c.arc(behind.x,behind.y,behind.r,0,tau);
        c.clip('evenodd');
      }
      if(liner){
        this.carrier.draw(c,reach,ship,hull,behind);
      }else{
        const angle=Math.atan2(hull.bow.y,hull.bow.x);
        const bank=ship.bank+arc*.48;
        const spars:Spar[]|undefined=primary?[]:undefined;
        if(alpha>.18&&size>7)this.contacts.push({...hull,id,angle,spars,length:size,behind});
        const proximity=hand?ease(1-Math.hypot(hand.x*w-x,hand.y*h-y)/(55+size*.55)):0;
        const thrust=.9+.032*Math.sin(time*4+id)+.14*proximity+boost*.67+outbound*3.1;
        const rig=frameOf(reach,origin,heading,upright,length,200);
        if(spars)cruiser(c,rig,bank,thrust,time,spars);
        else shuttle(c,id,hull,rig,bank,thrust,reach.compact);
      }
      c.restore();
    }
  }
}
