import {bitmap,readPixels,unpackWeather} from './weather';

self.onmessage=async ({data}:MessageEvent<{surface:Blob;weather?:Blob}>)=>{
  try{
    const [surface,air]=await Promise.all([
      bitmap(data.surface).then(readPixels),
      data.weather&&bitmap(data.weather).then(unpackWeather)
    ]);
    const transfer=[surface.data.buffer];
    if(air)transfer.push(air.cells.buffer);
    self.postMessage({surface,air},{transfer});
  }catch{
    // The main thread can use an HTML image when worker decoding is unavailable.
    self.postMessage(null);
  }
};
