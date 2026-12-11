import type {Reach,Vector} from './reach';

const tau=2*Math.PI;
const smooth=(t:number)=>t*t*(3-2*t);
const clamp=(t:number)=>Math.min(1,Math.max(0,t));
const dot=(a:Vector,b:Vector)=>a.x*b.x+a.y*b.y+a.z*b.z;
export const atlasWidth=1024,atlasHeight=168;
export const halfBand=.46;

// Tilt the galactic equator away from the orbital plane. Coordinates in this
// basis describe directions on a sphere, independent of the camera's roll.
const inclination=.63,tilt=.092;
const ci=Math.cos(inclination),si=Math.sin(inclination),ct=Math.cos(tilt),st=Math.sin(tilt);
export const axis={x:ci,y:-si,z:0};
export const pole={x:si*ct,y:ci*ct,z:-st};
export const center={x:si*st,y:ci*st,z:ct};

function generator(state:number){
  return ()=>{
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    return state/4294967296;
  };
}

// A full revolution is four quadrants. The same mapping is used when placing
// unresolved stars in the dust lanes and when tracing rays through them.
function longitude(x:number,z:number){
  const t=x/(Math.abs(x)+Math.abs(z));
  return z>=0?t:(x<0?-2:2)-t;
}

export function gasAtlas(seed=8127){
  const random=generator(8127);
  const noise=new Float32Array(65536);
  for(let i=0;i<noise.length;i++)noise[i]=random();
  const cloud=(x:number,y:number,period:number)=>{
    const i=Math.floor(x),j=Math.floor(y),a=smooth(x-i),b=smooth(y-j);
    const x0=i&(period-1),x1=(i+1)&(period-1),y0=(j&255)*256,y1=((j+1)&255)*256;
    return (1-b)*((1-a)*noise[y0+x0]+a*noise[y0+x1])+b*((1-a)*noise[y1+x0]+a*noise[y1+x1]);
  };
  // Two independent channels suffice for the blue gas and warm dust.
  // Duplicate the first column at the other edge to interpolate over the seam.
  const gas=new Float32Array((atlasWidth+1)*atlasHeight);
  const dustLight=new Float32Array(gas.length);
  for(let col=0;col<atlasWidth;col++){
    const u=col/atlasWidth,angle=(u-.5)*tau;
    const ridge=.016*Math.sin(7*angle)+.011*Math.sin(19*angle+.3);
    const spine=.017*Math.cos(13*angle)-.008*Math.sin(37*angle);
    const bulge=.72+.28*Math.cos(3*angle-1.35);
    for(let row=0;row<atlasHeight;row++){
      const latitude=(row/(atlasHeight-1)-.5)*2*halfBand;
      const warp=cloud(u*16,latitude*6+11,16)-.5;
      const v=latitude-ridge+warp*.081;
      const wide=cloud(u*32+warp*.8,v*12,32);
      const curl=cloud(u*64+wide*1.4,v*24+warp,64);
      const dust=cloud(u*128+curl*1.3,v*52+wide*2,128);
      const flecks=cloud(u*512+curl,v*146+dust,256);
      const grain=.33*wide+.26*curl+.21*dust+.20*flecks;
      const lane=v-spine+(dust-.5)*.034+(curl-.5)*.039+(flecks-.5)*.01;
      const shadow=1-(.58+.38*dust)*Math.exp(-lane*lane/(.00012+wide*.00069));
      const envelope=Math.exp(-v*v*20)*smooth(clamp((halfBand-Math.abs(latitude))*9));
      const haze=envelope*(.23+.77*bulge)*(.25+grain)*.48;
      const core=Math.exp(-v*v*112)*Math.max(0,grain-.28)*bulge;
      const rim=Math.exp(-Math.abs(lane+.034)*93)*wide*curl*.25;
      const light=(haze+core*1.56+rim)*shadow*(.18+1.29*grain)*(.79+random()*.42);
      const warm=clamp((curl+.42*wide-.65)*2.6);
      const k=row*(atlasWidth+1)+col;
      gas[k]=light;dustLight[k]=light*warm;
      if(col===0){
        gas[k+atlasWidth]=gas[k];dustLight[k+atlasWidth]=dustLight[k];
      }
    }
  }
  const density=new Uint8Array(gas.length*2);
  for(let i=0;i<gas.length;i++){
    density[2*i]=Math.min(255,gas[i]*127.5+.5);
    density[2*i+1]=Math.min(255,dustLight[i]*127.5+.5);
  }
  const {dots,counts}=starSurvey(seed,gas);
  return {gas,dustLight,density,dots,counts};
}

