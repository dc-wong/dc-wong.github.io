import type {Point,Reach} from './reach';

const turn=2*Math.PI;
const smooth=(x:number)=>x*x*(3-2*x);
const spine=(x:number)=>-.55-2.1*Math.sin(x*.16+.30)-.47*Math.sin(x*.52+.7);
const width=640,height=440,span=14,depth=16;
const worldHeight=span*height/width;

// An extended star field at a single distant depth. Adjacent plates sample
// the same dust lanes in world coordinates; only the resolved stars are
// scattered per plate. Both layers are baked once per visit.
export class GalacticSky {
  private plates=new Map<number,HTMLCanvasElement>();
  private noise:Float32Array;
  constructor(private seed:number){
    this.noise=Float32Array.from({length:4096},(_,i)=>{
      const n=Math.sin(i*37.17+seed*.03)*27493.24;
      return n-Math.floor(n);
    });
  }
  private cloud(x:number,y:number){
    const a=Math.floor(x),b=Math.floor(y),u=smooth(x-a),v=smooth(y-b);
    const k=a+67*b,n=this.noise;
    return (1-v)*((1-u)*n[k&4095]+u*n[(k+1)&4095])+v*((1-u)*n[(k+67)&4095]+u*n[(k+68)&4095]);
  }
  private plate(col:number){
    const existing=this.plates.get(col);
    if(existing)return existing;
    let state=(this.seed+Math.imul(col+13,2654435761))>>>0;
    const rand=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
    const tile=document.createElement('canvas');tile.width=width;tile.height=height;
    const c=tile.getContext('2d')!,pixels=c.createImageData(width,height);
    const ridge=new Float32Array(width),rift=new Float32Array(width);
    for(let x=0;x<width;x++){
      const wx=span*(col+x/width);
      ridge[x]=spine(wx);rift[x]=.22*Math.sin(wx*1.55)+.16*Math.cos(wx*2.37);
      for(let y=0;y<height;y++){
        const wy=(y/height-.5)*worldHeight;
        const d=wy-ridge[x],edge=Math.max(0,1-(2*y/height-1)**8);
        if(Math.abs(d)>3.35)continue;
        const warp=this.cloud(wx*.57,wy*.81);
        const n=.56*this.cloud(wx*1.26+warp*2,wy*1.7)+.29*this.cloud(wx*3.4,wy*4.1+warp)+.15*this.cloud(wx*9,wy*12);
        const lane=d-rift[x]-(warp-.5)*.52;
        const extinction=1-.91*Math.exp(-lane*lane/.052);
        const warm=this.cloud(wx*.32+17,wy*.56+8);
        const density=Math.exp(-d*d*.69)*extinction*Math.max(0,n-.20)*edge;
        const k=4*(x+y*width);
        pixels.data[k]=116+81*warm+43*n;pixels.data[k+1]=100+48*warm+42*n;
        pixels.data[k+2]=199-59*warm+37*n;pixels.data[k+3]=Math.min(163,255*density*.88);
      }
    }
    c.putImageData(pixels,0,0);
    const star=(x:number,y:number,r:number,color:string,alpha:number)=>{
      c.globalAlpha=alpha;c.fillStyle=color;
      if(r<.75){c.fillRect(x,y,2*r,r*1.55);return;}
      if(r>1.35){
        const halo=c.createRadialGradient(x,y,0,x,y,r*6.7);
        halo.addColorStop(0,color);halo.addColorStop(.16,color+'6e');halo.addColorStop(1,color+'00');
        c.fillStyle=halo;c.fillRect(x-r*7,y-r*7,r*14,r*14);c.fillStyle='#fff1dc';
      }
      c.beginPath();c.arc(x,y,r,0,turn);c.fill();
    };
    const colors=['#ded9ff','#ffe1b7','#f9f0e4','#bfc8ff'];
    for(let i=0;i<4800;i++){
      const x=rand()*width,ix=Math.floor(x);
      const offset=Math.sqrt(-2*Math.log(Math.max(.000001,rand())))*Math.cos(turn*rand())*(.23+1.12*rand());
      if(Math.abs(offset-rift[ix])<.19&&rand()<.85)continue;
      const y=height*(.5+(ridge[ix]+offset)/worldHeight);
      const mag=rand();
      star(x,y,.18+mag**9*.82,colors[i%4],.22+.63*rand());
    }
    // Each asterism has a different angular span and hierarchy of magnitudes.
    for(let group=0;group<2;group++){
      const cx=width*(.23+.50*group+.07*rand()),cy=height*(.5+ridge[Math.floor(cx)]/worldHeight)+(group?1:-1)*(84+rand()*32);
      const members=4+Math.floor(3*rand());
      let x=cx-39,y=cy;
      for(let j=0;j<members;j++){
        const nextX=x+11+rand()*21,nextY=cy+(rand()-.5)*44;
        if(j){
          c.globalAlpha=.19;c.strokeStyle='#c3b1da';c.lineWidth=.65;c.beginPath();c.moveTo(x,y);c.lineTo(nextX,nextY);c.stroke();
        }
        x=nextX;y=nextY;
        star(x,y,j===1?2.05:j===3?1.41:.64+rand()*.45,colors[(j+group)%4],.93);
      }
    }
    this.plates.set(col,tile);return tile;
  }
  paint(c:CanvasRenderingContext2D,reach:Reach,w:number,h:number){
    // The distant band uses one tangent plane across the entire sky. Neighboring
    // plates therefore share pixel edges even at the steepest camera heading.
    const origin=reach.project({x:reach.x0,y:0,z:depth});
    const east=reach.project({x:reach.x0+.1,y:0,z:depth});
    const north=reach.project({x:reach.x0,y:.1,z:depth});
    const ax=(east.x-origin.x)*10,ay=(east.y-origin.y)*10;
    const bx=(north.x-origin.x)*10,by=(north.y-origin.y)*10;
    const left=Math.floor((reach.x0-35)/span),right=Math.ceil((reach.x0+38)/span);
    c.save();c.transform(ax,ay,bx,by,origin.x,origin.y);
    for(let col=left;col<=right;col++){
      const x=col*span-reach.x0;
      const px=origin.x+ax*x,py=origin.y+ay*x;
      if(px+ax*span+Math.abs(bx)*worldHeight<0||px-Math.abs(bx)*worldHeight>w)continue;
      if(py+Math.abs(ay)*span+Math.abs(by)*worldHeight<0||py-Math.abs(ay)*span-Math.abs(by)*worldHeight>h)continue;
      c.drawImage(this.plate(col),x,-worldHeight/2,span,worldHeight);
    }
    c.restore();
  }
}

