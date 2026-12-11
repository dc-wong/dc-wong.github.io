import {courseAt,mars,meridian,type Vector} from './reach';
import {axes} from './spin';

type MoonName='Phobos'|'Deimos';
const turn=2*Math.PI;
const [east,south,outward]=meridian(mars,courseAt(1));
const pole=axes.mars;
// The survey stores the south pole. Its opposite in world coordinates is the
// angular momentum direction for a prograde orbit.
const north={
  x:-(east.x*pole.x+south.x*pole.y+outward.x*pole.z),
  y:-(east.y*pole.x+south.y*pole.y+outward.y*pole.z),
  z:-(east.z*pole.x+south.z*pole.y+outward.z*pole.z)
};
const horizontal=Math.hypot(north.x,north.z);
const equator={x:north.z/horizontal,y:0,z:-north.x/horizontal};
const tangent={x:north.y*equator.z,y:horizontal,z:-north.y*equator.x};

function moonOrbit(name:MoonName,radius:number,distance:number,period:number,phase:number,inclination:number){
  const sin=Math.sin(inclination*Math.PI/180),cos=Math.cos(inclination*Math.PI/180);
  const rising={x:tangent.x*cos+north.x*sin,y:tangent.y*cos+north.y*sin,z:tangent.z*cos+north.z*sin};
  function position(time:number):Vector{
    const angle=phase+time*turn/period;
    const u=distance*Math.cos(angle),v=distance*Math.sin(angle);
    return {x:mars.x+u*equator.x+v*rising.x,y:mars.y+u*equator.y+v*rising.y,z:mars.z+u*equator.z+v*rising.z};
  }
  return {name,radius,period,position};
}

// Distances are compressed and silhouettes enlarged for the flight camera.
// Relative size, low inclinations and the nearly 4:1 period ratio follow
// JPL's satellite physical parameters and mean orbital elements.
export const martianMoons=[
  moonOrbit('Phobos',.46,1.60*mars.radius,216,4.59,1.1),
  moonOrbit('Deimos',.258,2.19*mars.radius,856,4.88,1.8)
];
