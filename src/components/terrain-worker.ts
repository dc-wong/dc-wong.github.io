import {gasAtlas} from './galaxy';

// Transfer ownership of the completed sky instead of rebuilding each star
// when its density map reaches the main thread.
self.onmessage=({data:seed}:MessageEvent<number>)=>{
  const sky=gasAtlas(seed);
  self.postMessage(sky,{transfer:Object.values(sky).map(view=>view.buffer)});
};
