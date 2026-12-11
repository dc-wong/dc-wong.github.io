import type {World} from './terrain';
import {faceRadius} from './elevation';

type Paint = CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D;
export type Town = {x:number;y:number;z?:number;size:number};
const tau = Math.PI*2;
const rad = Math.PI/180;
const tilt = -18*rad;

// The plate faces the Americas. North is at the top before the camera rolls.
function site(lon:number,lat:number,size:number):Town {
  const a=(lon+85)*rad, b=lat*rad;
  return {
    x:Math.sin(a)*Math.cos(b),
    y:Math.sin(tilt)*Math.cos(a)*Math.cos(b)-Math.cos(tilt)*Math.sin(b),
    z:Math.cos(tilt)*Math.cos(a)*Math.cos(b)+Math.sin(tilt)*Math.sin(b),
    size
  };
}

// Invert the survey's −59° inclination and −11° roll. Site coordinates
// stay on the same plate as the MOLA ridges, including the rear face.
function martian(lon:number,lat:number,size:number):Town{
  const a=(lon-268)*rad,b=lat*rad,tilt=-59*rad,roll=-11*rad;
  const east=Math.sin(a)*Math.cos(b),mid=Math.cos(a)*Math.cos(b);
  const south=Math.sin(tilt)*mid-Math.cos(tilt)*Math.sin(b);
  return {
    x:east*Math.cos(roll)-south*Math.sin(roll),
    y:east*Math.sin(roll)+south*Math.cos(roll),
    z:Math.cos(tilt)*mid+Math.sin(tilt)*Math.sin(b),size
  };
}

function forward(x:number,y:number,size:number):Town{
  return {x,y,z:Math.sqrt(1-x*x-y*y),size};
}

export const lifts = {
  earth:site(-104.9,39.75,.47), // Denver, east of the Front Range
  mars:forward(.37,-.747,.58)
};

const madrid=site(-3.7,40.42,.83),athens=site(23.7,37.98,.61),seoul=site(126.98,37.57,.88);
const earth = [
  site(-87.63,41.88,1),site(-83,42.3,.22),site(-93.3,45,.33),site(-79.4,43.65,.36),
  site(-96.8,32.7,.55),site(-90.2,38.6,.24),site(-95.3,29.7,.41),site(-112,33.4,.34),
  site(-118.25,34,.7),site(-122.4,37.78,.48),site(-122.3,47.6,.45),site(-114.1,51,.28),
  lifts.earth,site(-99,19.4,.61),site(-97,49.9,.27),site(-84.4,33.7,.37),
  site(-74,40.7,.61),site(-71.1,42.4,.25),site(-77,38.9,.26),site(-80.2,25.8,.34),
  site(-73.5,45.5,.32),site(-123,49.25,.23),site(-157.9,21.3,.31),site(-149.9,61.2,.24),
  site(-72.6,18.55,.2),site(-66.1,18.46,.29),site(-90.5,14.6,.37),site(-75.5,6.2,.41),
  site(-46.6,-23.5,.56),site(-58.4,-34.6,.41),site(-77,-12,.29),site(-82.4,23.1,.26),
  site(-70.7,-33.5,.32),site(-43.2,-22.9,.38),site(-38.5,-13,.21),site(-78.5,-.2,.24),
  // Mediterranean and North Sea ports, Nile and Gulf trade corridors.
  site(-.1,51.51,.62),site(2.35,48.86,.46),site(4.47,51.92,.38),site(13.4,52.52,.31),
  madrid,site(12.5,41.9,.31),athens,site(28.98,41,.51),
  site(37.6,55.75,.43),site(18.1,59.33,.23),site(24.94,60.17,.2),site(-9.14,38.72,.22),
  site(31.24,30.04,.59),site(-7.6,33.57,.29),site(3.39,6.45,.56),site(15.3,-4.32,.39),
  site(36.82,-1.29,.39),site(28.04,-26.2,.39),site(18.42,-33.92,.3),site(38.76,9.03,.24),
  site(55.3,25.27,.4),site(51.39,35.69,.29),site(67,24.86,.31),site(72.88,19.08,.48),
  site(77.21,28.61,.57),site(77.6,12.97,.42),site(88.36,22.57,.44),site(90.41,23.81,.37),
  // Pacific Rim and inland growth along the Yangtze.
  site(104.07,30.67,.86),site(106.55,29.56,.33),site(114.31,30.59,.39),site(118.8,32.06,.35),
  site(121.47,31.23,.87),site(116.41,39.9,.62),site(113.26,23.13,.6),site(114.17,22.32,.41),
  site(121.56,25.03,.33),seoul,site(135.5,34.69,.44),site(139.69,35.68,.76),
  site(141.35,43.06,.21),site(100.5,13.76,.39),site(106.7,10.82,.36),site(120.98,14.6,.39),
  site(103.82,1.35,.57),site(106.85,-6.21,.44),site(151.21,-33.87,.43),site(144.96,-37.81,.36),
  site(115.86,-31.95,.26),site(153.03,-27.47,.26),site(174.76,-36.85,.23)
];

