import {smooth,apertureDistance,apertureClip,type Body} from './itinerary';
import {crossing as gateDistance,routePoint,gateRadius,type Point,type Reach} from './reach';

const turn=Math.PI*2;
export type Aperture=Point&{rx:number;r:number;angle:number;tilt:number;fade:number};
// Four fixed points on the ring determine its apparent centre and tilt.
const west=routePoint(gateDistance,-gateRadius,0);
const east=routePoint(gateDistance,gateRadius,0);
const north=routePoint(gateDistance,0,-gateRadius);
const south=routePoint(gateDistance,0,gateRadius);

type Context=CanvasRenderingContext2D;
const radius=500;

// Paint the inhabited face of the gate once, looking straight down its axis.
// Each sector has a pressure hull, two galleries and berths in the space
// between them. The animated coils and the far wall rotate independently.
function buildCrown(size:number){
  const plate=document.createElement('canvas');
  plate.width=plate.height=size;
  const c=plate.getContext('2d')!;
  c.scale(size/1440,size/1440);c.translate(720,720);
  const brass=c.createLinearGradient(-330,410,230,-530);
  for(const [at,color] of [[0,'#423354'],[.24,'#dcae72'],[.37,'#fcf2ce'],[.49,'#946946'],
    [.65,'#61536d'],[.76,'#a88263'],[.9,'#ead3a0'],[1,'#fff9eb']] as const)brass.addColorStop(at,color);
  const enamel=c.createLinearGradient(-450,-580,420,520);
  enamel.addColorStop(0,'#f3e7ce');enamel.addColorStop(.27,'#958491');
  enamel.addColorStop(.46,'#635171');enamel.addColorStop(.69,'#3b3f65');enamel.addColorStop(1,'#b79571');
  const curved=(r:number,from:number,to:number,paint:string|CanvasGradient,width:number)=>{
    c.beginPath();c.arc(0,0,r,from,to);c.lineWidth=width;c.strokeStyle=paint;c.stroke();
  };
  const path=(color:string|CanvasGradient,...points:number[])=>{
    c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.closePath();c.fillStyle=color;c.fill();
  };
  const dark='#111327',line='#e8bf82',ice='#d3e3ff';
  curved(505,0,turn,dark,73);
  curved(502,0,turn,brass,62);
  curved(500,0,turn,'#1b1d38',50);
  curved(478,0,turn,'#544b6b',6);
  curved(526,0,turn,'#b19baa',4);
  // A second, open truss beyond the occupied decks casts a fine gold edge.
  curved(562,0,turn,'#171832',8);
  curved(561,0,turn,brass,3.7);
  curved(571,0,turn,'#fcb57a99',1);
  let state=6701;
  function variation(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;}
  for(let i=0;i<144;i++){
    c.save();c.rotate(turn*i/144);
    path(i%2?enamel:brass,527,-9,562,8,562,11,527,-4);
    if(i%3===0){
      path(brass,526,-6,564,-2,564,3,526,6);
      c.fillStyle=dark;c.fillRect(532,-1,24,2);
    }
    if(i%12>1&&i%12<11){
      const height=6+variation()*23;
      c.fillStyle='#191631';c.fillRect(557,-6,height,13);
      c.fillStyle=brass;c.fillRect(557,-5,height,4);
      c.fillStyle='#cfa570';c.fillRect(556+height,-5,2,11);
      if(variation()>.54){
        c.fillStyle='#b6b7d7';c.fillRect(558,2,height+15,1.6);
        c.fillStyle='#ffe2aa';c.fillRect(572+height,1,3,3);
      }
    }
    c.restore();
  }
  for(let i=0;i<36;i++){
    c.save();c.rotate(i*turn/36);
    curved(501,-.081,.081,enamel,34);
    curved(500,-.074,.074,'#211c35',28);
    curved(512,-.071,.069,line,2);
    curved(496,-.07,.07,'#060c25',6);
    curved(488,-.075,.03,brass,3);
    for(let j=-6;j<=6;j++){
      const a=.011*j;
      curved(505,a-.0039,a+.0039,variation()>.24?'#fff4bc':'#554466',4);
      curved(496,a-.0025,a+.0032,variation()>.44?'#fac876':'#58517c',2.5);
      curved(549,a-.0027,a+.0027,variation()>.58?'#ebad6d':'#48435d',8);
    }
    if(i%3===0){
      path(brass,476,0,493,-16,543,-14,566,0,543,14,493,16);
      path(dark,484,0,496,-10,545,-9,557,0,545,9,496,10);
      c.fillStyle=ice;c.fillRect(513,-3,31,6);
    }
    c.restore();
  }

  for(let i=0;i<6;i++){
    c.save();c.rotate(i*turn/6);
    const pier=i%2===0?1:.68;
    for(const side of [-1,1]){
      c.save();c.scale(1,side);
      // Raked fins above a dark recess, and exposed ribs under the canopy.
      path(dark,471,18,513,84,534,93,564,73,544,35,592,19);
      path(brass,478,17,523,81,557,74,538,37,604,12);
      path('#37334d',498,22,529,73,548,70,526,30);
      path('#c3af93',530,29,541,44,577,44,605,27,591,19);
      path('#12172d',542,31,547,42,576,41,597,27,584,24);
      for(let j=0;j<6;j++){
        c.fillStyle=j%2?'#fdcb77':'#cbd9fb';
        c.fillRect(550+5*j,32-(j>4?2:0),2,6);
      }
      c.strokeStyle='#edc881';c.lineWidth=2;
      c.beginPath();c.moveTo(534,133);c.bezierCurveTo(548,76,592,72,573+71*pier,10);c.stroke();
      c.beginPath();c.moveTo(568,109);c.quadraticCurveTo(564,64,573+72*pier,12);c.stroke();
      c.restore();
    }
    c.translate(510,0);c.scale(pier,1);
    path('#101229',-66,0,-24,-32,74,-29,127,-12,158,0,127,12,74,29,-24,32);
    path(brass,-60,0,-24,-28,74,-25,116,-11,151,0,116,11,74,25,-24,28);
    path('#27233c',-46,0,-13,-21,78,-18,137,0,78,18,-13,21);
    path('#aea5a4',-6,-17,62,-15,112,-3,46,-8,-8,-3);
    c.fillStyle='#0c102b';c.fillRect(-21,-8,91,16);
    for(let j=0;j<14;j++){
      c.fillStyle=j%3?'#c68e55':'#ffdf98';c.fillRect(3+j*5,-6,2,12);
    }
    c.fillStyle=ice;c.fillRect(18,-1,113,2);
    c.fillStyle='#fff1c9';c.fillRect(109,-1,66,2);
    c.beginPath();c.arc(-21,0,20,0,turn);c.fillStyle='#10142d';c.fill();
    c.strokeStyle=brass;c.lineWidth=4;c.stroke();
    c.beginPath();c.arc(-21,0,13,0,turn);c.strokeStyle='#ac9cf2';c.lineWidth=2;c.stroke();
    c.restore();
  }
  return plate;
}

