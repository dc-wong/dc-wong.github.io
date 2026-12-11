import {faceRadius} from './elevation';

const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(v:number)=>v*v*(3-2*v);

export function sequence(seed:number){
  return ()=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  };
}

const grain=Float32Array.from({length:16384},sequence(517));
function noise(x:number,y:number){
  const a=Math.floor(x),b=Math.floor(y),u=smooth(x-a),v=smooth(y-b),k=a+131*b;
  return (1-v)*((1-u)*grain[k&16383]+u*grain[(k+1)&16383])+
    v*((1-u)*grain[(k+131)&16383]+u*grain[(k+132)&16383])-.5;
}

// LRO/LOLA sampled on both overlapping hemispheres. Each step spans
// 80 m and 120 corresponds to a radius of 1737.4 km.
export const grid=512;

// The morning terminator crosses the eastern port during the close pass.
export function sunlight(x:number,y:number,z:number){
  return -.45*x-.88*y+.15*z;
}

function altitude(map:Uint8Array,x:number,y:number,face:number){
  const u=(.5+x*faceRadius)*grid-.5,v=(.5+y*faceRadius)*grid-.5;
  const a=Math.max(0,Math.min(grid-2,Math.floor(u)));
  const b=Math.max(0,Math.min(grid-2,Math.floor(v)));
  const tx=clamp(u-a),ty=clamp(v-b),i=a+(face*grid+b)*grid;
  const h=(1-ty)*(map[i]*(1-tx)+map[i+1]*tx)+ty*(map[i+grid]*(1-tx)+map[i+grid+1]*tx);
  return (h-120)*.08;
}

// Basalt flood plains of Imbrium, Procellarum and the eastern basins.
function basalt(x:number,y:number,rock:number,height:number){
  const a=x+.092*noise(x*11,y*11)+.041*rock;
  const b=y+.106*noise(y*14,x*14)+.044*rock;
  const bay=Math.min(
    ((a+.25)**2+1.2*(b+.53)**2)*9.1,
    ((a+.572)**2+.35*(b+.21)**2)*16.1,
    ((a+.793)**2+.61*(b+.028)**2)*49,
    ((a+.284)**2+.74*(b-.305)**2)*45,
    ((a+.13)**2+(b-.205)**2)*122,
    ((a-.236)**2+1.13*(b+.436)**2)*19,
    ((a-.444)**2+.99*(b+.13)**2)*24,
    ((a-.72)**2+.82*(b-.031)**2)*45,
    ((a-.794)**2+1.2*(b+.291)**2)*68,
    ((a-.54)**2+(b-.246)**2)*90
  );
  const basin=smooth(clamp(1.71-bay*1.48+.84*rock));
  return basin*smooth(clamp((.18-height)*.57+.24*rock));
}

function rays(x:number,y:number,scale:number,stone:number){
  const d=(x*x+y*y)*scale;
  if(d>1)return 0;
  const theta=Math.atan2(y,x);
  const ray=clamp(2.6*noise(theta*24+.86*stone,.56*stone)-.14);
  const streak=smooth(clamp(.56+1.15*stone));
  return (.088+ray*ray*streak*.32)*(1-d)/(1+d*23);
}

// The elevation file can be unavailable offline. Generate impact bowls
// in equal-area coordinates so their rims still narrow at the horizon.
function impact(u:number,v:number,cells:number){
  const x=u*cells,y=v*cells;
  const a=Math.floor(x),b=Math.floor(y),seed=a*79+b*907;
  const radius=.06+.28*grain[seed&16383]**2;
  const dx=x-a-.5+(grain[(seed+1)&16383]-.5)*(.97-2.8*radius);
  const dy=y-b-.5+(grain[(seed+2)&16383]-.5)*(.97-2.8*radius);
  const d=Math.sqrt(dx*dx+dy*dy)/radius;
  if(d>1.43)return 0;
  const rim=clamp(1-2.4*Math.abs(d-1)),bowl=smooth(clamp(1.7*(1-d)));
  return Math.min(3.8,radius*215/cells)*(.38*rim*rim-bowl+.58*clamp(1-3.9*d));
}

function scanline(size:number){
  return {
    z:new Float32Array(size),height:new Float32Array(size),
    tone:new Float32Array(size),shadow:new Float32Array(size)
  };
}
type Row=ReturnType<typeof scanline>;

