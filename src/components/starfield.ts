import type {Reach,Vector} from './reach';
import type {Aperture} from './orbital-arch';
import {axis,pole,center,farSky,atlasWidth,atlasHeight,halfBand,type GalacticSky} from './galaxy';

// The aperture and both stellar skies use the same lens as the planets.
// CPU work during a turn is limited to updating the two camera bases.
const portalTest=`
  uniform vec4 aperture;
  uniform vec2 incline;
  bool outside(vec2 p){
    if(aperture.z<=0.)return false;
    p-=aperture.xy;
    vec2 q=vec2(dot(p,incline),dot(p,vec2(-incline.y,incline.x)))/aperture.zw;
    return dot(q,q)>1.;
  }`;
const screenVertex=`
  attribute vec2 position;
  uniform vec2 viewport;
  uniform float focal;
  varying vec2 pixel;
  varying vec3 lens;
  void main(){
    pixel=(position+1.)*.5*viewport;
    vec2 v=viewport*vec2(.3,1.);
    lens=vec3((pixel-viewport*vec2(.5,.49))/focal,dot(pixel,v)/dot(v,v));
    gl_Position=vec4(position.x,-position.y,0.,1.);
  }`;
const cloudFragment=`
  precision highp float;
  uniform sampler2D density;
  uniform vec3 tint;
  uniform mat3 turn;
  varying vec2 pixel;
  varying vec3 lens;
  ${portalTest}
  void main(){
    if(outside(pixel))discard;
    float d=.25*dot(lens.xy,lens.xy);
    vec3 ray=turn*vec3(lens.xy,1.-d);
    float h=clamp(lens.z,0.,1.);
    vec3 color=mix(vec3(2.,7.,16.),vec3(8.,14.,27.),min(1.,h/.58));
    color=mix(color,vec3(20.,19.,37.),max(0.,(h-.58)/.42));
    if(abs(ray.y)<${halfBand}*(1.+d)){
      float q=ray.x/(abs(ray.x)+abs(ray.z));
      float angle=ray.z>=0.?q:(ray.x<0.?-2.:2.)-q;
      vec2 st=vec2(.5+.25*angle,.5+ray.y/(${halfBand*2}*(1.+d)));
      vec2 extent=vec2(${atlasWidth}.,${atlasHeight-1}.);
      vec2 dust=texture2D(density,(.5+st*extent)/(extent+1.)).ra*2.;
      color+=tint*(vec3(43.,61.,132.)*dust.x+vec3(58.,19.,-21.)*dust.y);
    }
    gl_FragColor=vec4(color/255.,1.);
  }`;
const pointVertex=`
  attribute vec4 position;
  attribute vec3 light;
  uniform vec3 eye;
  uniform vec2 viewport;
  uniform mat3 camera;
  uniform float focal,pitch,clock;
  varying vec3 spark;
  void main(){
    vec3 p=camera*(position.xyz-eye*position.w);
    float depth=max(.001,(position.w==0.?1.:length(p))+p.z);
    vec2 center=vec2(0.,.02)+vec2(4.,-4.)*focal*p.xy/(depth*viewport);
    gl_Position=vec4(center,p.z<.15?2.:0.,1.);
    float size=light.y*pitch;
    gl_PointSize=max(size+1.,2.);
    spark=vec3(light.x,size,light.x<5.5?1.:.86+.13*sin(clock+light.z));
  }`;
const pointFragment=`
  precision highp float;
  uniform vec2 canvas;
  uniform float scale;
  varying vec3 spark;
  ${portalTest}
  void main(){
    if(outside(vec2(gl_FragCoord.x,canvas.y-gl_FragCoord.y)/scale))discard;
    float kind=spark.x;
    vec2 p=(gl_PointCoord-.5)*max(spark.y+1.,2.);
    if(kind<5.5){
      vec2 area=clamp(vec2(.5+.5*spark.y)-abs(p),0.,1.);
      vec3 color=kind<.5?vec3(49,55,70):kind<1.5?vec3(75,77,89):
        kind<2.5?vec3(103,106,116):kind<3.5?vec3(107,123,152):
        kind<4.5?vec3(212,184,157):vec3(221,225,239);
      gl_FragColor=vec4(color*(area.x*area.y/255.),0.);
    }else{
      p*=2./spark.y;
      float r=length(p);
      vec3 hue=kind<6.5?vec3(.7,.78,1.):kind<7.5?vec3(1.,.81,.57):kind<8.5?vec3(.93,.91,1.):vec3(.63,.86,1.);
      vec2 g=abs(mat2(.994,.11,-.11,.994)*p);
      float glint=exp(-min(g.y*80.+g.x*4.,g.x*81.+g.y*5.));
      vec3 center=mix(vec3(1.),hue,smoothstep(.035,.1,r));
      float power=min(1.,1.55*exp(-12.*r*r-5.*r)+.25*exp(-3.6*r)+.56*glint);
      gl_FragColor=vec4(center*power*spark.z,0.);
    }
  }`;

export function compile(gl:WebGLRenderingContext,vs:string,fs:string){
  const program=gl.createProgram()!;
  const attach=(type:number,source:string)=>{
    const shader=gl.createShader(type)!;
    gl.shaderSource(shader,source);gl.compileShader(shader);
    gl.attachShader(program,shader);gl.deleteShader(shader);
  };
  attach(gl.VERTEX_SHADER,vs);attach(gl.FRAGMENT_SHADER,fs);
  gl.bindAttribLocation(program,0,'position');
  gl.linkProgram(program);
  return program;
}

