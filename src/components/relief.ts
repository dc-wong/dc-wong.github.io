import type {World} from './terrain';
import {faceRadius} from './elevation';
import {axes} from './spin';
const clamp=(n:number)=>Math.min(1,Math.max(0,n));
const rad=Math.PI/180,centralMeridian=-85;
const sinTilt=Math.sin(-18*rad),cosTilt=Math.cos(-18*rad);
// MGS MOLA MEGT90N000EB. Each globe face is sampled in the same Lambert
// projection as the display atlas, with 88 m elevation steps and overlap
// past the horizon. The front face looks toward 268° E, 59° S.
export const grid=640;

function elevation(map:Uint8Array,index:number,u:number,v:number){
  return ((1-v)*((1-u)*map[index]+u*map[index+1])+
    v*((1-u)*map[index+grid]+u*map[index+grid+1])-88)*.088;
}

let randomState=248281;
function rand(){
  randomState=(Math.imul(1664525,randomState)+1013904223)>>>0;
  return randomState/4294967296;
}
const lattice=Float32Array.from({length:65536},rand);
function noise(x:number,y:number){
  const a=Math.floor(x),b=Math.floor(y),k=(a+b*331)&65535;
  const dx=x-a,dy=y-b,u=dx*dx*(3-2*dx),v=dy*dy*(3-2*dy);
  return (1-v)*(lattice[k]*(1-u)+lattice[(k+1)&65535]*u)
    +v*(lattice[(k+331)&65535]*(1-u)+lattice[(k+332)&65535]*u);
}
function ridges(x:number,y:number){
  let f=0,gain=.5;
  for(let i=0;i<6;i++){
    f+=gain*noise(x,y);
    const next=1.61*x-1.29*y+29;
    y=1.29*x+1.61*y-65;x=next;gain*=.52;
  }
  return f;
}

// Natural Earth 1:110m land and lakes (public domain), rasterized only for
// geographic lookup. Land and lakes wrap at the antimeridian.
export function geography(coastlines:{land:number[][][];lakes:number[][][]}){
  const options:CanvasRenderingContext2DSettings={willReadFrequently:true};
  const ctx:CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D=typeof document==='undefined'
    ?new OffscreenCanvas(2048,1024).getContext('2d',options)!
    :Object.assign(document.createElement('canvas'),{width:2048,height:1024}).getContext('2d',options)!;
  const map=ctx.canvas;
  function rings(polygons:number[][][]){
    ctx.beginPath();
    for(const ring of polygons){
      for(let i=0;i<ring.length;i++){
        const [lon,lat]=ring[i],x=(180+lon)*map.width/360,y=(90-lat)*map.height/180;
        if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
      }
      ctx.closePath();
    }
    ctx.fill('evenodd');
  }
  rings(coastlines.land);
  ctx.globalCompositeOperation='destination-out';
  rings(coastlines.lakes);
  const raw=ctx.getImageData(0,0,map.width,map.height).data;
  const land=new Uint8Array(map.width*map.height);
  for(let i=0;i<land.length;i++)land[i]=raw[i*4+3];
  return land;
}

// Fractional coverage keeps a coastline finer than the source grid when the
// opening view magnifies the Great Lakes.
function coast(mask:Uint8Array,x:number,y:number){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
  const left=i&2047,right=(i+1)&2047,a=j*2048,b=a+2048;
  return ((1-v)*(mask[a+left]*(1-u)+mask[a+right]*u)
          +v*(mask[b+left]*(1-u)+mask[b+right]*u))/255;
}

// A short, soft ramp between two washes keeps the edges of the large
// shapes legible when the globe recedes to just a few pixels.
function wash(n:number){
  const t=clamp(n);
  return t*t*(3-2*t);
}

const pole=axes.mars;
const poleSpan=Math.hypot(pole.x,pole.y);

// Work in each pole's tangent plane. The ice retreats unevenly along
// the high ground, leaving wind-scoured troughs and detached snowfields.
function polarIce(x:number,y:number,z:number,altitude:number,rough:number,scree:number){
  const axial=x*pole.x+y*pole.y;
  const sinLatitude=axial+z*pole.z;
  if(Math.abs(sinLatitude)<.954)return 0;
  const south=sinLatitude>0;
  const east=(x*pole.y-y*pole.x)/poleSpan;
  const meridian=z*poleSpan-axial*pole.z/poleSpan;
  const u=east+(south?.017:-.009),v=meridian*(south?1.13:-1.04);
  const radius=Math.sqrt(u*u+v*v);
  const shelf=ridges(12*u+13,12*v-8)-.5;
  const height=clamp((altitude+(south?-1:5))*.42);
  const edge=(south?.12:.141)-radius+.092*shelf+.02*height;
  const drifts=.054*(rough-.5)+.022*scree;
  const snow=wash((edge+drifts+.012)*48);
  const frost=wash((edge+drifts*2.4+.087)*11);
  const cover=snow+.64*frost*(1-snow);
  if(!cover)return 0;
  const turn=radius*16+1.25*shelf;
  const c=Math.cos(turn),s=Math.sin(turn);
  const along=u*c-v*s,across=v*c+u*s;
  const layers=noise(along*41,across*14)+.19*(rough-.5);
  const ledge=noise(along*118+layers,across*24);
  const trough=wash((layers-.48)*3.4)*(.18+.54*ledge);
  return cover*(1-trough*wash((radius-.018)*22));
}

