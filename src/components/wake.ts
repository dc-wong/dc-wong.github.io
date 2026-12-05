import type {Point} from './reach';

export type Maneuver = {
  at:number;
  direction:Point;
  strength:number;
  bank:number;
};
export type Wake = Maneuver & {center:Point; size:number};

// A short outward stroke followed by a slower recovery; both ends have zero slope.
export function maneuverEnvelope(age:number){
  if(age<=0||age>=2.65)return 0;
  const u=age<.48?age/.48:1-(age-.48)/2.17;
  return u*u*(3-2*u);
}

export function wakeAt(wakes:readonly Wake[],x:number,y:number,time:number,phase:number){
  let ox=0,oy=0,alarm=0;
  for(const wake of wakes){
    const dx=x-wake.center.x,dy=y-wake.center.y;
    const heading=wake.direction,along=dx*heading.x+dy*heading.y;
    const across=dy*heading.x-dx*heading.y;
    const radius=Math.max(51,wake.size*2.7);
    const distance=Math.hypot(along*.83,across);
    if(distance>=radius)continue;
    const age=time-wake.at-distance/(175+wake.size*3.5);
    const amount=wake.strength*maneuverEnvelope(age)*(1-(distance/radius)**2)**2;
    if(amount===0)continue;
    // The sign picks a side of the moving hull. Only swimmers on the
    // dividing line need their own slight preference to choose a side.
    const side=Math.tanh(across/(radius*.16)+.42*Math.sin(phase));
    const drift=Math.max(25,wake.size*.90)*amount;
    ox+=drift*(.19*heading.x-side*heading.y);
    oy+=drift*(.19*heading.y+side*heading.x);
    alarm=Math.max(alarm,amount);
  }
  return {x:ox,y:oy,alarm};
}