function terrain(row:Row,j:number,face:number,map?:Uint8Array){
  const {z,height,tone}=row,n=z.length,side=face?-1:1;
  const b=((j+.5)/n-.5)/faceRadius;
  z.fill(0);
  for(let i=0;i<n;i++){
    const a=((i+.5)/n-.5)/faceRadius,d=a*a+b*b;
    if(d>(map?1.035:1.12))continue;
    const scale=z[i]=Math.sqrt(2-d),x=a*scale,y=b*scale,depth=side*(1-d);
    // The measured heights and the procedural regolith both continue
    // through the overlap, with no single antipode for the grain to fan out of.
    const near=smooth(clamp((depth+.12)/.24));
    let hills=0,rock=0,grit=0,dust=0,craters=0;
    for(let layer=near===0?1:0;layer<=(near===1?0:1);layer++){
      const weight=layer?1-near:near,k=Math.SQRT2/Math.sqrt(1+(layer?-depth:depth));
      const u=x*k+(layer?4.71:0),v=y*k+(layer?2.83:0);
      const stone=noise(61*u,61*v),ridge=noise(16*u,16*v);
      hills+=weight*ridge;rock+=weight*stone;
      grit+=weight*noise(232*u+stone,242*v+ridge);
      dust+=weight*noise(650*u,652*v);
      if(n>=256){
        if(!map)craters+=weight*(impact(u,v,9)+impact(v,-u,24));
        craters+=weight*(.68*impact(u,v,67)+.54*impact(v,-u,114));
      }
    }
    let h=map?altitude(map,a,b,face):-1.73+1.9*hills+.89*rock;
    const sea=near?near*basalt(x,y,hills+rock*.6,h):0;
    const highlands=1-.79*sea;
    h+=highlands*craters;
    height[i]=(h+highlands*(.123*grit+.126*dust))/1737.4;
    const plains=.904-.31*sea+.126*hills+.102*rock+.058*grit+.061*dust;
    tone[i]=plains+.024*h;
    if(near)tone[i]+=near*(rays(x+.141,y-.689,.93,rock)+rays(x+.338,y+.168,4.3,rock)
      +rays(x+.677,y+.399,18,rock)+rays(x-.785,y+.005,9,rock));
  }
}

// A scan along the solar azimuth keeps the nearest horizon height. Peaks
// project shadows across crater floors on the approach to the terminator.
function illuminate(pixels:Uint8ClampedArray,j:number,face:number,above:Row,row:Row,below:Row){
  const {z,height,tone,shadow}=row,n=z.length,b=((j+.5)/n-.5)/faceRadius;
  const slope=n*faceRadius*.5*2.7,side=face?-1:1;
  for(let i=0;i<n;i++){
    const scale=z[i];
    if(!scale)continue;
    const a=((i+.5)/n-.5)/faceRadius;
    const x=a*scale,y=b*scale,depth=side*(1-a*a-b*b);
    // Lift the two texture derivatives into the tangent plane. This keeps
    // shadows continuous across the eastern limb as the camera rounds it.
    const gx=((z[i+1]?height[i+1]:height[i])-(z[i-1]?height[i-1]:height[i]))*slope/scale;
    const gy=((below.z[i]?below.height[i]:height[i])-(above.z[i]?above.height[i]:height[i]))*slope/scale;
    const gz=-side*.5*(a*gx+b*gy)/scale;
    const radial=x*gx+y*gy+depth*gz;
    const normal=Math.sqrt(1+gx*gx+gy*gy+gz*gz-radial*radial);
    const incidence=sunlight(x,y,depth);
    const direct=(incidence*(1+radial)-sunlight(gx,gy,gz))/normal;
    const source=i-(j&1);
    const shade=above.z[source]?above.shadow[source]-Math.max(.015,incidence)*1.53/n:height[i];
    shadow[i]=Math.max(height[i],shade);
    const eclipse=clamp(1-(shade-height[i])*n*4);
    const light=clamp(direct)*smooth(clamp(incidence*19+.5))*eclipse;
    // A mix of diffuse and single scattering preserves the highlights
    // on the sunward lip. Earthshine turns the night side a cool slate.
    const backscatter=light/(light+.88);
    const sun=Math.sqrt(.46*light+.89*backscatter);
    const albedo=tone[i],shine=(.81+.21*clamp(depth)+.66*clamp(2.5*(direct-incidence)))*albedo;
    const value=albedo*sun;
    const warm=smooth(clamp((value-.41)*2));
    const k=4*((j*2+face)*n+i);
    pixels[k]=6+shine*22+value*225+warm*8;
    pixels[k+1]=10+shine*25+value*224+warm*3;
    pixels[k+2]=23+shine*33+value*221-warm*13;
    pixels[k+3]=255;
  }
}

// Reuse three scanlines for both faces. The previous row of the first
// hemisphere must never cast a shadow onto the top of the second.
export function lunarRelief(size:number,map?:Uint8Array){
  const pixels=new ImageData(2*size,size);
  let previous=scanline(size),row=scanline(size),next=scanline(size),line=0;
  return function render(deadline=Infinity):ImageData|undefined{
    while(line<size*2){
      const face=line<size?0:1,j=line-face*size;
      if(j===0){
        previous.z.fill(0);
        terrain(row,0,face,map);
      }
      if(j+1<size)terrain(next,j+1,face,map);
      else next.z.fill(0);
      illuminate(pixels.data,j,face,previous,row,next);
      const used=previous;previous=row;row=next;next=used;
      line++;
      if(line%4===0&&performance.now()>=deadline)return;
    }
    return pixels;
  };
}