// Strips of concentrated light share a feathered core and a long afterglow.
// Paint them once. A change of scale stretches the same brush at speed.
function lightBrush(rgb:string){
  const canvas=document.createElement('canvas');
  canvas.width=192;canvas.height=24;
  const c=canvas.getContext('2d')!;
  const glow=c.createLinearGradient(0,0,192,0);
  for(const [at,opacity] of [[0,0],[.42,.12],[.85,.55],[.98,1],[1,0]]){
    glow.addColorStop(at,`rgba(${rgb},${opacity})`);
  }
  c.fillStyle=glow;c.fillRect(0,0,192,24);
  c.globalCompositeOperation='destination-in';
  const haze=c.createLinearGradient(0,0,0,24);
  for(const [at,alpha] of [[0,0],[.36,.16],[.48,1],[.52,1],[.64,.16],[1,0]]){
    haze.addColorStop(at,`rgba(255,255,255,${alpha})`);
  }
  c.fillStyle=haze;c.fillRect(0,0,192,24);
  c.globalCompositeOperation='lighter';
  c.fillStyle='#fff9eccc';c.fillRect(180,11,10,2);
  return canvas;
}
const streaks=Array.from({length:236},(_,i)=>{
  const angle=i*2.39996+Math.sin(i*63)*.11;
  return {x:Math.cos(angle),y:Math.sin(angle),start:i*.75487766%1,depth:i*.61803399%1};
});

// A near pass fills the entire screen. Bake the two radial profiles once
// instead of evaluating both gradients on every pixel during the jump.
function glowBrush(charged:boolean){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=384;
  const c=canvas.getContext('2d')!;
  const glow=c.createRadialGradient(192,192,0,192,192,192);
  const stops=charged
    ? [[0,'#4779db00'],[.45,'#4fbcff33'],[.615,'#9cfff6a1'],[.65,'#fff6d9f5'],[.74,'#6ae6fc6d'],[1,'#6c6ce400']] as const
    : [[0,'#29356400'],[.49,'#6498ff0d'],[.637,'#7ed1d64d'],[.688,'#fff2dc98'],[.73,'#91bfdb27'],[1,'#3a5baf00']] as const;
  const start=charged?.56/1.1:.49/1.18;
  for(const [at,color] of stops)glow.addColorStop(start+at*(1-start),color);
  c.fillStyle=glow;c.fillRect(0,0,384,384);
  return canvas;
}

