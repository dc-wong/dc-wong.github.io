export const dispatches=[
  ['Wow, you found the secret code…','You have spent waaaay too much time clicking around on this site.'],
  ['Anything to declare?','Five red stars, one borrowed starship, and absolutely no explanation.'],
  ['A transmission for the bronze pilot.','Your quarry has stopped to click another star. Take your time.'],
  ['A familiar face.','David, as seen from five stars away.']
];
const sites=[22,34,46,58,70,82,92].flatMap(y=>[9,23,37,51,65,79,91].map(x=>[x,y]));
export const initialRound={sites:[12,22,40],rails:[30,65],rewards:[0,1,2,3]};

export function openSites(hero:HTMLElement){
  const area=hero.getBoundingClientRect();
  const occupied=Array.from(hero.querySelectorAll('.identity-text h1,.identity-text p,[data-stop]'),el=>el.getBoundingClientRect());
  return sites.map((_,i)=>i).filter(i=>{
    const x=area.left+area.width*sites[i][0]/100,y=area.top+area.height*sites[i][1]/100;
    return occupied.every(r=>x<r.left-25||x>r.right+25||y<r.top-25||y>r.bottom+25);
  });
}

function shuffle<T>(source:T[]){
  const result=source.slice();
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}
export function placeStars(allowed:number[],previous:number[]){
  if(allowed.length<3)return previous; // Keep the last layout while the section is hidden or collapsed.
  const remaining=shuffle(allowed.filter(i=>!previous.includes(i)));
  const result:number[]=[];
  for(const i of remaining){
    if(result.every(j=>Math.hypot(sites[i][0]-sites[j][0],sites[i][1]-sites[j][1])>=16))result.push(i);
    if(result.length===3)return result;
  }
  return result.concat(remaining.filter(i=>!result.includes(i)),allowed.filter(i=>previous.includes(i))).slice(0,3);
}
export function nextRound(old:typeof initialRound,allowed:number[],first=false){
  // Keep a safe gutter around both lower stars. Moving on a circular interval
  // keeps each one at least a quarter of the page away from its last berth.
  const rails=old.rails.map(x=>8+((x-8+24+Math.random()*36)%84));
  let rewards=first?[]:old.rewards.slice(1);
  if(!rewards.length){
    rewards=shuffle(dispatches.map((_,i)=>i));
    if(!first&&rewards[0]===old.rewards[0])[rewards[0],rewards[1]]=[rewards[1],rewards[0]];
  }
  return {sites:placeStars(allowed,old.sites),rails,rewards};
}
export function starPosition(id:number,round:typeof initialRound){
  if(id>3)return {left:round.rails[id-4]+'%'};
  const [x,y]=sites[round.sites[id-1]];
  return {left:x+'%',top:y+'%'};
}