// The first settlement is the terminus of the arriving light trails.
const tharsis:Town[] = [
  [.113,-.818,1.12],[-.123,-.748,.53],[-.215,-.87,.28],[-.315,-.716,.52],
  [-.51,-.653,.28],[-.025,-.94,.31],[.176,-.934,.28],
  [.252,-.644,.81],[.035,-.577,.4],[-.433,-.482,.61],[-.285,-.38,.28],
  [.519,-.544,.4],[-.11,-.588,.28],[.49,-.235,.26],[-.13,.051,.31],
  [-.177,-.809,.25],[.049,-.884,.24],[.309,-.785,.21],[-.375,-.612,.25],
  [.213,-.855,.21],[.34,-.68,.28],[.433,-.615,.19],[-.371,-.754,.29]
].map(([x,y,size])=>forward(x,y,size)).concat(lifts.mars);

// Small, dispersed outposts on the high plateaus. The largest clusters
// sit at the rim of an impact basin and along the eastern escarpment.
const highlands:Town[]=[
  [.386,.638,.67],[.29,.693,.36],[.185,.762,.23],[.55,.521,.39],[.623,.641,.24],
  [.518,.113,.66],[.643,.067,.28],[.358,.015,.31],[.34,-.142,.32],[.746,-.428,.26],
  [.825,-.238,.42],[-.752,-.064,.55],[-.63,-.198,.24],[-.811,.116,.25],[-.793,.362,.32],
  [-.489,.52,.44],[-.264,.38,.29],[-.428,.612,.24],[-.529,.718,.32],[-.027,.266,.36],
  [-.31,-.095,.53],[-.43,-.13,.29],[-.48,-.043,.36],[.062,.153,.54],
  [.156,.061,.28],[-.037,.076,.34],[.165,.297,.32],[.419,.392,.3]
].map(([x,y,size])=>forward(x,y,size));

// Around the opposite hemisphere, the delta settlements follow the
// boundary of the MOLA lowlands. Smaller farms ring the volcanic islands.
const lowlands:Town[]=[
  [.305,.27,1.02],[.19,.48,.68],[.41,.135,.67],[.585,-.005,.55],[.71,-.17,.45],
  [.13,.62,.47],[.24,.421,.3],[.35,.18,.32],[.11,.79,.35],[-.203,.733,.49],
  [-.37,.685,.36],[-.525,.708,.26],[-.711,.336,.72],[-.766,.215,.34],[-.681,.422,.31],
  [-.79,.093,.37],[-.63,-.58,.38],[-.426,-.763,.55],[-.56,-.66,.26],[-.28,-.85,.32],
  [.755,.055,.26],[.428,.405,.44],[.414,.56,.28],[.654,.389,.29],[.511,.23,.31],
  [-.16,.828,.21],[-.012,.764,.32],[-.509,.791,.24],[-.626,.024,.25],[-.684,-.23,.34],
  [-.152,-.498,.37],[-.03,-.473,.21],[.651,-.291,.24],[.747,-.359,.33],[.789,-.445,.23],
  [-.221,-.681,.54],[-.499,-.629,.33],[.195,-.717,.67],[.242,-.81,.34],
  [.137,-.636,.45],[.353,-.786,.56],[-.082,-.864,.61],[-.135,-.797,.38],
  [-.681,-.587,.49],[-.72,-.442,.29]
].map(([x,y,size])=>({x,y,z:-Math.sqrt(1-x*x-y*y),size}));