let rim:HTMLCanvasElement|undefined,halo:HTMLCanvasElement|undefined;
let crown:HTMLCanvasElement|undefined;
let beams:HTMLCanvasElement[]|undefined;
function warp(c:Context,rx:number,r:number,charge:number){
  c.save();c.globalCompositeOperation='lighter';
  c.globalAlpha*=.71+.29*charge;
  c.drawImage(rim??=glowBrush(false),-1.18*rx,-1.18*r,2.36*rx,2.36*r);
  if(charge>0){
    c.globalAlpha*=charge;
    c.drawImage(halo??=glowBrush(true),-1.1*rx,-1.1*r,2.2*rx,2.2*r);
  }
  c.restore();
}

// Foil freighters furl their sails as they accelerate. A pulse can send
// another one through while the previous vessel's wake is still visible.
function crossing(c:Context,rx:number,r:number,age:number,azimuth:number){
  if(age<0||age>3.6)return;
  const approach=Math.min(1,age/2.68);
  const run=.34*approach+.66*approach**4;
  const flash=smooth((age-2.33)/.38)*(1-smooth((age-2.73)/.82));
  const bow=.4+1.23*(1-run);
  const size=Math.min(r,390);
  c.save();c.scale(rx/r,1);c.rotate(azimuth);
  c.globalAlpha*=smooth(age*2.5);
  const energy=smooth((age-1.22)/1.5);
  c.save();c.globalCompositeOperation='lighter';
  const plume=c.createLinearGradient(bow*r,0,(bow+.44)*r,0);
  plume.addColorStop(0,'#fff5db');plume.addColorStop(.21,'#9adeffae');plume.addColorStop(1,'#6595ff00');
  c.fillStyle=plume;c.globalAlpha*=1-smooth((age-2.72)/.66);
  for(const side of [-1,1]){
    const dy=side*(1-run)*size*.013;
    c.beginPath();c.moveTo(bow*r,dy);
    c.lineTo((bow+.15+.44*energy)*r,dy+side*size*.007);
    c.lineTo(bow*r,dy+side*size*(.004+.014*energy));c.fill();
  }
  if(flash>0){
    c.translate(r*.4,0);c.globalAlpha=flash;
    const flare=c.createRadialGradient(0,0,0,0,0,1);
    flare.addColorStop(0,'#fffbd8');flare.addColorStop(.24,'#ffe19eac');flare.addColorStop(1,'#ff6c8e00');
    c.fillStyle=flare;c.scale(size*.21,size*.21);c.fillRect(-1,-1,2,2);
    c.rotate(.57);c.scale(3.6,.05);c.fillRect(-1,-1,2,2);
  }
  c.restore();
  if(run<1){
    c.translate(bow*r,0);
    const scale=size*.0045*(1-run);
    c.scale(scale,scale);
    const fold=1-.92*energy;
    for(const side of [-1,1]){
      c.save();c.scale(1,side*fold);
      const foil=c.createLinearGradient(-12,0,9,22);
      foil.addColorStop(0,'#ffffe4');foil.addColorStop(.26,'#efa250');
      foil.addColorStop(.52,'#9a5644');foil.addColorStop(1,'#ffdb8b');
      c.fillStyle=foil;c.strokeStyle='#ffdd9f';c.lineWidth=.76;
      c.beginPath();c.moveTo(-12,1);c.lineTo(-1,23);c.quadraticCurveTo(6,11,11,1);
      c.quadraticCurveTo(1,3,-12,1);c.fill();c.stroke();
      c.beginPath();c.moveTo(-1,23);c.lineTo(-4,3);c.lineTo(3,13);c.stroke();
      c.restore();
    }
    c.fillStyle='#252443';c.fillRect(-13,-2,23,4);
    c.fillStyle='#fff8d1';c.fillRect(-16,-1.5,22,1.3);
    c.fillStyle='#89d9ff';c.fillRect(8,-2.3,4,4.6);
  }
  c.restore();
}

// The near and far faces follow separate ellipses. As the lens moves through
// the aperture the inside wall grows across the edges of the field of view.
export class OrbitalArch {
  private pass?:Aperture;
  private ignition=-10;
  private compact=false;
  private through=false;
  private rimVisible=false;

