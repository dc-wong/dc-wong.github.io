export type Point={x:number;y:number};
export type Vector=Point&{z:number};

// East, south and the outward normal at the terrain map's central meridian.
export function meridian(world:Vector,eye:Vector){
  const x=world.x-eye.x,y=world.y-eye.y,z=world.z-eye.z;
  const horizontal=Math.hypot(x,z),d=Math.hypot(horizontal,y);
  const east={x:z/horizontal,y:0,z:-x/horizontal};
  const south={x:-x*y/(horizontal*d),y:horizontal/d,z:-z*y/(horizontal*d)};
  return [east,south,{x:-x/d,y:-y/d,z:-z/d}];
}

// Each row begins with its position in the journey. Cubic Hermite tangents
// in scroll distance preserve velocity between unevenly spaced shots.
export function track(progress:number,shots:number[][]){
  let i=0;
  while(i<shots.length-2&&progress>shots[i+1][0])i++;
  const a=shots[i],b=shots[i+1],before=shots[i-1]||a,after=shots[i+2]||b;
  const span=b[0]-a[0],t=Math.min(1,Math.max(0,(progress-a[0])/span));
  const values=[];
  for(let j=1;j<a.length;j++){
    const start=(b[j]-before[j])*span/(b[0]-before[0]);
    const end=(after[j]-a[j])*span/(after[0]-a[0]);
    values.push(a[j]+(b[j]-a[j])*t*t*(3-2*t)+t*(1-t)*((1-t)*start-t*end));
  }
  return values;
}

// One coordinate system for the camera, bodies, stations and traffic. +Y points
// down. Distances are compressed for a flight that fits in a few screens.
export const earth={x:5.48,y:13.93,z:9.07,radius:14};
export const moon={x:-35.1,y:-9.23,z:49.4,radius:6};
export const mars={x:-92.2,y:-4.07,z:107.9,radius:9.35};
export const crossing=.744;
const flight=[
  // Flight distance, position, heading, pitch, bank.
  [0,     0,     0,     0,     .454,    0,    -.016],
  [.052, .43,   -.28,  3.24,  .31,    .081, -.117],
  [.107,-1.0,  -1.16,  6.41,  -.254,   .044, -.281],
  [.174,-5.43, -3.61, 10.67,  -.862,  -.093, -.385],
  [.24,-10.42, -5.91, 14.73, -1.002,  -.194, -.247],
  [.323,-17.05,-8.07, 21.01,  -.644,  -.209, -.041],
  [.41,-23.34, -9.92, 29.64,  -.137,  -.14,   .125],
  [.49,-26.84,-11.12, 37.21,  -.098,  -.094,  .164],
  [.546,-27.6,-11.48, 42.92,  -.035,  -.012,  .036],
  [.596,-27.81,-11.53,48.24,  -.256,   .022, -.206],
  [.652,-30.01,-11.19,54.17,  -.589,   .018, -.355],
  [.706,-34.46,-10.84,58.47,  -.846,   .044, -.134],
  [crossing,-37.9,-10.7,61.3, -.885,   .036, -.029],
  [.767,-40.76,-10.57,63.65, -.975,   .01,    .049],
  [.809,-52.6, -10.18,73.6, -1.186,  -.008,   .156],
  [.863,-68.2, -10.11,85.6, -1.115,  -.034,   .22],
  [.917,-80.35,-11.45,94.8,  -.939,  -.01,    .137],
  [.96, -85.04,-12.82,99.7,  -.793,   .024,   .059],
  [1,   -87.38,-13.55,102.56, -.732,   .008,   .014]
];

export function courseAt(s:number):Vector{
  const [x,y,z]=track(s,flight);
  return {x,y,z};
}

