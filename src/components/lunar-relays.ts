import {moon,type Point,type Reach,type Vector} from './reach';
import {mount,plate,type Plate} from './lunar-port';

type Context=CanvasRenderingContext2D;
const tau=Math.PI*2;
const dot=(a:Vector,b:Vector)=>a.x*b.x+a.y*b.y+a.z*b.z;
const add=(a:Point,b:Point,n:number)=>({x:a.x+n*b.x,y:a.y+n*b.y});
const mul=(p:Point,n:number)=>({x:p.x*n,y:p.y*n});

// The two spacecraft fly in fixed planes in the same frame as the passenger
// route. The low polar orbiter crosses the disc, the higher one passes close
// above the outgoing lane. A drag changes only the anomaly along this orbit.
function orbit(u:Vector,tangent:Vector){
  const radius=Math.sqrt(dot(u,u)),k=dot(u,tangent)/(radius*radius);
  const v={x:tangent.x-k*u.x,y:tangent.y-k*u.y,z:tangent.z-k*u.z};
  const scale=radius/Math.sqrt(dot(v,v));
  v.x*=scale;v.y*=scale;v.z*=scale;
  const axis={x:(u.y*v.z-u.z*v.y)/(radius*radius),y:(u.z*v.x-u.x*v.z)/(radius*radius),
    z:(u.x*v.y-u.y*v.x)/(radius*radius)};
  function position(a:number){
    const x=Math.cos(a),y=Math.sin(a);
    return {x:moon.x+u.x*x+v.x*y,y:moon.y+u.y*x+v.y*y,z:moon.z+u.z*x+v.z*y};
  }
  return {radius,axis,position};
}
export const lunarOrbits=[
  orbit({x:6.38,y:-3.12,z:-2.7},{x:.41,y:-.014,z:1}),
  orbit({x:3.45,y:.65,z:-6.19},{x:.35,y:-.91,z:0})
];

const brass='#dcab69',ivory='#fff4d5',ink='#101633';
function rim(c:Context,r:number,w:number,color:string){
  c.beginPath();c.arc(0,0,r,0,tau);c.lineWidth=w;c.strokeStyle=color;c.stroke();
}

// Only the static folded cell sheets, optics and spacecraft bus are cached.
// They are mounted on independent projected axes in the flyby.
export function lunarHardware(){
  const wing=plate(60,26,c=>{
    c.fillStyle=ink;c.fillRect(0,10,57,6);c.fillStyle=brass;c.fillRect(0,11,57,2);
    for(let j=0;j<4;j++){
      const x=6+13*j,y=j===3?4:1,h=26-2*y;
      c.fillStyle=ink;c.fillRect(x,y,12,h);
      const foil=c.createLinearGradient(x+3,y,x+9,y+h);
      foil.addColorStop(0,'#80c9e6');foil.addColorStop(.18,'#294786');
      foil.addColorStop(.49,'#111e4c');foil.addColorStop(.8,'#366d99');foil.addColorStop(1,'#214772');
      c.fillStyle=foil;c.fillRect(x+.8,y+1,10.4,h-2);
      c.strokeStyle=j%2?brass:ivory;c.lineWidth=.86;c.strokeRect(x,y,12,h);
      c.fillStyle='#b3e3eb98';
      for(let i=1;i<7;i++)c.fillRect(x+.7,y+h*i/7,10.6,.56);
      c.fillStyle='#a6e5ff';c.fillRect(x+6,y,.6,h);
      c.fillStyle=brass;c.fillRect(x-2,11,3,4);
    }
    c.fillStyle=ivory;c.fillRect(3,7,1,12);c.fillRect(57,8,1.3,10);
  });
  const bus=plate(32,72,c=>{
    c.translate(16,35);
    const metal=c.createLinearGradient(-13,0,12,0);
    for(const [t,color] of [[0,'#303852'],[.2,'#a5aac9'],[.38,ivory],[.48,'#eff6f8'],
      [.54,'#acb9d4'],[.8,'#485279'],[1,ink]] as const)metal.addColorStop(t,color);
    c.fillStyle=ink;c.fillRect(-11,-17,22,44);c.fillRect(-15,-6,30,15);
    c.fillStyle=metal;c.fillRect(-10,-16,20,42);c.fillRect(-14,-6,28,12);
    c.fillStyle=brass;c.fillRect(-12,-12,24,3);c.fillRect(-11,21,22,3);
    c.fillStyle=ink;c.fillRect(-10,7,20,7);
    for(let i=-8;i<=8;i+=3){c.fillStyle=i%2?ivory:'#85d8ff';c.fillRect(i,8,1.6,4);}
    c.fillStyle=metal;c.fillRect(-7,26,14,6);
    c.strokeStyle=brass;c.lineWidth=1.3;
    for(const sign of [-1,1]){
      c.beginPath();c.moveTo(sign*10,-11);c.lineTo(sign*5,-29);c.lineTo(0,-12);c.stroke();
      c.fillStyle=ivory;c.fillRect(sign*13,-15,1,15);
    }
    c.fillStyle=brass;c.fillRect(-6,-30,12,2);c.fillRect(-.65,-34,1.3,20);
  });
  const iris=plate(34,34,c=>{
    c.translate(17,17);
    const glass=c.createRadialGradient(-6,-7,0,0,0,16);
    glass.addColorStop(0,'#f7ffff');glass.addColorStop(.18,'#70d6ff');glass.addColorStop(.5,'#335a96');
    glass.addColorStop(.7,'#1a2757');glass.addColorStop(1,ink);
    c.fillStyle=glass;c.beginPath();c.arc(0,0,16,0,tau);c.fill();
    rim(c,15,2.1,ivory);rim(c,12,2,brass);rim(c,8,.68,'#cce9ff');
    c.fillStyle=ink;c.beginPath();c.arc(0,0,3,0,tau);c.fill();
  });
  const leaf=plate(56,44,c=>{
    c.translate(0,22);
    c.beginPath();c.moveTo(4,0);c.lineTo(27,-20);c.lineTo(49,-15);
    c.lineTo(55,1);c.lineTo(40,16);c.lineTo(20,14);c.closePath();
    const gold=c.createLinearGradient(19,-20,37,16);
    gold.addColorStop(0,ivory);gold.addColorStop(.24,'#c38444');gold.addColorStop(.5,'#713943');
    gold.addColorStop(.68,'#c57342');gold.addColorStop(1,'#ffd5a4');
    c.fillStyle=gold;c.fill();c.lineWidth=1.6;c.strokeStyle='#fff0b5';c.stroke();c.clip();
    for(let i=-4;i<=4;i++){
      c.beginPath();c.moveTo(4,0);c.lineTo(56,i*7);
      c.lineWidth=i%2?.8:1.4;c.strokeStyle=i%2?'#613941':ivory;c.stroke();
    }
    for(let j=1;j<6;j++)rim(c,9*j,.75,'#ffd585');
  });
  return {wing,bus,iris,leaf};
}