export function starPrograms(gl:WebGLRenderingContext){
  return {clouds:compile(gl,screenVertex,cloudFragment),stars:compile(gl,pointVertex,pointFragment)};
}

const dot=(a:Vector,b:Vector)=>a.x*b.x+a.y*b.y+a.z*b.z;
function radial(v:Vector){return [dot(v,axis),dot(v,pole),dot(v,center)];}

export function starfield(gl:WebGLRenderingContext,quad:WebGLBuffer|null,{clouds,stars}:ReturnType<typeof starPrograms>){
  if(!gl.getProgramParameter(clouds,gl.LINK_STATUS)||!gl.getProgramParameter(stars,gl.LINK_STATUS)){
    gl.deleteProgram(clouds);
    gl.deleteProgram(stars);
    return;
  }
  function uniforms(program:WebGLProgram){
    const get=(key:string)=>gl.getUniformLocation(program,key);
    return {program,viewport:get('viewport'),aperture:get('aperture'),incline:get('incline'),focal:get('focal')};
  }
  const sky=uniforms(clouds),points=uniforms(stars);
  const tint=gl.getUniformLocation(clouds,'tint'),turn=gl.getUniformLocation(clouds,'turn');
  const light=gl.getAttribLocation(stars,'light'),eye=gl.getUniformLocation(stars,'eye');
  const camera=gl.getUniformLocation(stars,'camera'),pitch=gl.getUniformLocation(stars,'pitch');
  const clock=gl.getUniformLocation(stars,'clock'),scale=gl.getUniformLocation(stars,'scale');
  const canvas=gl.getUniformLocation(stars,'canvas');
  const map=gl.createTexture(),buffer=gl.createBuffer();
  let catalog:ReturnType<GalacticSky['catalog']>;
  return {
    draw(galaxy:GalacticSky,view:Reach,w:number,h:number,far:boolean,gate?:Aperture){
      const source=galaxy.catalog();
      if(!source)return false;
      gl.bindTexture(gl.TEXTURE_2D,map);
      if(source!==catalog){
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE_ALPHA,atlasWidth+1,atlasHeight,0,gl.LUMINANCE_ALPHA,gl.UNSIGNED_BYTE,source.density);
        gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
        gl.bufferData(gl.ARRAY_BUFFER,source.dots,gl.STATIC_DRAW);
        catalog=source;
      }
      const r=far?farSky(view.right):view.right,d=far?farSky(view.down):view.down;
      const f=far?farSky(view.forward):view.forward,e=far?farSky(view.eye):view.eye;
      function use(u:typeof sky){
        gl.useProgram(u.program);
        gl.uniform2f(u.viewport,w,h);gl.uniform1f(u.focal,view.focal);
        if(gate){
          gl.uniform4f(u.aperture,gate.x,gate.y,gate.rx,gate.r);
          gl.uniform2f(u.incline,Math.cos(gate.angle),Math.sin(gate.angle));
        }else gl.uniform4f(u.aperture,0,0,0,0);
      }
      if(gate){
        // Restrict the second sky to the opening, even on tile-based GPUs.
        const r=Math.max(gate.r,gate.rx)+2;
        const x=gl.drawingBufferWidth/w,y=gl.drawingBufferHeight/h;
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(Math.floor((gate.x-r)*x),Math.floor((h-gate.y-r)*y),Math.ceil(2*r*x)+1,Math.ceil(2*r*y)+1);
      }
      use(sky);
      gl.bindBuffer(gl.ARRAY_BUFFER,quad);
      gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
      gl.uniform3fv(tint,galaxy.tint(view.u));
      gl.uniformMatrix3fv(turn,false,[...radial(r),...radial(d),...radial(f)]);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      use(points);
      const ratio=gl.drawingBufferWidth/w;
      gl.uniform2f(canvas,gl.drawingBufferWidth,gl.drawingBufferHeight);
      gl.uniform1f(scale,ratio);
      gl.uniform1f(pitch,ratio*Math.min(1.18,Math.max(.85,view.focal/880)));
      gl.uniform1f(clock,view.time*.64);
      gl.uniform3f(eye,e.x,e.y,e.z);
      gl.uniformMatrix3fv(camera,false,[r.x,d.x,f.x,r.y,d.y,f.y,r.z,d.z,f.z]);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.vertexAttribPointer(0,4,gl.FLOAT,false,28,0);
      gl.enableVertexAttribArray(light);gl.vertexAttribPointer(light,3,gl.FLOAT,false,28,16);
      // The first bucket is unresolved dust. Its broad light is already
      // present in the atlas, so slower devices only need brighter points.
      const start=view.compact?source.compactStart:0;
      gl.drawArrays(gl.POINTS,start,source.dots.length/7-start);
      gl.disableVertexAttribArray(light);
      if(gate)gl.disable(gl.SCISSOR_TEST);
      return true;
    },
    dispose(){
      gl.deleteProgram(clouds);gl.deleteProgram(stars);
      gl.deleteTexture(map);gl.deleteBuffer(buffer);
    }
  };
}