function axes(yaw:number,pitch:number,roll:number){
  const cr=Math.cos(roll),sr=Math.sin(roll),cy=Math.cos(yaw),sy=Math.sin(yaw);
  const cp=Math.cos(pitch),sp=Math.sin(pitch);
  const right={x:cr*cy+sr*sy*sp,y:-sr*cp,z:-cr*sy+sr*cy*sp};
  const down={x:sr*cy-cr*sy*sp,y:cr*cp,z:-sr*sy-cr*cy*sp};
  const forward={x:sy*cp,y:sp,z:cy*cp};
  return {right,down,forward};
}

export function routePoint(s:number,rightOffset:number,downOffset:number,along=0):Vector{
  const [x,y,z,yaw,pitch,roll]=track(s,flight);
  const {right,down,forward}=axes(yaw,pitch,roll);
  return {x:x+right.x*rightOffset+down.x*downOffset+forward.x*along,
    y:y+right.y*rightOffset+down.y*downOffset+forward.y*along,
    z:z+right.z*rightOffset+down.z*downOffset+forward.z*along};
}
export const gateCenter=courseAt(crossing);
export const gateRadius=2.34;
// A tall view looks further above the local horizon to leave room for copy.
const phoneFraming=[
  [0,.025,-.066],[.112,.04,-.055],[.2,.28,-.264],[.295,.13,-.11],
  [.41,-.242,-.195],[.505,-.267,-.142],[.59,-.104,-.215],
  [.676,-.08,-.03],[crossing,0,0],[.814,.313,-.154],[.89,.16,-.08],[1,.05,-.05]
];

export function makeReach(w:number,h:number,distance:number,look:Point,time:number,compact=false){
  const u=Math.min(1,Math.max(0,distance/12));
  const [x,y,z,bearing,elevation,bank]=track(u,flight);
  const portrait=Math.min(1,Math.max(0,(1.13-w/h)*1.9));
  const [pan,tilt]=track(u,phoneFraming);
  const yaw=bearing+pan*portrait+look.x*.226;
  const pitch=elevation+tilt*portrait+look.y*.175;
  const roll=bank+look.x*.097;
  const {right,down,forward}=axes(yaw,pitch,roll);
  const eye={x:x+right.x*look.x*.64+down.x*look.y*.42,
    y:y+right.y*look.x*.64+down.y*look.y*.42,z:z+right.z*look.x*.64+down.z*look.y*.42};
  const focal=Math.max(w*.625,h*.787);
  const centerX=w*.5,centerY=h*.49;
  function camera(p:Vector):Vector{
    const dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z;
    return {x:dx*right.x+dy*right.y+dz*right.z,
      y:dx*down.x+dy*down.y+dz*down.z,z:dx*forward.x+dy*forward.y+dz*forward.z};
  }
  // A stereographic wide lens keeps every planetary limb circular all the way
  // to the edge of the viewport. The sky uses the inverse of the same lens.
  function scale(p:Vector){
    const q=camera(p);
    return 2*focal/Math.max(.001,Math.sqrt(q.x*q.x+q.y*q.y+q.z*q.z)+q.z);
  }
  function project(p:Vector){
    const q=camera(p);
    const zoom=2*focal/Math.max(.001,Math.sqrt(q.x*q.x+q.y*q.y+q.z*q.z)+q.z);
    return {x:centerX+q.x*zoom,y:centerY+q.y*zoom,z:q.z,scale:zoom};
  }
  function unproject(p:Point,depth:number):Vector{
    const a=(p.x-centerX)/(2*focal),b=(p.y-centerY)/(2*focal);
    const zoom=2*depth/(1-a*a-b*b);
    return {x:eye.x+a*zoom*right.x+b*zoom*down.x+depth*forward.x,
      y:eye.y+a*zoom*right.y+b*zoom*down.y+depth*forward.y,
      z:eye.z+a*zoom*right.z+b*zoom*down.z+depth*forward.z};
  }
  return {u,time,eye,right,down,forward,yaw,pitch,roll,focal,centerX,centerY,camera,scale,project,unproject,compact};
}
export type Reach=ReturnType<typeof makeReach>;