function cloudBank(x:number,y:number){
  const wave=noise(x*2.5+11,y*2.6);
  const wind=y+.28*wave+.052*Math.sin(x*3.4+2.1*y);
  const plume=noise(x*3.5+wave,wind*12+6);
  const fold=noise(x*11,wind*31+.83*plume);
  const curl=noise(x*32+fold,wind*57+fold*1.7);
  const wisps=noise(x*43+plume,wind*227+fold*5+curl);
  return .52*plume+.24*fold+.16*curl+.08*wisps;
}

// The Atlantic and south Pacific systems shear a common wind field. Pulling
// the projected coordinates into the eye also twists the thin cirrus above it.
function weather(u:number,v:number){
  const dx=u-(v<0?.552:-.93),dy=v-(v<0?-.965:.44);
  const d=dx*dx+dy*dy;
  if(d>.082)return cloudBank(u,v);
  const r=Math.sqrt(d),turn=3.21*wash(1-r/.285)*(v<0?1:-1);
  const a=Math.cos(turn),b=Math.sin(turn);
  const bank=cloudBank(u+dx*(a-1)-dy*b,v+dy*(a-1)+dx*b);
  return bank+.128*wash((.154-r)*10)-.39*wash((.023-r)*57);
}

// Two channels per texel travel with the wind. Earth stores coverage and
// sunlit relief. Mars stores low dust and high ice separately, at half scale.
export function terrainPlate(kind:World,diameter:number){
  const size=kind==='earth'?diameter:diameter/2;
  const air={size,cells:new Uint8ClampedArray(4*size*size)};
  return {kind,diameter,air,colors:new Uint8ClampedArray(8*diameter*diameter)};
}
type TerrainPlate=ReturnType<typeof terrainPlate>;
export type WeatherAtlas=TerrainPlate['air'];

function martianAir(cells:Uint8ClampedArray,i:number,x:number,y:number,z:number,rough:number,stroke:number){
  if(Math.abs(z)<.055)return;
  const fade=wash((Math.abs(z)-.055)*5);
  // Wind scours streamers off the ice shelf. They curve around the pole,
  // thinning as they leave the lee side of the plateau.
  if(y>0){
    const u=x-.09,v=y-.5;
    const r=Math.sqrt(u*u+v*v);
    if(r>.54)return;
    const plume=r+.04*(rough-.5)+.017*stroke;
    const shelf=plume+.04*Math.sin(12*u-6*v);
    const belt=wash(1-((shelf-.218)*21)**2)*wash(4*u-2*v+.34)
      +wash(1-((plume-.324)*27)**2)*wash(-3*u+3*v-.48);
    cells[i+1]=fade*belt*wash(.43+3*(rough-.5)+.74*stroke)*104;
    return;
  }
  // Long tapered wakes gather behind a denser, scalloped dust front.
  const east=z>0?x:-x;
  const along=east+(z>0?.19:.32);
  const across=y+(z>0?.835:.62)+along*(.11-.38*along);
  const grain=rough-.5;
  const eddy=noise(17*east,43*y+grain)-.5;
  const wake=across+.021*grain+.012*stroke+.009*Math.sin(29*along)+.016*eddy;
  const dust=1-(along*along*20+wake*wake*315)+1.45*grain+.3*stroke;
  const bank=1-((east-.234)**2*18+(y+.877-.135*east+.018*grain+.017*eddy)**2*680);
  const billows=wash(.55+grain*2+stroke*.68+eddy*.76);
  cells[i]=fade*billows*(wash(dust)*218+wash(bank+.6*grain)*157);
  const curl=.006*Math.sin(27*east)+.02*grain+.008*eddy;
  const cirrus=1-((east-.3)**2*10+(y+.67-.14*east+curl)**2*880);
  const plume=1-((east-.14)**2*11+(y+.925-.11*east+curl)**2*1700);
  const fibres=wash(.48+1.25*stroke+grain*2.1+.5*eddy);
  cells[i+1]=fade*fibres*(wash(cirrus+grain)*175+wash(plume+grain)*216);
}