function sample(map:Float32Array,i:number,x:number,y:number){
  const next=i+atlasWidth+1;
  return (1-y)*(map[i]+x*(map[i+1]-map[i]))+y*(map[next]+x*(map[next+1]-map[next]));
}

const hues=['#b3c7ff','#ffcf92','#ede7ff','#a0dcff'];

function starlight(hue:string){
  const stamp=document.createElement('canvas');
  stamp.width=stamp.height=96;
  const c=stamp.getContext('2d')!;
  const glow=c.createRadialGradient(48,48,0,48,48,48);
  glow.addColorStop(0,'#ffffff');
  glow.addColorStop(.044,'#fffef9');
  glow.addColorStop(.095,hue+'d0');
  glow.addColorStop(.17,hue+'63');
  glow.addColorStop(.34,hue+'24');
  glow.addColorStop(.65,hue+'09');
  glow.addColorStop(1,hue+'00');
  c.fillStyle=glow;c.fillRect(0,0,96,96);
  // A short anamorphic glint only resolves around the brightest cores.
  c.translate(48,48);c.rotate(-.11);
  const glint=c.createLinearGradient(-41,0,41,0);
  glint.addColorStop(0,hue+'00');glint.addColorStop(.5,hue+'bf');glint.addColorStop(1,hue+'00');
  c.fillStyle=glint;c.fillRect(-41,-.7,82,1.4);
  c.rotate(Math.PI/2);c.scale(.68,.94);c.fillRect(-40,-1.05,80,2.1);
  return stamp;
}

// The exit of the transfer gate points toward another part of the sky.
// Rotate its celestial frame around one fixed axis, including parallax.
export function farSky(v:Vector){
  return {x:.49*v.x+.871722*v.z,y:v.y,z:-.871722*v.x+.49*v.z};
}

// Generate the clusters and first few thousand foreground points in the
// same order on both threads. The short first-paint pass is a true subset
// of the worker's catalogue, so the visible stars stay put at handoff.
function starSurvey(seed:number,gas?:Float32Array){
  const stars=Array.from({length:10},()=>new Float32Array(0));
  const counts=new Uint32Array(10),random=generator(seed);
  function add(x:number,y:number,z:number,type:number){
    let bucket=stars[type];
    const index=counts[type]++;
    let i=index*7;
    if(i===bucket.length){
      bucket=new Float32Array(Math.max(7*64,i*2));
      bucket.set(stars[type]);stars[type]=bucket;
    }
    bucket[i++]=x;bucket[i++]=y;bucket[i++]=z;
    bucket[i++]=type>=6?1/(1200+random()*2400):0;
    const intensity=random();
    bucket[i++]=type;
    bucket[i++]=type<6?.49+type*.15+.4*intensity:12.8+26*intensity**3;
    bucket[i]=index*2.63+type;
  }
  for(const [a,b] of [[.28,-.28],[-.45,-.055],[-.73,.22],[.68,-.33],[1.02,-.41]]){
    for(let i=0;i<72;i++){
      const radius=.095*random()**1.8,theta=random()*tau;
      const lon=a+radius*Math.cos(theta),lat=b+radius*Math.sin(theta)*.64;
      const r=Math.cos(lat);
      add(Math.sin(lon)*r,Math.sin(lat),Math.cos(lon)*r,
        i===0?6:i<6?3+Math.floor(random()*3):Math.floor(random()**2*4));
    }
  }
  const count=gas?18800:3600;
  for(let i=0;i<count;i++){
    const a=tau*random(),y=random()*2-1,r=Math.sqrt(1-y*y);
    const magnitude=random();
    const type=magnitude<.55?0:magnitude<.78?1:magnitude<.91?2:magnitude<.96?3:
      magnitude<.986?4:magnitude<.995?5:6+Math.floor(random()*4);
    add(r*Math.sin(a),y,r*Math.cos(a),type);
  }
  // Dust occludes both the gas and individual faint stars in the disc.
  if(gas){
    for(let i=0;i<28500;i++){
      const angle=random()*tau;
      const v=(random()+random()+random()-1.5)*(.083+.27*random());
      if(Math.abs(v)>=halfBand)continue;
      const r=Math.sqrt(1-v*v),x=r*Math.sin(angle),z=r*Math.cos(angle);
      const col=Math.floor((.5+.25*longitude(x,z))*atlasWidth)&(atlasWidth-1);
      const row=Math.round((.5+v/(2*halfBand))*(atlasHeight-1));
      const brightness=gas[row*(atlasWidth+1)+col];
      if(!brightness||random()>.17+brightness*1.5)continue;
      const type=Math.floor(random()**3*5);
      add(axis.x*x+pole.x*v+center.x*z,axis.y*x+pole.y*v+center.y*z,pole.z*v+center.z*z,type);
    }
  }
  const dots=new Float32Array(7*counts.reduce((n,length)=>n+length,0));
  let k=0;
  for(let type=0;type<stars.length;type++){
    const n=counts[type]*7;
    dots.set(stars[type].subarray(0,n),k);
    k+=n;
  }
  return {dots,counts};
}

