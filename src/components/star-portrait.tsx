import React,{useEffect,useRef} from 'react';

// An open star chart, traced from the portrait. Only the changes in direction
// are joined. The missing spans of hair, jaw and jacket are negative space.
const constellations=[
  {color:'#acbddd',paths:[
    '32,218 35,123 92,62 175,23','92,62 131,77 198,43',
    '218,24 282,46 340,98 365,166','340,98 313,126',
    '79,239 119,182 173,163','219,160 253,150 307,193',
  ]},
  {color:'#e1b997',paths:[
    '46,273 38,300 54,354 71,344','38,300 56,313',
    '124,261 157,249 196,261','268,262 301,251 324,260',
    '135,292 163,282 193,296','266,298 289,285 314,293',
    '204,314 195,354 213,372','232,376 251,369 267,374',
    '176,407 209,400 237,403','188,418 220,433 250,427 278,410',
    '84,405 100,455 149,489','183,503 230,509 273,486 306,446',
    '334,402 345,341',
  ]},
  {color:'#ab9eb8',paths:[
    '-181,607 -110,558 4,521 68,474','4,521 -3,595 39,655',
    '79,471 118,539 177,595','136,526 207,565 260,535',
    '207,565 228,581 222,620','177,595 192,617 175,707',
    '294,486 333,534 438,563 537,594 603,651',
    '333,534 351,592 297,656','351,592 384,602',
  ]}
];
const stars=constellations.map(group=>({...group,paths:group.paths.map(path=>path.split(' ').map(pair=>pair.split(',').map(Number)))}));
const width=880,height=800,left=-228,top=-56;
function chart(c:CanvasRenderingContext2D){
  const hash=(n:number)=>{const a=Math.sin(n*78.233+14)*43758.545;return a-Math.floor(a);};
  const sky=c.createRadialGradient(222,312,12,222,312,540);
  sky.addColorStop(0,'#252330');sky.addColorStop(.62,'#171a27');sky.addColorStop(1,'#10121b');
  c.fillStyle=sky;c.fillRect(left,top,width,height);
  function point(x:number,y:number,r:number,ink:string){
    c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=ink;c.fill();
  }
  for(let i=0;i<390;i++)point(left+width*hash(i),top+height*hash(i+900),.32+.77*hash(i+300),'#9ba3bf7a');
  for(const {color,paths} of stars)for(const path of paths){
    const [first,...rest]=path;
    const last=path[path.length-1];
    const light=c.createLinearGradient(first[0],first[1],last[0],last[1]);
    light.addColorStop(0,color+'5e');light.addColorStop(.60,color+'bb');light.addColorStop(1,color+'80');
    c.strokeStyle=light;c.lineWidth=1.32;c.beginPath();c.moveTo(first[0],first[1]);
    for(const [x,y] of rest)c.lineTo(x,y);
    c.stroke();
  }
  const placed=new Set<string>();
  for(const {color,paths} of stars)for(const path of paths)for(const [x,y] of path){
    const key=x+','+y;if(placed.has(key))continue;placed.add(key);
    const mag=hash(7*x+y),r=1+mag**2*1.65;
    if(mag>.74){
      point(x,y,r*3.8,color+'15');point(x,y,r*1.95,color+'43');
      c.fillStyle=color+'83';c.fillRect(x-r*3,y-.46,r*6,.92);c.fillRect(x-.46,y-r*2.7,.92,r*5.4);
    }
    point(x,y,r,mag>.72?'#fff1de':color);
  }
  // Unjoined stars carry the gaze and the glint on the open smile.
  point(170,287,2.1,'#f5e2c5');point(285,291,2.2,'#f5e2c5');
  point(228,417,1.45,'#d8bda2');point(242,416,.8,'#ebd3b9');
}
export function StarPortrait(){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const c=ref.current?.getContext('2d');if(!c)return;
    c.setTransform(1.5,0,0,1.5,-left*1.5,-top*1.5);chart(c);
  },[]);
  return <canvas className="star-portrait" ref={ref} width={width*1.5} height={height*1.5} role="img" aria-label="An abstract constellation portrait of David Wong"/>;
}
