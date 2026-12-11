import {compile,starfield,starPrograms} from './starfield';
import type {Body} from './itinerary';
import type {Aperture} from './orbital-arch';
import {faceRadius} from './elevation';
import {axes,Spin,product} from './spin';
import type {WeatherAtlas} from './relief';
import type {PlanetPlate} from './terrain';
type Surface=PlanetPlate['surface'];

// Rotate the normal of each visible pixel back into the survey as the
// observer flies around the world.
const vertex=`
  attribute vec2 position;
  uniform vec2 viewport;
  uniform vec3 disc;
  varying vec2 normalXY;
  varying vec2 screen;
  void main(){
    normalXY = position * 1.115;
    screen = disc.xy + normalXY * disc.z;
    gl_Position = vec4((2. * screen / viewport - 1.) * vec2(1., -1.), 0., 1.);
  }`;
const fragment=`
  precision highp float;
  varying vec2 normalXY;
  varying vec2 screen;
  uniform mat3 rotation;
  uniform vec3 light;
  uniform sampler2D terrain;
  uniform sampler2D weather;
  uniform vec3 pole;
  uniform vec4 wind;
  uniform vec2 shearPhase;
  uniform vec4 portal;
  uniform vec2 inclination;
  uniform float size;
  uniform vec3 haze;
  uniform bool lunar,atmosphere,compact;
  vec2 atlasUV(vec3 n){
    return vec2(n.z>=0.?.25:.75,.5)+vec2(.245,.49)*n.xy*inversesqrt(1.+abs(n.z));
  }
  vec3 turn(vec3 p,vec3 axis,vec2 sc){
    vec3 tangent=cross(axis,p);
    return p+sc.x*tangent+sc.y*cross(axis,tangent);
  }
  // The largest shear is 0.028 radians. At this amplitude the second
  // order rotation is within 0.01 atlas pixels of the exact position.
  vec2 drift(vec2 offset,float shear){
    float halfSquare=.5*shear*shear;
    return vec2(offset.x*(1.-halfSquare)+(1.-offset.y)*shear,
                offset.y+(1.-offset.y)*halfSquare+offset.x*shear);
  }
  // Sample the previous location of this air mass. Zonal drift follows
  // the pole even when the world is spun or the camera banks.
  vec3 clouds(vec3 n,vec3 ground,float lit,float emission){
    vec2 flow=wind.xy;
    if(!compact)flow=drift(flow,shearPhase.y*cos(14.*dot(pole,n)+shearPhase.x));
    vec3 p=turn(n,pole,flow);
    // Advect each eye with its cloud bank and shear its outer bands.
    vec3 eye=p.y<0.?vec3(.410228,-.717156,.563383):vec3(-.716485,.338982,.609705);
    float core=smoothstep(.978,.994,dot(eye,p));
    vec2 cloud=texture2D(weather,atlasUV(p)).ra;
    if(core>0.&&!compact){
      vec3 spiral=turn(p,eye,vec2(p.y<0.?wind.z:-wind.z,wind.w));
      // Crossfade the rotating bands. Twisting UVs by a growing angle
      // would eventually wind the outskirts into ever finer stripes.
      cloud=mix(cloud,texture2D(weather,atlasUV(spiral)).ra,core);
    }
    float shadow=0.;
    if(!compact)shadow=texture2D(weather,atlasUV(normalize(p+vec3(.008,-.005,-.004)))).r;
    vec3 white=min(vec3(1.),vec3(.28,.475,.76)+cloud.y*vec3(1.,1.,.74));
    vec3 front=white*mix(vec3(.095,.135,.24),vec3(1.),lit);
    float cover=cloud.x*(.94-.72*emission);
    return mix(ground*(1.-.23*shadow*lit*(1.-core)),front,cover);
  }
  vec3 martianSky(vec3 n,vec3 ground,float lit,float emission){
    float shear=compact?0.:.02*sin(13.*dot(n,pole)+shearPhase.x);
    vec3 low=turn(n,pole,drift(wind.xy,shear));
    vec2 air=texture2D(weather,atlasUV(low)).ra;
    float dust=air.x,ice=air.y;
    if(!compact){
      vec3 high=turn(n,pole,drift(wind.zw,-.5*shear));
      ice=texture2D(weather,atlasUV(high)).a;
    }
    float lightLevel=.26+.74*lit;
    vec3 russet=mix(vec3(1.,.53,.29),vec3(1.,.84,.59),dust)*lightLevel;
    vec3 veil=vec3(.94,.93,.99)*lightLevel;
    return mix(mix(ground,russet,dust*(1.-.8*emission)),veil,ice);
  }
  void main(){
    float d = dot(normalXY,normalXY);
    if(d>=1. && (lunar || !atmosphere || d>1.244)) discard;
    if(portal.z > 0.){
      vec2 p = screen - portal.xy;
      vec2 local = vec2(dot(p, inclination), dot(p, vec2(-inclination.y,inclination.x))) / portal.zw;
      if(dot(local, local) > 1.) discard;
    }
    if(d>=1.){
      float t=(sqrt(d)-1.)/.115;
      bool blue=haze.b>.3;
      vec3 ice=blue?vec3(.82,.98,1.):vec3(1.,.91,.74);
      vec3 air=blue?vec3(.27,.62,1.):vec3(1.,.38,.19);
      vec3 far=blue?vec3(.09,.23,.69):vec3(.67,.16,.15);
      vec3 color=mix(mix(ice,air,smoothstep(0.,.12,t)),far,smoothstep(.09,.65,t));
      float density=clamp(.80*exp(-t*13.)+.21*exp(-t*2.8)-.013,0.,1.);
      gl_FragColor=vec4(color*density,density);
      return;
    }
    float depth = sqrt(1. - d);
    vec3 n = rotation * vec3(normalXY, depth);
    // The two atlas faces overlap around the limb. Even an edge-on
    // sliver samples its own terrain. The sun stays put during a drag.
    vec4 texel=texture2D(terrain,atlasUV(n));
    vec3 color=texel.rgb;
    float edge=1.-depth;
    float edge3=edge*edge*edge;
    if(!lunar){
      float emission=clamp(2.*(1.-texel.a),0.,1.);
      float incidence=dot(vec3(normalXY,depth),light);
      float day=clamp((incidence+.32)*1.16,0.,1.);
      float lit=haze.b>.3 ? day*(2.-day) : clamp(1.14*incidence+.50,0.,1.);
      vec3 night=haze.b>.3 ? vec3(.022,.048,.11) : vec3(.052,.032,.062);
      vec3 ground=mix(night+.13*texel.rgb,texel.rgb,lit);
      ground+=emission*(1.-lit)*vec3(1.13,.755,.35);
      if(haze.b>.3){
        ground=clouds(n,ground,lit,emission);
      }else{
        float polar=smoothstep(.89,.985,abs(dot(n,pole)));
        float frost=smoothstep(.25,.88,min(texel.g,texel.b));
        float bounce=.22+.45*smoothstep(-.68,-.32,incidence);
        ground+=polar*(1.-lit)*texel.rgb*(vec3(.063,.09,.15)+frost*bounce);
        ground=martianSky(n,ground,lit,emission);
      }
      float sun=smoothstep(-.63,.82,incidence);
      vec3 twilight = vec3(.018,.026,.063) + haze * (.14 + 1.07*sun);
      color = mix(ground,twilight,edge3*.72);
    }
    vec3 rim = haze * (edge3*edge3*edge);
    if(atmosphere && !lunar){
      vec3 glow=haze.b>.3?vec3(.82,.98,1.):vec3(1.,.91,.74);
      gl_FragColor=vec4(mix(color+rim,glow,smoothstep(.995,1.,d)),1.);
      return;
    }
    float alpha = min(1., (1. - d) * size);
    gl_FragColor = vec4((color + rim) * alpha, alpha);
  }`;