const mars=tharsis.concat(lowlands,highlands);

// Listed eastward from Chicago and Tharsis for the flight handoff. The
// ground facilities sit at separate coastal, upland and basin sites.
const canaries=site(-16.25,28.46,.8),danube=site(19.04,47.5,.82);
const westernChina=earth[64],kushiro=site(144.38,42.98,.72);
const oceanPort=site(-167.4,29.1,.86);
const delta=martian(339,6.4,.84),hellas=martian(56,-23,.95);
const pavonis=martian(114,8.7,.7),elysium=martian(193,-14.6,.82);
export const terminals:Record<World,Town[]>={
  earth:[earth[0],canaries,danube,westernChina,kushiro,oceanPort],
  mars:[tharsis[0],delta,hellas,pavonis,elysium]
};
const casablanca=earth[49],mumbai=earth[59],honolulu=earth[22];
const valles=martian(5,12,.6),planum=martian(81,-12.5,.61);
const caldera=martian(157,-28,.72),ridge=martian(232,2.1,.57);
export const liftSites:Record<World,Town[]>={
  earth:[lifts.earth,casablanca,mumbai,seoul,honolulu],
  mars:[lifts.mars,valles,planum,caldera,ridge]
};

// Short, separated lines give the ports local catchments. Leave open
// countryside, water and desert between the different population centres.
const corridors:Record<World,Town[][]>={
  earth:[
    [site(-93.61,41.59,.27),site(-89.4,43.07,.24),earth[0],site(-86.16,39.77,.33)],
    [site(-101.83,35.22,.21),lifts.earth,site(-105.28,40.01,.2)],
    [earth[16],earth[17],site(-68.77,44.8,.25)],
    [earth[47],madrid,site(-.89,41.65,.32),site(2.17,41.39,.45)],
    [site(16.37,48.21,.34),danube,site(20.46,44.81,.32)],
    [casablanca,site(-6.84,34.02,.25),site(-5,34.04,.23)],
    [site(73.85,18.52,.31),mumbai,site(72.57,23.03,.37)],
    [westernChina,earth[65],site(106.71,26.58,.26)],
    [earth[69],site(123.43,41.81,.4),seoul,site(129.08,35.18,.31)],
    [earth[74],earth[75],site(140.87,38.27,.3)],
    [site(142.36,43.77,.21),kushiro],
    [earth[21],earth[10],site(-122.68,45.52,.3)],
    [earth[9],earth[8],site(-117.16,32.72,.36)]
  ],
  mars:[
    [martian(332,10,.31),delta,martian(342,1,.34)],
    [martian(349,-12,.31),martian(356,-9,.41)],
    [martian(317,-15,.52),martian(312,-19,.24)],
    [martian(10,16,.35),valles,martian(2,6,.26)],
    [martian(24,-8,.27),martian(28,-11,.75),martian(31,-17,.35)],
    [martian(53,-28,.37),hellas,martian(65,-19,.4)],
    [martian(74,-18,.3),planum,martian(83,-8,.34)],
    [martian(107,12,.36),pavonis,martian(118,4,.33)],
    [martian(134,-3,.59),martian(142,-5,.32)],
    [martian(159,-21,.36),caldera,martian(149,-32,.42)],
    [martian(164,15,.34),martian(168,10,.66),martian(174,9,.26)],
    [martian(187,-11,.37),elysium,martian(196,-22,.39),martian(201,-23,.28)],
    [martian(207,6,.43),martian(211,9,.57)],
    [martian(229,-3,.39),ridge,martian(238,5,.36)]
  ]
};

for(const kind of ['earth','mars'] as const){
  const cities=kind==='earth'?earth:mars;
  for(const route of [terminals[kind],liftSites[kind],...corridors[kind]]){
    for(const town of route)if(!cities.includes(town))cities.push(town);
  }
}

