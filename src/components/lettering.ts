import {bound} from './itinerary';

// Read the real line breaks once, after the fonts have settled. This keeps the
// specks registered to the calligraphy even when the last word wraps on a phone.
function glyphs(text:HTMLElement,origin:number){
  const box=text.getBoundingClientRect(),w=text.offsetWidth,h=text.offsetHeight;
  if(!w||!h)return;
  const mask=document.createElement('canvas');
  mask.width=w;mask.height=h;
  const ctx=mask.getContext('2d',{willReadFrequently:true})!;
  const range=document.createRange(),nodes=document.createTreeWalker(text,NodeFilter.SHOW_TEXT);
  for(let node=nodes.nextNode();node;node=nodes.nextNode()){
    const style=getComputedStyle(node.parentElement!);
    ctx.font=[style.fontStyle,style.fontWeight,style.fontSize,style.fontFamily].join(' ');
    ctx.letterSpacing=style.letterSpacing;
    const metrics=ctx.measureText('Ag');
    for(const word of Array.from((node.textContent||'').matchAll(/\S+/g))){
      range.setStart(node,word.index);range.setEnd(node,word.index+word[0].length);
      const bounds=range.getBoundingClientRect();
      const base=Number.isFinite(metrics.fontBoundingBoxAscent)?(bounds.height+metrics.fontBoundingBoxAscent-metrics.fontBoundingBoxDescent)/2:bounds.height*.8;
      ctx.fillText(word[0],bounds.left-box.left,bounds.top-box.top+base);
    }
  }
  const ink=ctx.getImageData(0,0,w,h).data;
  const stride=Math.max(2,Math.floor(Math.sqrt(w*h/9600)));
  const points=[];
  for(let y=0;y<h;y+=stride)for(let x=0;x<w;x+=stride){
    if(ink[(y*w+x)*4+3]<90)continue;
    const seed=(Math.imul(x+71*y,2654435761)>>>0)/4294967296;
    const dx=(x/w-origin)/.8,dy=(y/h-.55)/1.6;
    points.push({x,y,phase:seed*Math.PI*2,along:Math.hypot(dx,dy),dx,dy});
  }
  return {points,w,h};
}

export class Lettering {
  private mask?:ReturnType<typeof glyphs>;
  private canvas?:HTMLCanvasElement;
  constructor(private text:HTMLElement,private origin=.5){}
  reset(){
    this.canvas?.remove();this.canvas=undefined;
    this.mask=undefined;
    this.text.parentElement!.removeAttribute('data-forming');
  }
  reveal(amount:number){
    const heading=this.text.parentElement!;
    if(amount<=0||amount>=1){
      if(this.canvas){this.canvas.remove();this.canvas=undefined;}
      heading.removeAttribute('data-forming');
      return;
    }
    this.mask??=glyphs(this.text,this.origin);
    if(!this.mask)return;
    const {points,w,h}=this.mask;
    if(!this.canvas){
      const dust=document.createElement('canvas');
      dust.setAttribute('aria-hidden','true');dust.className='type-dust';
      dust.width=w+172;dust.height=h+124;
      heading.append(dust);this.canvas=dust;
      heading.setAttribute('data-forming','');
    }
    const edge=amount*1.29;
    heading.style.setProperty('--origin',this.origin*100+'%');
    heading.style.setProperty('--edge',edge*100+'%');
    const c=this.canvas.getContext('2d')!;
    c.clearRect(0,0,w+172,h+124);
    c.fillStyle='#ffe0a0';
    for(const p of points){
      const t=bound((p.along-edge+.20)*2.3);
      if(t<=0||t>=1)continue;
      const k=t*(2-t);
      const x=p.x+86+k*(59*p.dx+25*Math.cos(p.phase+3*t));
      const y=p.y+62+k*(48*p.dy+23*Math.sin(p.phase-2*t));
      const size=1.04+.67*Math.cos(p.phase);
      c.globalAlpha=(1-t)*Math.min(1,t*17);
      c.fillRect(x,y,size,size);
    }
  }
}