export class GalacticSky {
  private field?:{density:Uint8Array;dots:Float32Array;compactStart:number};
  private atlas?:ReturnType<typeof gasAtlas>;
  private clouds:{sheet?:HTMLCanvasElement;image?:ImageData;pose?:Reach}[]=[{},{}];
  private stars:Float32Array[]=[];
  private lights:HTMLCanvasElement[]=[];
  constructor(private seed:number){}

  private usePoints({dots,counts}:ReturnType<typeof starSurvey>){
    // Views share the worker's buffer with WebGL, no per-star copies.
    let k=0;
    for(let type=0;type<counts.length;type++){
      const end=k+counts[type]*7;
      this.stars[type]=dots.subarray(k,end);
      k=end;
    }
  }

  setAtlas(atlas:ReturnType<typeof gasAtlas>){
    this.atlas=atlas;
    this.usePoints(atlas);
    this.field={density:atlas.density,dots:atlas.dots,compactStart:atlas.counts[0]};
  }

  tint(u:number){
    const earth=1-smooth(clamp((u-.12)/.29)),mars=smooth(clamp((u-.58)/.28));
    return [1.03-.37*earth+.34*mars,1+.34*earth-.17*mars,1-.09*earth];
  }

  catalog(){return this.field;}

  // Sample the sky along camera rays. Only diffuse light needs this low
  // frequency layer. All points of light are resolved at the output scale.
  private gas(c:CanvasRenderingContext2D,reach:Reach,w:number,h:number,far:boolean){
    const cloud=this.clouds[far?1:0];
    const scale=reach.compact?Math.min(.35,292/Math.max(w,h)):Math.min(.48,486/Math.max(w,h));
    const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale));
    const sheet=cloud.sheet||(cloud.sheet=document.createElement('canvas'));
    if(!cloud.image||sheet.width!==width||sheet.height!==height){
      sheet.width=width;sheet.height=height;
      cloud.image=sheet.getContext('2d')!.createImageData(width,height);
      cloud.pose=undefined;
    }
    const last=cloud.pose;
    if(!last||Math.abs(last.yaw-reach.yaw)+Math.abs(last.pitch-reach.pitch)+Math.abs(last.roll-reach.roll)>.00065){
      cloud.pose=reach;
      const {right,down,forward,focal}=reach;
      const pixels=cloud.image.data,source=this.atlas!;
      const [red,green,blue]=this.tint(reach.u);
      const stepX=w/width/focal,stepY=h/height/focal;
      const dx=dot(right,axis)*stepX,dy=dot(right,pole)*stepX,dz=dot(right,center)*stepX;
      const vx=dot(down,axis)*stepY,vy=dot(down,pole)*stepY,vz=dot(down,center)*stepY;
      const fx=dot(forward,axis),fy=dot(forward,pole),fz=dot(forward,center);
      let k=0;
      for(let j=0;j<height;j++){
        const row=j+.5-height*.49;
        const col=.5-width*.5;
        let tx=col*dx+row*vx,ty=col*dy+row*vy,tz=col*dz+row*vz;
        const v=row*stepY;
        for(let i=0;i<width;i++,tx+=dx,ty+=dy,tz+=dz,k+=4){
          const u=(col+i)*stepX,d=(u*u+v*v)*.25;
          const x=tx+(1-d)*fx,y=ty+(1-d)*fy,z=tz+(1-d)*fz;
          const latitude=y/(1+d);
          if(Math.abs(latitude)>=halfBand){
            pixels[k]=pixels[k+1]=pixels[k+2]=0;continue;
          }
          const column=(.5+.25*longitude(x,z))*atlasWidth;
          const line=(.5+latitude/(2*halfBand))*(atlasHeight-1);
          const index=Math.floor(line)*(atlasWidth+1)+(Math.floor(column)&(atlasWidth-1));
          const colWeight=column-Math.floor(column),rowWeight=line-Math.floor(line);
          const gas=sample(source.gas,index,colWeight,rowWeight),dust=sample(source.dustLight,index,colWeight,rowWeight);
          pixels[k]=(43*gas+58*dust)*red;
          pixels[k+1]=(61*gas+19*dust)*green;
          pixels[k+2]=(132*gas-21*dust)*blue;
          pixels[k+3]=255;
        }
      }
      sheet.getContext('2d')!.putImageData(cloud.image,0,0);
    }
    c.drawImage(sheet,0,0,w,h);
  }

  paint(c:CanvasRenderingContext2D,reach:Reach,w:number,h:number,far=false){
    if(far)reach={...reach,eye:farSky(reach.eye),forward:farSky(reach.forward),
      right:farSky(reach.right),down:farSky(reach.down)};
    // Start with a light foreground catalogue until the worker supplies
    // the dust lanes. Compiling the full disc is deferred past first paint.
    if(!this.stars.length)this.usePoints(starSurvey(this.seed));
    if(!this.lights.length)this.lights=hues.map(starlight);
    const {eye,right,down,forward,focal,time}=reach;
    const size=Math.min(1.18,Math.max(.85,focal/880));
    const opacity=c.globalAlpha;
    c.save();
    c.globalCompositeOperation='lighter';
    if(this.atlas)this.gas(c,reach,w,h,far);
    const colors=['#b3caff46','#d7ddff59','#e3eaff74','#b0cafa9b','#ffddbdd4','#ebf0ffef'];
    for(let kind=reach.compact&&this.atlas?1:0;kind<this.stars.length;kind++){
      if(kind<6)c.fillStyle=colors[kind];
      const stars=this.stars[kind];
      for(let i=0;i<stars.length;i+=7){
        const parallax=stars[i+3];
        const x=stars[i]-eye.x*parallax,y=stars[i+1]-eye.y*parallax,z=stars[i+2]-eye.z*parallax;
        const depth=forward.x*x+forward.y*y+forward.z*z;
        if(depth<.15)continue;
        const zoom=2*focal/(depth+(parallax?Math.sqrt(x*x+y*y+z*z):1));
        const px=w*.5+(right.x*x+right.y*y+right.z*z)*zoom;
        if(px< -25||px>w+25)continue;
        const py=h*.49+(down.x*x+down.y*y+down.z*z)*zoom;
        if(py< -25||py>h+25)continue;
        if(kind<6){
          const d=stars[i+5]*size;
          c.fillRect(px-d*.5,py-d*.5,d,d);
        }else{
          const radius=stars[i+5]*size*.5;
          c.globalAlpha=opacity*(.86+.13*Math.sin(time*.64+stars[i+6]));
          c.drawImage(this.lights[kind-6],px-radius,py-radius,radius*2,radius*2);
        }
      }
    }
    c.restore();
  }
}