// Basin hubs are also the relays that answer a surface tap.
const lunarPorts:Town[]=[
  [79.5,9,.74],[98.75,21,.64],[118,20.5,.63],[137.5,20.75,.67],
  [147,-18,.87],[157,-27,.45],[172,-36,.69],[-168,-46,.52],
  [-156,23,.84],[-174,15,.59],[-137,45,.54],[-127,-29,.75],
  [-98,3,.53],[-76,-13,.63],[-51,-30,.53],[38,-35,.57],
  [64,-8,.66],[39,-11,.78],[-19,-14,.46],[107,-52,.55],[12,-74,.58]
].map(([lon,lat,size])=>({
  x:Math.sin(lon*rad)*Math.cos(lat*rad),y:-Math.sin(lat*rad),z:Math.cos(lon*rad)*Math.cos(lat*rad),size
}));

export const ports={
  earth,mars,
  moon:[
    {x:.11,y:-.61,size:1},{x:-.383,y:-.294,size:.74},
    {x:.66,y:-.26,size:.85},{x:.28,y:.58,size:.76},...lunarPorts
  ] as Town[]
};

// The azimuthal and radial scales of a Lambert face are reciprocal up
// to a constant. Apply the derivative here so streets are continuous in
// world space, including the few that straddle the join between faces.
function chart(town:Town,side:number){
  const z=town.z??Math.sqrt(1-town.x*town.x-town.y*town.y);
  const k=Math.sqrt(1+side*z);
  return {x:town.x/k,y:town.y/k,size:town.size,depth:.78+.22*Math.abs(z),
    across:1/k,along:(side*z<0?-.5:.5)*k};
}

// Sample a bent great-circle segment in world coordinates. A railway
// crossing the atlas join lands on the same station from either direction.
function commuterLines(c:Paint,kind:World,side:number){
  for(const route of corridors[kind]){
    for(let j=1;j<route.length;j++){
      const a=route[j-1],b=route[j],az=a.z!,bz=b.z!;
      if(side*az<-.035&&side*bz<-.035)continue;
      const dx=b.x-a.x,dy=b.y-a.y,dz=bz-az;
      const nx=a.y*bz-az*b.y,ny=az*b.x-a.x*bz,nz=a.x*b.y-a.y*b.x;
      const count=Math.ceil(Math.hypot(dx,dy,dz)*250);
      const bend=.43*Math.sin(37*a.x+84*b.y);
      c.beginPath();
      for(let i=0;i<=count;i++){
        const t=i/count,offset=bend*t*(1-t);
        const x=a.x+dx*t+nx*offset,y=a.y+dy*t+ny*offset,z=az+dz*t+nz*offset;
        const radius=Math.sqrt(x*x+y*y+z*z),k=1/Math.sqrt(radius*(radius+side*z));
        const u=x*k,v=y*k;
        c.lineTo(u,v);
        if((i+2*j)%5<2)continue;
        c.fillStyle=i%3?'#ffda93cc':'#c7eeffca';
        c.fillRect(u-.0008,v-.0008,.0018,.0016);
        if(i%9===2){
          c.fillStyle='#ffecbd94';c.fillRect(u+.003,v+.001,.0026,.0014);
          c.fillRect(u-.004,v-.002,.0018,.002);
        }
      }
      c.lineWidth=.0024;c.strokeStyle='#231a3649';c.stroke();
      c.lineWidth=.0009;c.strokeStyle='#ffce937d';c.stroke();
    }
  }
}

const roads=[
  [[0,1,.14],[1,3,-.07],[7,0,.13],[3,9,-.11],[15,1,-.17],[0,16,.29],[18,3,.22],[0,23,-.12]],
  [[0,1,-.16],[0,2,.15],[2,3,-.17],[3,4,.22],[5,1,.11],[5,8,-.23],[9,10,.16],
    [10,11,-.17],[12,13,.24],[12,14,-.12],[16,17,.33],[21,0,.1],[21,22,-.12],[21,24,.14],
    [30,31,.15],[30,35,-.13],[35,17,.18],[17,36,.21],[37,38,-.16],[37,39,.22],[38,40,.11],
    [17,19,.13],[19,42,.17],[42,41,-.16],[42,35,.23],[43,18,.14],[43,44,.18],[44,29,.07]],
  [[0,1,-.18],[1,2,.1],[0,3,.17],[3,4,-.22],[4,0,.13],[5,6,.21],[5,7,-.13],[7,8,.18],[8,10,.07],
    [11,12,-.17],[11,13,.16],[13,14,.11],[14,15,.24],[15,16,-.15],[15,17,.14],[17,18,.07],[12,21,-.16],
    [21,22,-.12],[20,21,-.15],[20,25,.18],[25,23,.11],[24,7,-.18],[24,23,.22],[23,26,-.13],[27,3,.07]]
];

