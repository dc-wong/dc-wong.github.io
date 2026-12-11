// Optional art rebuild only. The website and npm run build use the checked-in
// maps. To rebake after changing the terrain or settlements, install
// playwright-core in your development environment and run
// CHROMIUM_PATH=/path/to/chromium node scripts/bake-atlases.cjs
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright-core');
const ts=require('typescript');

const source=path.resolve(__dirname,'../src');
const output=path.resolve(__dirname,'../public/assets/flight');
const read=file=>fs.readFileSync(path.join(source,file));
const modules=['elevation','spin','cities','relief','lunar-relief','lunar-cities'];

// Chromium supplies the same canvas and WebP encoder on every host. There is
// no web server, application rendering, or network access in this build.
async function bake(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try{
    const page=await browser.newPage({offline:true});
    await page.addScriptTag({content:'const modules = {}, require = id => modules[id];'});
    for(const name of modules){
      const source=read('components/'+name+'.ts').toString();
      const js=ts.transpile(source,{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS});
      await page.addScriptTag({content:`(exports=>{${js}})(modules['./${name}']={});`});
    }
    const inputs={
      shores:JSON.parse(read('content/coastlines.json')),
      moon:read('content/lola-global.bin').toString('base64'),
      mars:read('content/mola-global.bin').toString('base64')
    };
    await page.evaluate(async ({shores,moon,mars})=>{
      const unpack=(data,size)=>require('./elevation').loadGrid('data:application/gzip;base64,'+data,size,2);
      window.land=require('./relief').geography(shores);
      window.moon=await unpack(moon,require('./lunar-relief').grid);
      window.mars=await unpack(mars,require('./relief').grid);
      if(!window.moon||!window.mars)throw Error('Could not unpack elevation surveys');
    },inputs);
    fs.mkdirSync(output,{recursive:true});
    for(const [name,size,quality,wind] of [
      ['earth-preview',256,.72,144],['earth',832,.81,432],['earth-large',1472,.84,736],
      ['moon',704,.82],['moon-large',1120,.84],
      ['mars',864,.74,320],['mars-large',1504,.76,512]
    ]){
      const maps=await page.evaluate(({name,size,quality,wind})=>{
        const kind=name.split('-')[0];
        const context=(w,h)=>{
          const canvas=document.createElement('canvas');
          canvas.width=w;canvas.height=h;
          return canvas.getContext('2d',{willReadFrequently:true});
        };
        const encode=(ctx,q)=>ctx.canvas.toDataURL('image/webp',q).split(',')[1];
        const c=context(size*2,size);
        if(kind==='moon'){
          c.putImageData(require('./lunar-relief').lunarRelief(size,window.moon)(),0,0);
          require('./lunar-cities').paintLunarCities(c);
          return {[name]:encode(c,quality)};
        }
        const {terrainPlate,terrainRows}=require('./relief');
        const plate=terrainPlate(kind,size);
        terrainRows(plate,window.land,window.mars);
        const pixels=new ImageData(plate.colors,size*2,size);
        require('./cities').settlements(c,pixels,kind);
        c.putImageData(pixels,0,0);
        const maps={[name]:encode(c,quality)};
        if(!wind)return maps;
        // Store density and illumination as adjacent grayscale planes. Chroma
        // subsampling would otherwise cause colour bleeding between channels.
        const {air}=plate;
        const w=air.size*2,h=air.size;
        const both=context(w,h*2),data=new ImageData(w,h*2);
        for(let i=0;i<w*h;i++){
          for(let k=0;k<2;k++){
            const j=4*(i+k*w*h),v=air.cells[2*i+k];
            data.data[j]=data.data[j+1]=data.data[j+2]=v;
            data.data[j+3]=255;
          }
        }
        both.putImageData(data,0,0);
        const out=context(2*wind,2*wind);
        out.imageSmoothingQuality='high';
        out.drawImage(both.canvas,0,0,2*wind,2*wind);
        maps[name+'-weather']=encode(out,kind==='mars'?.86:.69);
        return maps;
      },{name,size,quality,wind});
      for(const [id,bytes] of Object.entries(maps)){
        const file=Buffer.from(bytes,'base64');
        if(file.toString('ascii',8,12)!=='WEBP')throw Error('WebP encoding failed for '+id);
        fs.writeFileSync(path.join(output,id+'.webp'),file);
        console.log(id,Math.round(file.length/1024)+' KiB');
      }
    }
  }finally{await browser.close();}
}
bake().catch(error=>{console.error(error);process.exitCode=1;});