// On the software path the surface, city lights and solar exposure are
// constant until the user turns the world. Resample only wind between turns.
function softwareMap(source:Surface,compact:boolean){
  const canvas=document.createElement('canvas');
  const c=canvas.getContext('2d',{willReadFrequently:true})!;
  if(!(source instanceof ImageData)){
    canvas.width=Math.min(compact?1024:2048,source.width);
    canvas.height=Math.round(canvas.width*source.height/source.width);
    c.drawImage(source,0,0,canvas.width,canvas.height);
    source=c.getImageData(0,0,canvas.width,canvas.height);
  }
  const {data:pixels,height}=source;
  const size=canvas.width=canvas.height=Math.min(compact?288:512,height);
  const base=new Uint8ClampedArray(size*size*4),cover=new Uint8ClampedArray(size*size);
  return {compact,canvas,c,pixels,height,size,base,cover,disc:c.createImageData(size,size),pose:[] as number[],time:0};
}
const flatMaps=new WeakMap<Surface,ReturnType<typeof softwareMap>>();

// Same two overlapping hemispheres as atlasUV, with a scalar pixel index
// so a CPU frame never needs an object per sample.
function sample(face:number,x:number,y:number,z:number){
  const scale=faceRadius*face/Math.sqrt(1+Math.abs(z));
  return Math.floor(.5*face+y*scale)*(2*face)+Math.floor((z<0?1.5:.5)*face+x*scale);
}

