import type {WeatherAtlas} from './relief';
import type {Atlas} from './terrain';

// Alpha carries settlement lights, independently of the ground colour.
export const bitmap=(blob:Blob)=>createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'});

export function readPixels(image:Atlas){
  const {width,height}=image;
  const options:CanvasRenderingContext2DSettings={willReadFrequently:true};
  const ctx:CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D=typeof document==='undefined'
    ?new OffscreenCanvas(width,height).getContext('2d',options)!
    :Object.assign(document.createElement('canvas'),{width,height}).getContext('2d',options)!;
  ctx.drawImage(image,0,0);
  if('close' in image)image.close();
  return ctx.getImageData(0,0,width,height);
}

// The two grayscale planes are stacked vertically in each WebP to avoid
// chroma subsampling. Interleave once for the GPU and software renderer.
export function unpackWeather(image:Atlas):WeatherAtlas{
  const {width,height,data:pixels}=readPixels(image),size=width/2;
  const cells=new Uint8ClampedArray(width*height),half=pixels.length/2;
  for(let i=0,j=0;i<half;i+=4){
    cells[j++]=pixels[i];cells[j++]=pixels[i+half];
  }
  return {size,cells};
}