// At the fork, the silk splits around the colonies and rejoins downstream.
// Beyond it, a tilted accretion ring gives the last turn a fixed destination.
export function drawCrossing(c:CanvasRenderingContext2D,reach:Reach,t:number,w:number,h:number,hitPaths:Point[][]){
  if(reach.hi>4&&reach.lo<12){
    for(let lane=0;lane<18;lane++){
      const hit=lane%4===0||lane===17?[] as Point[]:null;
      if(hit)hitPaths.push(hit);
      c.beginPath();
      for(let i=0;i<=77;i++){
        const u=i/77,s=4.5+7.5*u,b=reach.section(s),fan=Math.sin(Math.PI*u)**2;
        const v=lane/17;
        const p=reach.project({x:s,y:b.y+fan*(-1.08+.31*v+.12*Math.sin(7*u)),z:b.z+fan*(1.1+.66*v)});
        hit?.push(p);
        if(i)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);
      }
      c.strokeStyle=lane%4===0?'#dfc5ad67':'#ac9ec444';c.lineWidth=.73;c.stroke();
    }
  }
  const center={x:18.25,y:-.78,z:6.1},p=reach.project(center),r=reach.focal*1.65/p.z;
  if(p.x+r<0||p.x-r>w||p.y+r<0||p.y-r>h)return;
  c.save();const glow=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r*.76);
  glow.addColorStop(0,'#ffe2b9f2');glow.addColorStop(.032,'#ffc8a780');glow.addColorStop(.21,'#d6abcb28');glow.addColorStop(1,'#a385bb00');
  c.fillStyle=glow;c.fillRect(p.x-r,p.y-r,r*2,r*2);
  for(let k=0;k<14;k++){
    const radius=.77+.034*k;
    c.beginPath();
    for(let i=0;i<=95;i++){
      const a=turn*i/95,dx=radius*Math.cos(a),dy=radius*Math.sin(a);
      const q=reach.project({x:center.x+dx,y:center.y-.29*dx+.23*dy,z:center.z+.89*dy});
      if(i)c.lineTo(q.x,q.y);else c.moveTo(q.x,q.y);
      if((i+Math.floor(t*2)+k*7)%29===0){c.fillStyle='#ffe0acb0';c.fillRect(q.x,q.y,1.7,1.05);}
    }
    c.strokeStyle=k%4===0?'#e4c29b85':'#bdb1d143';c.lineWidth=.7;c.stroke();
  }
  c.restore();
}
