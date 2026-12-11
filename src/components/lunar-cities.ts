import {ports} from './cities';
import {sequence,sunlight} from './lunar-relief';
import {faceRadius} from './elevation';

type Context=CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D;
type Light={dx:number;dy:number;rim:string;roof:string;wall:string;glass:string;shadow:string};
const tau=Math.PI*2;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));

// Raised slabs have an apron, a cast shadow, an exposed wall and a thin
// sunward edge. The same materials run through every settlement.
function block(c:Context,l:Light,x:number,y:number,w:number,h:number,rise=4){
  c.fillStyle=l.shadow;c.fillRect(x+l.dx*rise,y+l.dy*rise,w,h);
  c.fillStyle='#101a2c';c.fillRect(x-1.6,y-1.6,w+3.2,h+3.2);
  c.fillStyle=l.wall;c.fillRect(x,y,w,h);
  c.fillStyle=l.roof;c.fillRect(x,y,w,h*.69);
  c.fillStyle=l.rim;c.fillRect(x,l.dy>0?y:y+h-2,w,2);
  c.fillStyle=l.glass;c.fillRect(x+2,y+h*.73,w*.57,1.65);
}

// A sliver of the floor is left visible between the rail and the retaining
// wall. The outside track carries short, separated tram carriages.
function tram(c:Context,l:Light,r:number,start:number,end:number){
  c.save();c.translate(0,r);
  const a=start-tau*.25,b=end-tau*.25;
  c.beginPath();c.arc(l.dx*2.5,l.dy*2.5,r,a,b);
  c.lineWidth=7;c.strokeStyle=l.shadow;c.stroke();
  c.beginPath();c.arc(0,0,r,a,b);
  c.lineWidth=5.8;c.strokeStyle='#162131';c.stroke();
  c.lineWidth=2.8;c.strokeStyle=l.wall;c.stroke();
  c.beginPath();c.arc(0,0,r-1.6,a,b);
  c.lineWidth=1.35;c.strokeStyle=l.rim;c.stroke();
  for(const t of [.09,.16,.74]){
    const k=a+(b-a)*t;
    c.beginPath();c.arc(0,0,r+1,k,k+8/r);
    c.lineWidth=3.8;c.strokeStyle=l.glass;c.stroke();
  }
  c.restore();
}

function dome(c:Context,l:Light,x:number,y:number,r:number){
  c.beginPath();c.arc(x+l.dx*r*.39,y+l.dy*r*.39,r*1.1,0,tau);
  c.fillStyle=l.shadow;c.fill();
  const roof=c.createRadialGradient(x-l.dx*r*.16,y-l.dy*r*.16,0,x,y,r);
  roof.addColorStop(0,l.rim);roof.addColorStop(.36,l.roof);
  roof.addColorStop(.78,l.wall);roof.addColorStop(1,'#182237');
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=roof;c.fill();
  c.strokeStyle='#11192a';c.lineWidth=2.6;c.stroke();
  c.beginPath();c.arc(x,y,r*.83,.19,2.37);
  c.lineWidth=1.9;c.strokeStyle=l.glass;c.stroke();
}

// Blue cells sit on individual racks, with a maintenance gap between banks.
function collectors(c:Context,l:Light,x:number,y:number,rows:number,length:number){
  c.save();c.translate(x,y);
  for(let i=0;i<rows;i++){
    const w=length-(i%3)*4;
    c.fillStyle=l.shadow;c.fillRect(l.dx*3,l.dy*3,w+1,10);
    c.fillStyle='#111c34';c.fillRect(0,0,w,10);
    c.fillStyle='#355484';c.fillRect(1,1,w-2,6);
    c.fillStyle=l.rim;c.fillRect(0,0,w,1.4);
    c.fillStyle='#91bdd2';
    for(let k=9;k<w;k+=9)c.fillRect(k,1,1.2,7);
    c.translate(0,14);
  }
  c.restore();
}

