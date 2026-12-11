// Each row stores eastward deltas in single bytes. The renderer has a
// procedural fallback if a survey is unavailable or gzip is unsupported.
export async function loadGrid(url:URL,size:number,faces=1){
  if(typeof DecompressionStream==='undefined')return;
  try{
    const response=await fetch(url);
    if(!response.ok||!response.body)return;
    const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
    const samples=new Uint8Array(await new Response(stream).arrayBuffer());
    if(samples.length!==size*size*faces)return;
    for(let j=0;j<samples.length;j+=size){
      for(let i=j+1;i<j+size;i++)samples[i]+=samples[i-1];
    }
    return samples;
  }catch{
    return;
  }
}

// Two Lambert equal-area hemispheres share the same x/y axes. A narrow
// overlap beyond the equator keeps bilinear samples inside the survey.
export const faceRadius=.49;
export function worldUV(x:number,y:number,z:number){
  const k=faceRadius/Math.sqrt(1+Math.abs(z));
  return {x:(z<0?.75:.25)+x*k*.5,y:.5+y*k};
}