export function flatGlobe(source:Surface,kind:Body['kind'],m:number[],time:number,air?:WeatherAtlas,compact=false){
  let map=flatMaps.get(source);
  if(!map||compact!==map.compact){map=softwareMap(source,compact);flatMaps.set(source,map);}
  const turning=map.pose!==m,elapsed=time-map.time;
  if(!turning&&(!air||(elapsed>=0&&elapsed<(compact?.72:.36))))return map.canvas;
  let wind=m;
  if(kind!=='moon'){
    const flow=new Spin(kind);
    flow.turn(time*(kind==='earth'?.0043:.0037));
    wind=product(m,flow.pose);
  }
  const {c,canvas,pixels,height,size,disc,base,cover}=map,output=disc.data;
  const earth=kind==='earth';
  for(let row=0;row<size;row++){
    const y=(row+.5)*2/size-1,span=1-y*y;
    const start=Math.ceil((1-Math.sqrt(span))*.5*size-.5);
    for(let col=start;col<size-start;col++){
      const x=(col+.5)*2/size-1,z=Math.sqrt(Math.max(0,span-x*x));
      const pixel=row*size+col,i=4*pixel;
      if(turning){
        const a=m[0]*x+m[3]*y+m[6]*z,b=m[1]*x+m[4]*y+m[7]*z,f=m[2]*x+m[5]*y+m[8]*z;
        const src=4*sample(height,a,b,f);
        const light=.78*x-.47*y-.42*z;
        const day=Math.min(1,Math.max(0,(light+.32)*1.16));
        const lit=kind==='moon'?1:earth?day*(2-day):Math.min(1,Math.max(0,1.14*light+.5));
        const lamp=2*(255-pixels[src+3]),albedo=.13+.87*lit;
        const polar=kind==='mars'&&Math.abs(a*axes.mars.x+b*axes.mars.y+f*axes.mars.z)>.92;
        const soil=polar&&pixels[src+2]>100?albedo+.44*(1-lit):albedo;
        base[i]=soil*pixels[src]+(1-lit)*(lamp+9);
        base[i+1]=soil*pixels[src+1]+(1-lit)*(.76*lamp+11);
        base[i+2]=soil*pixels[src+2]+(1-lit)*(.35*lamp+23);
        base[i+3]=255*albedo;
        cover[pixel]=.94*255-.72*lamp;
        output[i+3]=255;
      }
      if(!air){
        output[i]=base[i];output[i+1]=base[i+1];output[i+2]=base[i+2];
        continue;
      }
      const wx=wind[0]*x+wind[3]*y+wind[6]*z,wy=wind[1]*x+wind[4]*y+wind[7]*z;
      const index=2*sample(air.size,wx,wy,wind[2]*x+wind[5]*y+wind[8]*z);
      const density=air.cells[index]/255,high=air.cells[index+1],albedo=base[i+3]/255;
      if(earth){
        const opacity=density*cover[pixel]/255;
        output[i]=base[i]+opacity*((72+high)*albedo-base[i]);
        output[i+1]=base[i+1]+opacity*((121+high)*albedo-base[i+1]);
        output[i+2]=base[i+2]+opacity*((194+.74*high)*albedo-base[i+2]);
      }else{
        const veil=high/255;
        for(let k=0;k<3;k++){
          const soil=base[i+k],dust=(255-k*67)*albedo;
          output[i+k]=(soil+(dust-soil)*density)*(1-veil)+240*albedo*veil;
        }
      }
    }
  }
  c.putImageData(disc,0,0);map.pose=m;map.time=time;
  return canvas;
}

// Submit all three shader pairs before querying any link status. On drivers
// with parallel compilation the map loader and input can run in the meantime.
export function prepareGlobeLayer(canvas:HTMLCanvasElement,ready:(layer:GlobeLayer)=>void){
  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false});
  if(!gl){ready(undefined);return;}
  const parallel=gl.getExtension('KHR_parallel_shader_compile');
  const planet=compile(gl,vertex,fragment),sky=starPrograms(gl);
  const programs=[planet,sky.clouds,sky.stars];
  let job=0;
  const finish=()=>{
    if(gl.isContextLost())return;
    if(parallel&&programs.some(p=>!gl.getProgramParameter(p,parallel.COMPLETION_STATUS_KHR))){
      job=requestAnimationFrame(finish);
      return;
    }
    job=0;
    if(gl.getProgramParameter(planet,gl.LINK_STATUS))ready(globeLayer(gl,planet,sky));
    else{
      programs.forEach(p=>gl.deleteProgram(p));
      ready(undefined);
    }
  };
  finish();
  return ()=>{
    if(!job)return;
    cancelAnimationFrame(job);
    programs.forEach(p=>gl.deleteProgram(p));
  };
}