// Leave the underlying rock visible through the excavated shelf. Its long
// side follows the rim, carrying spoil and machinery down to a service yard.
function earthworks(c:Context,l:Light,rand:()=>number,day:boolean){
  const sign=rand()>.5?1:-1,length=104+rand()*39,angle=.88+rand()*.55;
  const endX=sign*length*Math.sin(angle),endY=length*(1-Math.cos(angle));
  const edge:number[][]=[];
  for(let i=0;i<34;i++){
    const a=i*tau/34,span=.83+.22*rand();
    const x=Math.cos(a)*span*94,y=Math.sin(a)*span*55;
    edge.push([x,y+x*x*.0024]);
  }
  c.save();
  c.beginPath();
  for(const [x,y] of edge)c.lineTo(x,y);
  c.closePath();
  c.fillStyle=day?'#39374655':'#46516a48';c.fill();
  c.clip();
  // Benches cut through different strata. Stagger the edges so that the
  // dark inner cut catches light only in short sections.
  for(let i=0;i<19;i++){
    const x=(rand()-.5)*172,y=(rand()-.5)*100;
    c.fillStyle=i%2?'#080e1f48':'#bca99138';
    c.fillRect(x,y,15+rand()*37,1.5+rand()*5);
  }
  c.strokeStyle=l.shadow;c.lineWidth=9;c.stroke();
  c.strokeStyle=day?'#e4d7be88':'#96a9b955';c.lineWidth=3;c.stroke();
  c.restore();
  c.beginPath();c.moveTo(sign*39,9);
  c.quadraticCurveTo(sign*length*.81,12,endX,endY);
  c.lineWidth=6;c.strokeStyle=l.shadow;c.stroke();
  c.lineWidth=2.1;c.strokeStyle=day?'#a19788':'#786852';c.stroke();
  // Narrow sheds and tank farms break the outline of the main footprint.
  for(let i=0;i<6;i++){
    const x=endX+(rand()-.5)*34,y=endY+(rand()-.5)*28;
    block(c,l,x,y,4+rand()*9,5+rand()*6,3);
  }
  for(let j=0;j<3;j++){
    const x=-sign*(55+12*j);
    block(c,l,x,22+5*j,8,14+rand()*12);
  }
}

function observatory(c:Context,l:Light){
  tram(c,l,89,-1.09,.94);
  collectors(c,l,20,-27,3,38);
  block(c,l,-12,-9,33,16);
  block(c,l,31,12,27,10);
  dome(c,l,14,20,10);
  // A stepped reflector dug into the basalt, with the receiver suspended
  // above its blue-grey bowl. The dark wall is on the incident-light side.
  const x=-31,y=-5,r=30;
  c.beginPath();c.arc(x+l.dx*7,y+l.dy*7,r+5,0,tau);
  c.fillStyle=l.shadow;c.fill();
  const dish=c.createLinearGradient(x-l.dx*r,y-l.dy*r,x+l.dx*r,y+l.dy*r);
  dish.addColorStop(0,'#0f1b31');dish.addColorStop(.42,'#355875');
  dish.addColorStop(.64,'#8faebd');dish.addColorStop(1,l.rim);
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=dish;c.fill();
  c.strokeStyle='#16253c';c.lineWidth=9;c.stroke();
  c.strokeStyle=l.rim;c.lineWidth=3.8;c.stroke();
  c.beginPath();c.arc(x,y,r*.7,0,tau);
  c.strokeStyle='#1c345b98';c.lineWidth=1.6;c.stroke();
  for(const a of [.4,2.5,4.63]){
    c.beginPath();c.moveTo(x+r*Math.cos(a),y+r*Math.sin(a));c.lineTo(x+5,y-6);
    c.strokeStyle=l.roof;c.lineWidth=2;c.stroke();
  }
  c.fillStyle='#122336';c.fillRect(x+1,y-10,8,8);
  c.fillStyle=l.glass;c.fillRect(x+2,y-10,6,4);
}

function terraces(c:Context,l:Light,rand:()=>number){
  const r=68+20*rand();
  tram(c,l,r,-1.44,1.15);
  c.save();c.translate(0,r);
  // Cut stepped housing into part of the rim. The floor stays open.
  for(let j=0;j<3;j++){
    const radius=r+10+j*12,start=-2.43+.32*rand(),end=-.83-.26*j;
    c.beginPath();c.arc(l.dx*5,l.dy*5,radius,start,end);
    c.strokeStyle=l.shadow;c.lineWidth=12;c.stroke();
    c.beginPath();c.arc(0,0,radius,start,end);
    c.strokeStyle='#111d31';c.lineWidth=12;c.stroke();
    c.strokeStyle=j===1?l.wall:l.roof;c.lineWidth=7;c.stroke();
    for(let a=start+.04;a<end-.08;a+=.135){
      c.beginPath();c.arc(0,0,radius+3,a,a+.073);
      c.lineWidth=2.5;c.strokeStyle=l.glass;c.stroke();
    }
  }
  c.restore();
  dome(c,l,-22,23,14);dome(c,l,-2,20,9);
  block(c,l,-72,31,20,11);block(c,l,39,17,27,14);
  collectors(c,l,16,36,2,31);
}

