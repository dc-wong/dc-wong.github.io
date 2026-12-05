// The loom extends in world space. Camera travel selects a length of it;
// neither edge of the cloth ends at the edge of the display.
export type Point={x:number;y:number};
export type Vector=Point&{z:number};
const tau=Math.PI*2;
export const seamOffset=(delta:number,span:number)=>delta-Math.round(delta/span)*span;

export function makeReach(w:number,h:number,distance:number,look:Point,time:number){
  // One downstream passage. Keep advancing while the bank slowly changes
  // elevation and the camera turns toward the neighboring reach.
  const u=Math.min(1,Math.max(0,distance/12)),s=u*u*(3-2*u);
  const x0=16.4*(.48*u+.52*s)+look.x*.023;
  const cameraY=-.18+.43*Math.sin(Math.PI*u)-.92*s+look.y*.018;
  const cameraZ=1.24*s;
  const yaw=.25*s+.21*Math.sin(Math.PI*u);
  const pitch=-.055*Math.sin(Math.PI*u)+.145*s;
  const roll=-.026-.052*Math.sin(Math.PI*u)+.048*s;
  const cr=Math.cos(roll),sr=Math.sin(roll),cy=Math.cos(yaw),sy=Math.sin(yaw);
  const cp=Math.cos(pitch),sp=Math.sin(pitch);
  const focal=Math.max(w*.63,h*.84);
  function project(p:Vector):Vector {
    const dx=p.x-x0,dy=p.y-cameraY,dz=p.z-cameraZ;
    const x=dx*cy-dz*sy,forward=dx*sy+dz*cy;
    const y=dy*cp-forward*sp,z=Math.max(.45,dy*sp+forward*cp);
    return {x:w*.50+(x*cr-y*sr)*focal/z,y:h*.49+(x*sr+y*cr)*focal/z,z};
  }
  function unproject(p:Point,depth:number):Vector{
    const px=(p.x-w*.50)*depth/focal,py=(p.y-h*.49)*depth/focal;
    const x=px*cr+py*sr,up=py*cr-px*sr;
    const y=up*cp+depth*sp,forward=depth*cp-up*sp;
    return {x:x0+x*cy+forward*sy,y:cameraY+y,z:cameraZ+forward*cy-x*sy};
  }
  function section(s:number){
    const a=s*.70+.14*Math.sin(s*.42);
    const y=.20-.67*Math.sin(a-.54)+.22*Math.cos(s*1.14-.32)+.035*Math.sin(a-time*.24);
    const z=3.63+.85*Math.sin(s*.51-.96)+.48*Math.cos(s*.83-.52);
    const width=.24+.15*(1+Math.cos(s*.85-.64))+.085*Math.cos(s*.48);
    const cant=.27+.19*Math.sin(.79*s+time*.095);
    return {s,y,z,width,cant};
  }
  function worldThread(slice:ReturnType<typeof section>,v:number,strain=0){
    // A shallow camber and positive, bounded width keep the weave open.
    // Fine lateral threads tighten into selvedges without twisting across one another.
    const {s,y,z,width,cant}=slice;
    const camber=(1-v*v)*(.10+.055*Math.sin(s*.77));
    const ripple=.027*Math.sin(s*1.8+v*2.2-time*.48)+strain*.055;
    return {x:s+.12*v*width*Math.sin(s*.61),y:y+v*width*(.72+cant)+camber+ripple,
      z:z+v*width*(.45+cant)-camber*.78};
  }
  function thread(slice:ReturnType<typeof section>,v:number,strain=0){
    return project(worldThread(slice,v,strain));
  }
  const radius=Math.max(9,w/focal*6);
  return {x0,focal,project,unproject,section,thread,worldThread,lo:x0-radius,hi:x0+radius};
}
export type Reach=ReturnType<typeof makeReach>;
const hash=(n:number)=>{const raw=Math.sin(n*71.3+1.2)*42751.9;return raw-Math.floor(raw);};

export function distantLight(c:CanvasRenderingContext2D,reach:Reach,w:number,h:number,light:boolean,time:number){
  const first=Math.floor(reach.lo),last=Math.ceil(reach.hi);
  for(let cell=first;cell<=last;cell++)for(let i=0;i<32;i++){
    const n=cell*37+i;
    const p=reach.project({x:cell+hash(n+53),y:(hash(n+117)-.5)*14,z:4+hash(n+23)*22});
    if(p.x<0||p.x>w||p.y<0||p.y>h)continue;
    c.fillStyle=(light?'rgba(124,87,60,':'rgba(227,211,180,')+(.12+hash(n+65)*.34)+')';
    c.fillRect(p.x,p.y,Math.max(.6,1.6- p.z*.04),1);
    // A few fixed distant light sources resolve through the dust. Their
    // diffraction stays still while the much closer travelers cross them.
    const magnitude=hash(n+197);
    if(magnitude>.966){
      const strength=(magnitude-.966)/.034,twinkle=.84+.16*Math.sin(time*.46+n);
      const r=(3.8+6*strength)*twinkle;
      const glow=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
      glow.addColorStop(0,light?'#8e756787':'#fff3dfdf');
      glow.addColorStop(.18,light?'#987d693a':n%2?'#eac8b957':'#cec6ff64');glow.addColorStop(1,'#baa9e000');
      c.fillStyle=glow;c.fillRect(p.x-r,p.y-r,r*2,r*2);
      if(strength>.38){
        c.strokeStyle=light?'#92857b60':'#e8d9cd8a';c.lineWidth=.62;c.beginPath();
        c.moveTo(p.x-r*.70,p.y);c.lineTo(p.x+r*.70,p.y);
        c.moveTo(p.x,p.y-r*.49);c.lineTo(p.x,p.y+r*.49);c.stroke();
      }
    }
  }
}

export function selvage(v:number,s:number,t:number){
  // A slight fan between alternate bundles catches the light along the bias.
  return v+.032*(1-v*v)*Math.sin(v*tau*2+s*.68-t*.12);
}