  transit(c:CanvasRenderingContext2D,reach:Reach,w:number,h:number,mars?:Body){
    const {u,time}=reach;
    const power=smooth((u-.683)/.049)*(1-smooth((u-.75)/.046));
    if(!power||!mars)return;
    const {x,y,r}=mars;
    const travel=Math.hypot(Math.max(x,w-x),Math.max(y,h-y))-r;
    if(travel<=0)return;
    const brushes=beams??=['152,215,255','139,148,255','255,199,120'].map(lightBrush);
    c.save();
    if(this.pass&&!this.through)apertureClip(c,this.pass);
    c.translate(x,y);c.globalCompositeOperation='lighter';
    // The rim brightens just before crossing. The light then comes from
    // the direction of Mars, even once the entire gate is behind the lens.
    const burst=power*power;
    const shine=c.createRadialGradient(0,0,r,0,0,r+travel);
    shine.addColorStop(0,'#f7ddac40');shine.addColorStop(.055,'#83dfff45');
    shine.addColorStop(.29,'#569ffb18');shine.addColorStop(.71,'#657ae023');shine.addColorStop(1,'#3659df03');
    c.globalAlpha=burst;c.fillStyle=shine;
    c.beginPath();c.rect(-x,-y,w,h);c.moveTo(r,0);c.arc(0,0,r,0,turn);c.fill('evenodd');
    const count=reach.compact?(w<680?68:108):(w<680?138:streaks.length);
    for(let i=0;i<count;i++){
      const beam=streaks[i],z=beam.depth;
      const phase=(beam.start+time*(.43+.64*z)+u*(6.9+3*z))%1;
      const advance=phase*phase;
      const head=travel*(.018+advance*1.39);
      const length=head*(.13+.7*z)*(.45+.55*power);
      const width=(2.8+z*z*14+advance*9)*(w<680?.75:1);
      // Both ends may already be outside the viewport after acceleration.
      const start=r+head-length,stop=r+head;
      const sx=x+start*beam.x,sy=y+start*beam.y,ex=x+stop*beam.x,ey=y+stop*beam.y;
      if(Math.max(sx,ex)<-width||Math.min(sx,ex)>w+width||
        Math.max(sy,ey)<-width||Math.min(sy,ey)>h+width)continue;
      c.globalAlpha=power*Math.min(1,phase*4,(1-phase)*6)*(.28+.67*z);
      c.save();c.transform(beam.x,beam.y,-beam.y,beam.x,0,0);
      c.drawImage(brushes[i%7===0?2:i%2],r+head-length,-width*.5,length,width);c.restore();
    }
    c.restore();
  }

  onRim(point:Point){
    if(!this.pass)return false;
    const {rx}=this.pass;
    const dist=apertureDistance(point,this.pass);
    return dist<=1.27+9/rx&&dist>=.79-6/rx;
  }

  hit(point:Point,time:number){
    if(!this.onRim(point))return false;
    this.ignition=time;
    return true;
  }

  frame(reach:Reach){
    this.pass=undefined;
    if(reach.u<.49||reach.u>=gateDistance)return;
    const a=reach.project(west),b=reach.project(east);
    const c=reach.project(north),d=reach.project(south);
    const x=(a.x+b.x+c.x+d.x)*.25,y=(a.y+b.y+c.y+d.y)*.25;
    const r=Math.hypot(d.x-c.x,d.y-c.y)*.5;
    const rx=Math.hypot(a.x-b.x,a.y-b.y)*.5;
    const angle=Math.atan2(b.y-a.y,b.x-a.x);
    const tilt=Math.acos(Math.min(1,rx/r));
    const fade=smooth((reach.u-.49)/.06);
    const w=2*reach.centerX,h=reach.centerY/.49;
    const distance=Math.hypot(Math.max(x,w-x),Math.max(y,h-y));
    this.compact=reach.compact;
    this.through=distance<Math.min(rx,r);
    this.rimVisible=distance>.44*Math.min(rx,r)&&x+1.7*r>=0&&x-1.7*r<=w&&y+1.7*r>=0&&y-1.7*r<=h;
    this.pass={x,y,rx,r,angle,tilt,fade};
    return this.pass;
  }