function fit(c:Context,sheet:Plate,p:Point,u:Point,v:Point,small:boolean){
  mount(c,sheet,add(add(p,u,-sheet.width/2),v,-sheet.height/2),u,v,small);
}

// Differential of the flight's stereographic lens at the actual spacecraft.
// Solar panels shorten to thin edges while the objective turns into view.
export function drawLunarRelay(c:Context,art:ReturnType<typeof lunarHardware>,index:number,
  reach:Reach,position:Vector,angle:number,small:boolean,signal:number){
  const orbit=lunarOrbits[index];
  const q=reach.camera(position),d=Math.sqrt(dot(q,q));
  const local=(axis:Vector)=>{
    const x=dot(axis,reach.right),y=dot(axis,reach.down),z=dot(axis,reach.forward);
    const k=((x*q.x+y*q.y+z*q.z)/d+z)/(d+q.z);
    return {x:x-q.x*k,y:y-q.y*k};
  };
  const normal=(p:Vector)=>local({x:(p.x-moon.x)/orbit.radius,y:(p.y-moon.y)/orbit.radius,z:(p.z-moon.z)/orbit.radius});
  const radial=normal(position),tangent=normal(orbit.position(angle+Math.PI*.5)),pole=local(orbit.axis);
  const center={x:0,y:0};
  if(index===0){
    const boom=add(mul(pole,.87),tangent,-.493);
    const hinge=add(mul(tangent,.87),pole,.493);
    const tilt=add(mul(radial,.965),hinge,.262);
    for(const sign of [-1,1]){
      const side=mul(boom,sign);
      mount(c,art.wing,add(mul(side,7),tilt,-13),side,tilt,small);
    }
    // The optical tube points down at the surface. Its brass rim and
    // recessed blue lens sit forward of the white pressure casing.
    fit(c,art.bus,center,boom,radial,small);
    const nose=mul(radial,19);
    const face=add(mul(hinge,.78),radial,.35);
    fit(c,art.iris,nose,boom,face,small);
    return nose;
  }
  const mast=add(mul(pole,.82),tangent,.572);
  const cross=add(mul(tangent,.82),pole,-.572);
  // Three overlapping, ribbed gold reflectors surround the polar mapper.
  for(let i=0;i<3;i++){
    const a=i*tau/3;
    const u=add(mul(mast,Math.cos(a)),cross,Math.sin(a));
    const v=add(mul(cross,Math.cos(a)),mast,-Math.sin(a));
    mount(c,art.leaf,add(mul(u,4+signal*3),v,-22),u,v,small);
  }
  fit(c,art.bus,center,mul(mast,.78),mul(cross,.76),small);
  const hub=mul(radial,12);
  fit(c,art.iris,hub,mast,cross,small);
  return hub;
}