// Service roads branch at the edges of the agricultural valleys. Their
// scattered lights resolve into small settlements in the close approach.
function colonies(c:Paint,random:()=>number,region:number){
  const sites=[tharsis,lowlands,highlands][region],side=region===1?-1:1;
  for(const [from,to,bend] of roads[region]){
    const a=chart(sites[from],side),b=chart(sites[to],side);
    const dx=b.x-a.x,dy=b.y-a.y;
    const span=Math.hypot(dx,dy);
    // Only the approaches are lit on long stretches of open plateau.
    c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(dy,dx));
    c.globalAlpha*=.72;
    c.beginPath();c.moveTo(0,0);
    c.quadraticCurveTo(span*.5,bend*span,span,0);
    c.strokeStyle='#26152353';c.lineWidth=.0023;c.stroke();
    if(span<.115){
      c.strokeStyle='#ffd09566';c.lineWidth=.00084;c.stroke();
    }
    for(let i=2;i<span*335;i++){
      const t=i/(span*335);
      if(random()<.31||Math.min(t,1-t)*span>.052)continue;
      c.fillStyle=i%4?'#ffd491':'#a5edff';
      c.fillRect(t*span,2*t*(1-t)*bend*span,.00125,.0014);
    }
    for(let j=0;j<9;j++){
      const t=.1+.8*random(),x=t*span,y=2*t*(1-t)*bend*span;
      if(Math.min(t,1-t)*span>.065)continue;
      c.save();c.translate(x,y);c.rotate(Math.atan(2*bend*(1-2*t)));
      const length=.003+.012*random();
      c.fillStyle='#e999545c';c.fillRect(0,-.0008,length,.0016);
      for(let i=0;i<12;i++){
        const px=length*random(),py=(random()-.5)*(.003+.012*random());
        c.fillStyle=random()<.75?'#ffe0a1b0':'#badbde86';
        c.fillRect(px,py,.0006+.0009*random(),.0009);
      }
      c.restore();
    }
    c.restore();
  }
}

// Follow the local street grid. Long greenhouse roofs and dark photovoltaic
// strips break up the edge of the settlement, just beyond the pressure domes.
function terraces(c:Paint,random:()=>number){
  for(let i=0;i<7;i++){
    const length=12+random()*29;
    const x=(random()-.5)*105,y=(random()-.5)*90;
    c.save();c.translate(x,y);c.rotate(i%3?.05:-.8);
    c.fillStyle='#431e29ae';c.fillRect(-2,1,length+5,17);
    for(let j=0;j<4;j++){
      const width=length*(.7+.3*random());
      c.fillStyle=(i+j)%3?'#3e674d':'#28354b';c.fillRect(0,j*4,width,3.2);
      c.fillStyle=j%3?'#97aa78':'#6eb6ad';c.fillRect(0,j*4,width,.84);
      c.fillStyle='#ffe9b4';c.fillRect(width,j*4,1,1);
      for(let x=2;x<width;x+=4){
        c.fillStyle='#b6d3ca82';c.fillRect(x,j*4,.56,2.9);
      }
    }
    c.restore();
  }
}