export function terrainRows(target:TerrainPlate,landMask:Uint8Array,map?:Uint8Array,first=0,rows=target.diameter){
  const {kind,diameter,air,colors:data}=target;
  const width=diameter*2;
  const earth=kind==='earth',unit=1/(faceRadius*diameter),radius=1+1.5*unit;
  // Include a full texel diagonal past each circle. Even at a 45-degree
  // join all four bilinear samples should come from painted terrain.
  for(let line=first*2;line<(first+rows)*2;line++){
    const j=line>>1,face=line&1,side=face?-1:1;
    const ny=(j+.5-diameter*.5)*unit;
    if(Math.abs(ny)>=radius)continue;
    const edge=Math.sqrt(radius*radius-ny*ny);
    const start=Math.max(0,Math.floor(diameter*.5-edge/unit));
    const row=(j*width+diameter*face)*4;
    for(let i=start;i<diameter-start;i++){
      const nx=(i+.5-diameter*.5)*unit;
      const depth=1-nx*nx-ny*ny,k=Math.sqrt(1+depth);
      const x=nx*k,y=ny*k,z=side*depth,offset=row+i*4;
      // Crossfade two independently projected wind fields where they
      // overlap. Interpolating their coordinates would pinch the clouds
      // and geology into a mirrored streak at quarter turns.
      const blend=wash((.16-z)/.32),overlap=blend>0&&blend<1;
      const contrast=overlap?1/Math.sqrt(1-2*blend*(1-blend)):1;
      let a=0,b=0,rough=0,grit=0,stroke=0,spray=0,cloud=0,sunny=0,plate=0,scree=0;
      for(let layer=blend===1?1:0;layer<=(blend===0?0:1);layer++){
        const strength=(layer?blend:1-blend)*contrast;
        const scale=1.7/(.7+(layer?-z:z));
        const u=x*scale+(layer?.68+.26*y:0),v=y*scale+(layer?.35-.28*x:0);
        const m=noise(u*5,v*5+93),n=noise(u*6+17,v*7);
        const hills=ridges((u+.08*m)*24,(v+.09*n)*25);
        const wind=v+.18*m+.07*n+.03*hills;
        a+=strength*(m-.5);b+=strength*(n-.5);rough+=strength*(hills-.5);
        grit+=strength*(noise(u*640,v*620)-.5);
        stroke+=strength*(noise(u*32+n,wind*214+hills*3)-.5);
        if(earth){
          spray+=strength*(noise(u*99+hills,v*144+m*3)-.5);
          const bank=weather(u,v);
          cloud+=strength*(bank-.5);
          if(overlap||bank>.29)sunny+=strength*(weather(u+.005,v-.007)-.5);
        }else{
          plate+=strength*(ridges(u*4.8+hills*.72,v*5+m*.52)-.5);
          scree+=strength*(noise(47*u+hills,127*wind+hills*7)-.5);
        }
      }
      a+=.5;b+=.5;rough+=.5;
      let red,green,blue;
      if(earth){
        const latitude=Math.asin(-y*cosTilt+z*sinTilt)/rad;
        let longitude=centralMeridian+Math.atan2(x,z*cosTilt+y*sinTilt)/rad;
        if(longitude< -180)longitude+=360;
        const ix=(longitude+180)*2048/360+(rough-.5)*3+grit*.42;
        const iy=Math.min(1022,Math.max(0,(90-latitude)*1024/180+(a-.5)*1.5+grit*.35));
        const terrain=coast(landMask,ix,iy);
        const shelf=terrain<1&&iy>3&&iy<1019
          ?coast(landMask,ix-2,iy)+coast(landMask,ix+2,iy)+coast(landMask,ix,iy-2)+coast(landMask,ix,iy+2):0;
        const snow=wash((Math.abs(latitude)+rough*17-71)/8);
        const sand=Math.min(Math.abs(latitude-30)+Math.abs(longitude+112)*.58,
          Math.abs(latitude-23)+Math.abs(longitude-22)*.24,
          Math.abs(latitude+24)+Math.abs(longitude-132)*.58);
        const desert=clamp(1-sand/16+(rough-.5)*1.8);
        const height=.59*rough+.22*b+.16*a+.03*stroke;
        const meadow=wash((height-.445)*16),crest=wash((height-.60)*23);
        const grain=rough*37+stroke*17+grit*8;
        const soilR=1+grain+meadow*72+crest*66+desert*92+snow*156;
        const soilG=70+grain+meadow*51+crest*30+desert*27+snow*99;
        const soilB=63+grain-meadow*27+crest*9-desert*26+snow*106;
        const current=wash((a+b+rough-1.4)*1.72+.14*stroke);
        const shoal=clamp(shelf*.58);
        const foam=4*terrain*(1-terrain);
        const seaR=5+shoal*10,seaG=47+current*37+shoal*84,seaB=107+current*39+shoal*33;
        red=6+seaR+(soilR-seaR)*terrain+foam*52;
        green=10+seaG+(soilG-seaG)*terrain+foam*49;
        blue=31+seaB+(soilB-seaB)*terrain+foam*42;
        // A break in the cloud belt exposes the Great Lakes and the
        // western terminal on the high plains during ascent.
        const clear=(1-blend)*Math.max(wash(1-((x+.034)**2*37+(y+.865)**2*262)),
          wash(1-((x+.262)**2*116+(y+.832)**2*316)));
        cloud+=.5-.27*clear+.16*(rough-.5)+.058*spray+.037*stroke;
        if(cloud>.4){
          sunny+=.5-.27*clear;
          const cover=.32*wash((cloud-.45)*19)+.63*wash((cloud-.506)*25);
          const top=wash((cloud-.565)*18);
          const edge=wash((cloud-sunny-.015)*14);
          const glint=wash((cloud-sunny-.11)*15);
          const index=offset/2;
          air.cells[index]=255*cover;
          air.cells[index+1]=61+top*61+edge*47+glint*40+stroke*16+spray*15+grit*8;
        }
        red+=4;green+=17;blue+=29;
      }else{
        if(j%2===0&&i%2===0){
          const index=(j+face)*diameter+i;
          martianAir(air.cells,index,x,y,z,rough,stroke);
        }
        plate+=.5;
        let altitude=(plate-.39)*21+.7;
        let slope=0;
        if(map){
          const gx=Math.max(1,Math.min(grid-3,(nx*faceRadius+.5)*grid-.5));
          const gy=Math.max(1,Math.min(grid-3,(ny*faceRadius+.5)*grid-.5));
          const col=Math.floor(gx),row=Math.floor(gy),index=(face*grid+row)*grid+col;
          const tx=gx-col,ty=gy-row;
          altitude=elevation(map,index,tx,ty);
          const dx=elevation(map,index-1,tx,ty)-elevation(map,index+1,tx,ty);
          const dy=elevation(map,index-grid,tx,ty)-elevation(map,index+grid,tx,ty);
          // Pull a raking light into the tangent plane of the survey. The
          // radial derivative reverses on the second hemisphere.
          const sun=.78*x-.47*y-.42*z;
          const radial=side*(-.42-sun*z)*.5/(1+depth);
          const incidence=(dx*(.78-sun*x)+dy*(-.47-sun*y))/k-radial*(nx*dx+ny*dy);
          slope=incidence/(.72+Math.abs(incidence));
        }
        // The high southern plateaus are dry. The northern lowlands carry
        // an inland sea and a band of young growth along its flooded rim.
        const back=wash((.29-z)*1.24);
        const southern=9*wash((y+.58+.09*(rough-.5)+.05*(a-.5))*5);
        const northern=2.64+.94*(plate-.5)+.5*(b-.5);
        const floor=altitude+.4*(rough-.5)+.074*stroke+southern+(northern-southern)*back;
        const basin=wash((-1.48-floor)*1.3);
        const shore=wash(1-Math.abs(floor+1.85)*3.8);
        const grove=wash((-.36-floor)*.78)*(1-basin);
        const terrace=.64*rough+.36*plate+.07*stroke;
        const base=wash((terrace-.41)*18),sand=wash((terrace-.56)*22);
        const streak=wash((terrace-.64)*39);
        const rock=rough*27+stroke*19+grit*15+scree*18+slope*128+Math.max(-23,Math.min(21,altitude*2.8));
        const landR=125+37*base+38*sand+12*streak+rock*.91;
        const landG=35+30*base+31*sand+33*streak+rock*.61;
        const landB=20+11*base+11*sand+20*streak+rock*.42;
        const glitter=clamp(1.4*rough+.34*stroke-.16);
        const lagoon=wash((floor+3.91)*.51+.32*stroke);
        red=15+landR*(1-basin-grove)+grove*(42+58*glitter)+basin*11+shore*37;
        green=11+landG*(1-basin-grove)+grove*(81+49*glitter)+basin*(53+41*glitter+34*lagoon)+shore*57;
        blue=20+landB*(1-basin-grove)+grove*(33+36*glitter)+basin*(73+29*glitter+29*lagoon)+shore*37;
        const dust=wash((a*.49+rough*.31+plate*.20+.04*stroke-.59)*7);
        red+=33*dust;green+=36*dust;blue+=27*dust;
        const ice=polarIce(x,y,z,altitude,rough,scree);
        if(ice>0){
          const relief=slope*72+(rough-.5)*47+stroke*19+grit*11;
          red+=(205+relief-red)*ice;
          green+=(225+relief-green)*ice;
          blue+=(240+relief*.74-blue)*ice;
        }
      }
      data[offset]=red;data[offset+1]=green;data[offset+2]=blue;
      data[offset+3]=255;
    }
  }
}