  draw(c:CanvasRenderingContext2D,u:number,time:number){
    if(!this.pass||!this.rimVisible)return;
    const {x,y,rx,r,angle:bank,tilt,fade}=this.pass;
    const pulse=Math.max(0,1-(time-this.ignition)/2.7);
    c.save();c.globalAlpha=fade;c.translate(x,y);c.rotate(bank);
    const depth=r*Math.sin(tilt)*.225;
    const spin=time*.009-.19;
    const transit=smooth((u-.652)/.069);
    const charge=Math.max(transit,pulse);
    if(rx>21)warp(c,rx,r,charge);
    function arc(scale:number,from:number,to:number,color:string,thickness:number,rear=0){
      c.beginPath();c.ellipse(rear*depth,0,rx*scale,r*scale,0,from,to);
      c.strokeStyle=color;c.lineWidth=Math.max(.53,thickness);c.stroke();
    }
    const alloy=c.createLinearGradient(-rx,-r,rx,r);
    alloy.addColorStop(0,'#382949');alloy.addColorStop(.31,'#d4bd96');
    alloy.addColorStop(.43,'#716476');alloy.addColorStop(.67,'#29263c');alloy.addColorStop(1,'#ba9368');
    // A cutaway through the receding barrel. The far wall follows its own
    // parallax, holding the channel open while the near face swings past.
    arc(1,0,turn,'#0a1026',r*.156,1);
    arc(1.068,0,turn,'#f2c288',r*.011,1);
    arc(.925,0,turn,'#9d918d',r*.01,1);
    c.beginPath();
    const ribs=this.compact?40:80;
    for(let j=0;j<ribs;j++){
      const a=j*turn/ribs+spin;
      const px=rx*Math.cos(a),py=r*Math.sin(a);
      c.moveTo(px,py);c.lineTo(px+depth,py);
    }
    c.lineWidth=Math.max(1,r*.05);c.strokeStyle=alloy;c.stroke();
    c.save();
    c.scale(rx/r,1);c.rotate(spin);
    const scale=r/radius;
    c.scale(scale,scale);
    const size=this.compact?864:1440;
    if(!crown||crown.width<size)crown=buildCrown(size);
    c.imageSmoothingQuality=this.compact?'low':'medium';
    c.drawImage(crown,-720,-720,1440,1440);
    c.restore();

    // Two banks of coils counter-rotate. Light passes from cell to cell
    // before jumping the gap between the six projecting couplers.
    c.save();c.scale(rx/r,1);
    c.globalCompositeOperation='lighter';
    for(let i=0;i<6;i++){
      const a=spin+i*turn/6,lit=.52+.4*Math.cos(6*a+time*2.8+i);
      const d=r*(i%2?.992:.978);
      const x0=Math.cos(a)*d,y0=Math.sin(a)*d;
      const size=r*(.092+.042*charge);
      const flare=c.createRadialGradient(x0,y0,0,x0,y0,size);
      flare.addColorStop(0,'#fffdf2');
      flare.addColorStop(.14,'#ffeac4');
      flare.addColorStop(.43,'#4e93aa4b');
      flare.addColorStop(1,'#7f73ff00');
      c.globalAlpha=fade*(.6+.36*lit);
      c.fillStyle=flare;c.fillRect(x0-size,y0-size,size*2,size*2);
      const start=a+.08,end=a+turn/6-.08;
      const spread=.034+.025*Math.cos(time*1.6+i*2)+.074*charge;
      c.beginPath();c.arc(0,0,r*(.919-spread*.33),start,end);
      c.strokeStyle='#9bcad4a1';c.lineWidth=Math.max(.52,r*.004);c.stroke();
      const coils=this.compact?1:3;
      for(let j=0;j<coils;j++){
        const theta=(time*.24+u*3.4+j*.037)*(i%2?1:-1)+a;
        c.beginPath();c.arc(0,0,r*(.902-j*.012),theta,theta+.13+charge*.21);
        c.lineWidth=Math.max(.52,r*(.006-j*.0017));
        c.strokeStyle=j===0?'#dad1ff':'#bbe2eda0';c.stroke();
      }
    }
    c.restore();
    if(pulse>0){
      c.globalCompositeOperation='lighter';c.globalAlpha=fade*pulse;
      for(let i=0;i<3;i++){
        const phase=((1-pulse)*2.1+i/3)%1;
        arc(.93-.18*phase,0,turn,'#b69eff88',r*(.002+.009*(1-phase)));}
    }
    if(rx>56){
      c.globalCompositeOperation='source-over';
      c.globalAlpha=fade*smooth((rx-56)/96)*(1-smooth((u-.709)/.027));
      crossing(c,rx,r,time%7.7,2.84);
      crossing(c,rx,r,time-this.ignition,-2.43);
    }
    c.restore();
  }
}