function canopy(c:Paint,x:number,y:number,r:number,depth:number){
  c.save();c.translate(x,y);
  c.fillStyle='#240f254f';
  c.beginPath();c.ellipse(-r*.44,r*.23,r*1.3,r*.65*depth,-.3,0,tau);c.fill();
  const glass=c.createRadialGradient(r*.51,-r*.46,0,0,0,r);
  glass.addColorStop(0,'#fff8ce');glass.addColorStop(.18,'#c8e6dbbf');
  glass.addColorStop(.44,'#80b5bd9c');glass.addColorStop(.89,'#23364c9a');
  glass.addColorStop(1,'#192539ea');
  c.fillStyle=glass;
  c.beginPath();c.ellipse(0,0,r,r*.72,0,Math.PI,tau);
  c.ellipse(0,0,r,r*.67*depth,0,0,Math.PI);c.fill();
  c.lineWidth=1;c.strokeStyle='#ffdb9e';c.stroke();
  c.strokeStyle='#fff5cb96';c.lineWidth=.6;
  for(const width of [.29,.74]){
    c.beginPath();c.ellipse(0,0,r*width,r*.72,0,Math.PI,tau);c.stroke();
  }
  c.restore();
}

function tower(c:Paint,x:number,y:number,h:number,w:number){
  c.save();c.translate(x,y);
  c.fillStyle='#142544';
  c.beginPath();c.moveTo(-w,0);c.lineTo(-w*.7,-h*.57);c.lineTo(-w*.44,-h*.58);
  c.lineTo(-w*.36,-h*.87);c.lineTo(0,-h);c.lineTo(w*.62,-h*.8);
  c.lineTo(w*.65,-h*.46);c.lineTo(w,0);c.fill();
  c.fillStyle='#fff2ce';c.beginPath();c.moveTo(0,-h);c.lineTo(w*.34,-h*.7);
  c.lineTo(w,0);c.lineTo(w*.15,-h*.15);c.fill();
  c.fillStyle='#8fd7ff';c.fillRect(-w*.48,-h*.57,w*.23,h*.48);
  c.fillStyle='#ffcc6c';c.fillRect(-.48,-h*1.19,.94,h*.37);
  for(let i=0;i<4;i++){
    c.fillRect(-w*.7,-h*(.24+i*.07),w*.75,.62);
  }
  c.restore();
}

// The ocean ports sit on stepped islands. Curved reefs shelter the basins,
// and narrow piers connect the outer garden decks back to the central quay.
function harbour(c:Paint,random:()=>number){
  c.save();c.rotate(random()*tau);
  const water=c.createRadialGradient(0,0,8,0,0,125);
  water.addColorStop(0,'#0d354a');water.addColorStop(.68,'#1f646bda');water.addColorStop(1,'#41bbc400');
  c.fillStyle=water;c.fillRect(-126,-126,252,252);
  c.beginPath();
  for(let i=0;i<12;i++){
    const a=i*tau/12,r=50+18*random();
    c.lineTo(r*Math.cos(a),r*Math.sin(a));
  }
  c.closePath();c.fillStyle='#335457';c.fill();
  c.lineWidth=4;c.strokeStyle='#89bcb0';c.stroke();
  c.lineWidth=1.5;c.strokeStyle='#f6edb0';c.stroke();
  for(let sector=0;sector<3;sector++){
    c.rotate(2.09);
    const r=86+18*random();
    c.beginPath();c.arc(0,0,r,-.59,.56+random()*.29);
    c.lineWidth=13;c.strokeStyle='#102b47';c.stroke();
    c.lineWidth=9;c.strokeStyle='#507f79';c.stroke();
    c.lineWidth=2;c.strokeStyle='#caf2e0';c.stroke();
    c.fillStyle='#1a3445';c.fillRect(46,-4,r-44,8);
    c.fillStyle='#fff2c9';c.fillRect(46,-1,r-44,1.8);
    c.rotate(-.55);
    for(let j=0;j<7;j++){
      c.rotate(.165);
      const quay=10+random()*17;
      c.fillStyle='#1d3851';c.fillRect(r-quay,-3,quay,6);
      c.fillStyle=j%2?'#ffe6a7':'#abecf2';c.fillRect(r-quay,-2,quay,1.7);
      c.fillRect(r+5,-1.5,3,3);
    }
    c.rotate(-.605);
  }
  c.restore();
}