function globeLayer(gl:WebGLRenderingContext,program:WebGLProgram,sky:ReturnType<typeof starPrograms>){
  gl.useProgram(program);
  const uniform=(key:string)=>gl.getUniformLocation(program,key);
  const viewport=uniform('viewport'),disc=uniform('disc'),rotation=uniform('rotation');
  const portal=uniform('portal'),inclination=uniform('inclination'),size=uniform('size'),haze=uniform('haze');
  const light=uniform('light'),lunar=uniform('lunar'),atmosphere=uniform('atmosphere');
  const windAngles=uniform('wind'),shearPhase=uniform('shearPhase'),compact=uniform('compact');
  const weather=uniform('weather'),pole=uniform('pole');
  let time=0;
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const position=gl.getAttribLocation(program,'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const stars=starfield(gl,buffer,sky);
  const textures=new Map<Body['kind'],{texture:WebGLTexture;source:Surface;air?:WebGLTexture}>();
  const createMap=()=>{
    const texture=gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return texture;
  };
  return {
    stars,
    begin(){
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    surfaces(w:number,h:number,accelerated:boolean,clock:number,lowPower=false){
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
      gl.uniform2f(viewport,w,h);gl.uniform1i(atmosphere,accelerated?1:0);
      time=clock;
      gl.uniform1i(compact,lowPower?1:0);
    },
    draw(body:Body,source:Surface,gate?:Aperture,air?:WeatherAtlas){
      const {x,y,r,kind}=body;
      const previous=textures.get(kind);
      const texture=previous?.texture||createMap();
      gl.bindTexture(gl.TEXTURE_2D,texture);
      if(source!==previous?.source){
        if(source instanceof ImageData){
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,source.width,source.height,0,gl.RGBA,gl.UNSIGNED_BYTE,source.data);
        }else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
      }
      let wind=previous?.air;
      if(air&&kind!=='moon'){
        const axis=axes[kind];
        gl.uniform3f(pole,axis.x,axis.y,axis.z);
        // The global rotation and the storms' spin are common to every
        // weather sample. Evaluate both once per body, outside the shader.
        const earth=kind==='earth';
        const lower=(earth?-.0043:-.0037)*time;
        const upper=earth?.078*time+.26*Math.sin(time*.15):-.0071*time;
        gl.uniform4f(windAngles,Math.sin(lower),1-Math.cos(lower),Math.sin(upper),1-Math.cos(upper));
        gl.uniform2f(shearPhase,(earth?.049:.12)*time,earth?.028*Math.sin(.049*time):0);
        gl.activeTexture(gl.TEXTURE1);
        wind??=createMap();
        gl.bindTexture(gl.TEXTURE_2D,wind);
        if(source!==previous?.source){
          gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE_ALPHA,air.size*2,air.size,0,gl.LUMINANCE_ALPHA,gl.UNSIGNED_BYTE,air.cells);
        }
        gl.activeTexture(gl.TEXTURE0);
      }
      if(source!==previous?.source)textures.set(kind,{texture,source,air:wind});
      gl.uniform1i(weather,air?1:0);
      gl.uniform3f(disc,x,y,r);
      gl.uniform1f(size,r);
      gl.uniformMatrix3fv(rotation,false,body.rotation);
      const m=body.basis;
      gl.uniform3f(light,.78*m[0]-.47*m[1]-.42*m[2],.78*m[3]-.47*m[4]-.42*m[5],.78*m[6]-.47*m[7]-.42*m[8]);
      gl.uniform1i(lunar,kind==='moon'?1:0);
      if(kind==='earth')gl.uniform3f(haze,.2,.46,.59);
      else if(kind==='mars')gl.uniform3f(haze,.42,.21,.1);
      else gl.uniform3f(haze,.025,.027,.033);
      if(gate){
        gl.uniform4f(portal,gate.x,gate.y,gate.rx,gate.r);
        gl.uniform2f(inclination,Math.cos(gate.angle),Math.sin(gate.angle));
      }else gl.uniform4f(portal,0,0,0,0);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    },
    dispose(){
      stars?.dispose();
      textures.forEach(({texture,air})=>{
        gl.deleteTexture(texture);
        if(air)gl.deleteTexture(air);
      });
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    }
  };
}
export type GlobeLayer=ReturnType<typeof globeLayer>|undefined;
