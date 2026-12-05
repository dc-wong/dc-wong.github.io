// Rasterize type once. The same characters make up both the density field
// and the short transmissions traveling between it and the copper current.
export const alphabet = " .,:;-~=+x*oO0@#<>|/\\[]";
const cell = 32;
const swatches = ['#72b7b0', '#dfa97e', '#fff0c9', '#456d6b', '#98633c', '#403a30'];
let sheet: HTMLCanvasElement | undefined;

function glyphSheet(){
  if(sheet)return sheet;
  const atlas=document.createElement('canvas');
  atlas.width=alphabet.length*cell;
  atlas.height=swatches.length*cell;
  const c=atlas.getContext('2d')!;
  c.font='500 25px ui-monospace, Menlo, Consolas, monospace';
  c.textAlign='center';c.textBaseline='middle';
  swatches.forEach((color,row)=>{
    c.fillStyle=color;
    for(let i=1;i<alphabet.length;i++)c.fillText(alphabet[i],(i+.5)*cell,(row+.5)*cell);
  });
  sheet=atlas;
  return atlas;
}

export function glyph(c:CanvasRenderingContext2D,char:string,x:number,y:number,size:number,tone:number,light:boolean){
  const i=alphabet.indexOf(char);
  if(i<1)return;
  const box=size*cell/25;
  c.drawImage(glyphSheet(),i*cell,(tone+(light?3:0))*cell,cell,cell,x-box/2,y-box/2,box,box);
}