function arrival(c:Paint,lift:boolean,garden:boolean,phase:number){
  c.save();c.rotate(phase);
  if(lift){
    // The collar and counterforts surround the actual cable attachment.
    for(let i=0;i<3;i++){
      c.rotate(tau/3);
      c.beginPath();c.moveTo(8,-12);c.lineTo(53,-5);c.lineTo(53,5);c.lineTo(8,12);
      c.closePath();c.fillStyle='#172536';c.fill();
      c.fillStyle='#eac78f';c.fillRect(14,-2,41,3);
      c.fillStyle='#fff7cf';c.fillRect(48,-6,7,12);
    }
    c.beginPath();c.arc(0,0,22,0,tau);
    c.fillStyle='#1a3140';c.fill();
    c.lineWidth=5;c.strokeStyle='#ae7749';c.stroke();
    c.lineWidth=1.8;c.strokeStyle='#ffe4b9';c.stroke();
  }else{
    // The concourse follows the shoreline or canyon wall. Each little
    // roof has a glazed face and a pair of lights on the approach side.
    const bend=.33*Math.sin(phase*3),bays=phase>3.4?3:2;
    for(let i=-bays;i<=bays;i++){
      const a=i*bend;
      c.save();c.translate(i*14,26+i*a*7);c.rotate(Math.atan(a));
      c.fillStyle=garden?'#493039ab':'#254153af';c.fillRect(-8,-5,16,12);
      c.fillStyle=i%2?'#8da6a3':'#c6ddd2';c.fillRect(-6,-5,12,6);
      c.fillStyle=garden?'#ffb761':'#a5f8fe';c.fillRect(-6,-5,12,1.6);
      c.fillStyle='#ffedae';c.fillRect(-5,5,2,2);c.fillRect(4,5,2,2);
      c.restore();
    }
  }
  c.restore();
}

// Work in a tangent plane. The streets flatten at the limb, but the towers
// stand on the normal of the sphere and cast long shadows across the terraces.
function district(c:Paint,town:ReturnType<typeof chart>,site:Town,kind:World,random:()=>number){
  const garden=kind==='mars',lift=liftSites[kind].includes(site),terminal=terminals[kind].includes(site);
  const {x,y,size,depth}=town;
  const width=(garden?.0012:.00089)*size;
  c.save();c.translate(x,y);c.rotate(Math.atan2(x,-y));c.scale(width*town.across,width*town.along);
  if(site===oceanPort)harbour(c,random);
  c.save();
  const phase=random()*tau;
  c.rotate(phase);
  c.scale(1.1,garden?.90:.66+random()*.48);
  const halo=c.createRadialGradient(0,0,0,0,0,110);
  halo.addColorStop(0,garden?'#342733df':'#142748e8');
  halo.addColorStop(.47,garden?'#5947456a':'#4e517465');
  halo.addColorStop(1,'#9e865400');
  c.fillStyle=halo;c.fillRect(-110,-110,220,220);
  if(garden)terraces(c,random);
  // Whole blocks of windows follow local street grids well outside the core.
  for(let i=0;i<13;i++){
    const angle=phase+i*2.4,offset=21+random()*69;
    c.save();c.translate(Math.cos(angle)*offset,Math.sin(angle)*offset);
    c.rotate(Math.round(angle*2/Math.PI)*Math.PI*.5+(random()-.5)*.15);
    c.fillStyle=garden?'#472b386b':'#19375152';
    c.fillRect(-10,-6,23,13);
    for(let col=-5;col<=5;col++)for(let row=0;row<4;row++){
      if(random()<.35)continue;
      c.fillStyle=random()>.4?'#ffa9649c':'#ffecaeca';
      c.fillRect(2.9*col,3.6*row-6,.9+random(),1.1+random()*1.5);
    }
    c.restore();
  }
  c.globalCompositeOperation='lighter';
  for(let street=0;street<9;street++){
    const angle=phase+street*tau/11, reach=37+85*random();
    c.save();c.rotate(angle+random()*.28);
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(reach*.56,0,reach,12);
    c.lineWidth=1;c.strokeStyle='#efb66f60';c.stroke();
    for(let i=0;i<23;i++){
      const k=random(),a=reach*k,b=12*k*k+(random()-.5)*19;
      c.fillStyle=random()<.69?'#ffcb78cf':'#e5fbffb0';
      c.fillRect(a,b,random()*3+.7,random()*1.9+.9);
    }
    c.restore();
  }
  c.restore();
  c.fillStyle='#10224378';
  c.beginPath();c.moveTo(-10,0);c.lineTo(-26,28);c.lineTo(8,0);c.fill();
  for(let row=-1;row<=1;row++){
    for(let k=0;k<16;k++){
      const px=(random()-.5)*73,py=(row*13+random()*11)*depth;
      const h=(1-Math.abs(px)/50)*(random()*17+3);
      c.fillStyle='#232b4d';c.fillRect(px,py-h,3,h);
      c.fillStyle=random()<.55?'#fbd790':'#f2ede2';c.fillRect(px+1.5,py-h,1.4,h*.74);
    }
  }
  if(terminal||lift)arrival(c,lift,garden,phase);
  const high=size>.9||terminal;
  tower(c,-17,1,10+random()*11,2);
  tower(c,11,-3,12+random()*10,2);
  tower(c,0,1,high?30:14+random()*10,3.5);
  if(high)tower(c,6,4,16,2);
  if(garden){
    const side=random()<.5?1:-1;
    canopy(c,side*31,13*depth,11+random()*5,depth);
    canopy(c,side*49,5*depth,6+random()*3,depth);
    if(size>.5){
      canopy(c,-side*24,-13*depth,8+random()*5,depth);
      canopy(c,-side*12,24*depth,6,depth);
    }
  }
  c.globalCompositeOperation='lighter';
  const core=c.createRadialGradient(0,0,0,0,0,52);
  core.addColorStop(0,'#ffa23592');core.addColorStop(.25,'#ff9b414d');core.addColorStop(1,'#f88e3000');
  c.fillStyle=core;c.fillRect(-52,-52,104,104);
  c.restore();
}

