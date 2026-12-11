// Limit backing-store pixels, never the CSS viewport, text or hit coordinates.
// Lower the limit monotonically so a borderline device won't repeatedly clear
// and reallocate all three full-screen buffers.
type Hints={hardwareConcurrency?:number;deviceMemory?:number;connection?:{saveData?:boolean;effectiveType?:string}};
// Fine rigging benefits from more samples than the shaded surfaces.
const density={planet:2.25,traffic:2.5,sky:1.5};
const limits=[
  {planet:2100000,traffic:2450000,sky:640000,dpr:2.5,idle:32},
  {planet:520000,traffic:810000,sky:320000,dpr:1.5,idle:48},
  {planet:255000,traffic:430000,sky:190000,dpr:1,idle:79},
];
export class RenderBudget {
  private tier:number;
  private missed=0;
  private readonly slowConnection:boolean;
  constructor(hints:Hints={}){
    this.tier=(hints.hardwareConcurrency??8)<=2||(hints.deviceMemory??8)<=4||hints.connection?.saveData?1:0;
    this.slowConnection=['slow-2g','2g','3g'].includes(hints.connection?.effectiveType??'');
  }
  get compact(){return this.tier>0;}
  get idleInterval(){return limits[this.tier].idle;}
  largeMaps(width:number,height:number,dpr:number){
    // A portrait crop shows just a slice of a globe sized to the long edge.
    return !this.compact&&!this.slowConnection&&Math.max(width,height)*Math.min(dpr,2)>1040;
  }
  software(){this.tier=Math.max(1,this.tier);}
  // Only compare consecutive active frames. A sleeping tab, an intentional
  // idle cadence, or a single shader compilation is not a speed sample.
  observe(interval:number){
    if(this.tier===limits.length-1||interval<=0||interval>1000)return false;
    this.missed=Math.max(0,this.missed+(interval>(this.compact?37:24)?1:-1));
    if(this.missed<4)return false;
    this.tier++;this.missed=0;
    return true;
  }
  dimensions(w:number,h:number,layer:'planet'|'traffic'|'sky',dpr:number){
    const limit=limits[this.tier];
    const ratio=Math.min(dpr,limit.dpr,density[layer],Math.sqrt(limit[layer]/(w*h)));
    return {width:Math.max(1,Math.round(w*ratio)),height:Math.max(1,Math.round(h*ratio))};
  }
  resize(w:number,h:number,sky:CanvasRenderingContext2D,planets:HTMLCanvasElement,traffic:CanvasRenderingContext2D){
    const resizeLayer=(canvas:HTMLCanvasElement,layer:'planet'|'traffic'|'sky')=>{
      const {width,height}=this.dimensions(w,h,layer,devicePixelRatio||1);
      if(canvas.width!==width)canvas.width=width;
      if(canvas.height!==height)canvas.height=height;
    };
    resizeLayer(sky.canvas,'sky');
    resizeLayer(planets,'planet');
    resizeLayer(traffic.canvas,'traffic');
    for(const ctx of [sky,traffic])ctx.setTransform(ctx.canvas.width/w,0,0,ctx.canvas.height/h,0,0);
  }
}