function quay(c:Context,l:Light,rand:()=>number){
  // A recessed freight apron with staggered piers and overhead gantries.
  tram(c,l,118,-.98,.76);
  c.fillStyle=l.shadow;c.fillRect(-65+l.dx*6,-18+l.dy*6,111,38);
  c.fillStyle='#172338';c.fillRect(-65,-18,111,38);
  c.fillStyle=l.wall;c.fillRect(-61,-13,103,28);
  c.fillStyle='#263044';c.fillRect(-58,-9,98,17);
  const piers=3+Math.floor(3*rand());
  for(let i=0;i<piers;i++){
    const x=-59+i*76/(piers-1),depth=12+rand()*18;
    block(c,l,x,-depth-9,12,depth,5);
    block(c,l,x+3,11,14,8,2);
    c.fillStyle=l.glass;c.fillRect(x+2,-6,8,2.4);
  }
  for(const x of [-32,9]){
    c.fillStyle=l.shadow;c.fillRect(x+l.dx*10,-18+l.dy*10,6,41);
    c.fillStyle='#79472d';c.fillRect(x,-18,6,41);
    c.fillStyle='#f8bb72';c.fillRect(x,-18,3.4,41);
  }
  block(c,l,40,-17,24,27,8);dome(c,l,55,-24,13);
  dome(c,l,-33,36,11);dome(c,l,-15,33,6);
}

function array(c:Context,l:Light,rand:()=>number){
  tram(c,l,92,-1.15,1.01);
  collectors(c,l,-69,-26,3,48);
  collectors(c,l,-11,-43,3,39);
  collectors(c,l,34,-28,2,27);
  block(c,l,-16,-3,42,15);block(c,l,-8,13,19,17);
  dome(c,l,39,15,10+rand()*6);dome(c,l,-42,26,11);
}

// Hand-place the main buildings along the basin edges. Angles are relative
// to each site's east direction, not screen space. Small stations share
// the construction vocabulary but leave most of the Moon untouched.
const landmarks:Record<number,[typeof terraces,number]>={
  0:[observatory,-.29],1:[terraces,-.38],2:[array,.32],3:[quay,-.57],
  4:[terraces,.51],6:[quay,.17],8:[array,-1.27],10:[terraces,.65],
  12:[quay,.21],14:[array,-.91],15:[observatory,.85],17:[terraces,-.96],
  21:[observatory,.59],22:[quay,-.53]
};

function districts(c:Context,side:number){
  for(let index=0;index<ports.moon.length;index++){
    const {x,y,z,size}=ports.moon[index];
    const depth=z??Math.sqrt(1-x*x-y*y);
    if(side*depth<-.2*size)continue;
    const rand=sequence(312+index*11073),main=landmarks[index];
    const angle=main?main[1]:rand()*tau,cs=Math.cos(angle),sn=Math.sin(angle);
    const h=Math.hypot(x,depth),k=Math.sqrt(1+side*depth);
    const ex=depth/h,ez=-x/h,sx=-x*y/h,sy=h,sz=-depth*y/h;
    const sun=sunlight(x,y,depth),day=sun>.04;
    const e=sunlight(ex,0,ez),s=sunlight(sx,sy,sz);
    const cast=day?Math.min(2.4,1/(sun+.08)):1.1;
    const light:Light={
      dx:-(e*cs+s*sn)*cast,dy:(e*sn-s*cs)*cast,
      roof:day?'#b4c1ca':'#68829a',wall:day?'#485970':'#314058',
      rim:day?'#fff8dc':'#bbd4dc',glass:day?'#d2f7ff':'#ffc577',
      shadow:day?'#050e21b8':'#020717bf'
    };
    // Project the local tangent plane into the same Lambert face as the
    // geology. Cast lengths grow at grazing incidence near the terminator.
    const span=main?.00138*(.72+.28*clamp((size-.57)*3.7)):.00108;
    const unit=span*Math.sqrt(size)/k;
    const east=side*ez/(2*k*k),south=side*sz/(2*k*k);
    c.save();
    c.transform((ex-x*east)*unit,-y*east*unit,(sx-x*south)*unit,(sy-y*south)*unit,x/k,y/k);
    c.rotate(angle);
    if(main){
      earthworks(c,light,rand,day);
      main[0](c,light,rand);
    }
    else{
      const n=2+Math.floor(rand()*3);
      for(let i=0;i<n;i++)block(c,light,i*16-26,-8-rand()*11,12,16+rand()*14);
      if(index%2)collectors(c,light,-25,14,2,35);
      else dome(c,light,12,15,12);
    }
    c.restore();
  }
}

export function paintLunarCities(c:Context){
  const size=c.canvas.height;
  if(size<512)return;
  for(let face=0;face<2;face++){
    c.save();
    c.translate(size*(face+.5),size*.5);c.scale(size*faceRadius,size*faceRadius);
    c.beginPath();c.arc(0,0,1.01,0,tau);c.clip();
    districts(c,face?-1:1);
    c.restore();
  }
}