// Paint on clear glass first. Only the luminous ink supplies night lights,
// so sunlit clouds and pale rock never light up on the dark hemisphere.
export function settlements(c:Paint,pixels:ImageData,kind:World){
  const size=pixels.height,towns=ports[kind];
  let state=86219;
  const random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
  for(let face=0;face<2;face++){
    const side=face?-1:1;
    c.save();
    c.translate(size*(face+.5),size*.5);c.scale(size*faceRadius,size*faceRadius);
    c.beginPath();c.arc(0,0,1.009,0,tau);c.clip();
    if(size>=720)commuterLines(c,kind,side);
    if(kind==='mars'&&size>=720){
      colonies(c,random,face);
      if(!face)colonies(c,random,2);
    }
    for(let i=0;i<towns.length;i++){
      const site=towns[i],z=site.z??Math.sqrt(1-site.x*site.x-site.y*site.y);
      if(side*z<-.18*site.size)continue;
      const town=chart(site,side);
      // Reuse a town's street plan in the overlap on both sides.
      state=86219+i*17473;
      if(size>=512&&(size*town.size>=330||town.size>.46)){
        district(c,town,site,kind,random);
      }else{
        const {x,y}=town,r=.035*town.size;
        c.save();c.globalCompositeOperation='lighter';
        const glow=c.createRadialGradient(x,y,0,x,y,r);
        glow.addColorStop(0,'#fff4be');glow.addColorStop(.34,'#ffc5728c');glow.addColorStop(1,'#fb690000');
        c.fillStyle=glow;c.fillRect(x-r,y-r,2*r,2*r);
        c.restore();
      }
    }
    c.restore();
  }
  const ink=c.getImageData(0,0,pixels.width,pixels.height).data,data=pixels.data;
  for(let i=0;i<data.length;i+=4){
    if(!ink[i+3])continue;
    const opacity=ink[i+3]/255;
    data[i]+=(ink[i]-data[i])*opacity;
    data[i+1]+=(ink[i+1]-data[i+1])*opacity;
    data[i+2]+=(ink[i+2]-data[i+2])*opacity;
    // Leave at least half the alpha range for Canvas premultiplication.
    const brightness=Math.max(0,ink[i]*.63+ink[i+1]*.37-80);
    data[i+3]=255-Math.min(127,brightness*.84*opacity);
  }
}
