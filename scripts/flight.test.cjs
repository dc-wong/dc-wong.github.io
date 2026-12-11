const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

// Load the same TypeScript used by the page, without a browser or a second build.
require.extensions['.ts'] = (mod, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const options = {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020};
  mod._compile(ts.transpile(source, options), filename);
};
const {makeReach, earth, moon, mars, crossing, gateRadius} = require('../src/components/reach');
const {OrbitalArch} = require('../src/components/orbital-arch');
const {apertureDistance} = require('../src/components/itinerary');
const {fleetAt} = require('../src/components/orbital-fleet');
const layouts = [[320,568], [390,844], [844,390], [768,1024], [1366,830], [2560,1080]];

test('the lens stays clear of every world and taps land on the projected ray', () => {
  for (const [w,h] of layouts) {
    for (const look of [{x:0,y:0}, {x:-.5,y:.5}, {x:.5,y:-.5}]) {
      for (let i=0; i<=500; i++) {
        const view = makeReach(w,h,12*i/500,look,0);
        for (const body of [earth, moon, mars]) {
          const {x,y,z} = view.camera(body);
          assert.ok(Math.hypot(x,y,z)>body.radius, 'camera entered a world at ' + view.u);
        }
        const tap = {x:w*(i%7)/6,y:h*(i%13)/12};
        const hit = view.project(view.unproject(tap,4));
        assert.ok(Math.hypot(hit.x-tap.x,hit.y-tap.y)<1e-6);
      }
    }
  }
});

test('visible ships fly bow first on the outbound journey', () => {
  for (const [w,h] of layouts) {
    const formation = u => fleetAt(u,40*u,w/h,true);
    let checks = 0;
    for (let i=1; i<1000; i++) {
      const u = i/1000;
      const view = makeReach(w,h,12*u,{x:0,y:0},40*u);
      const before = formation(u-.0001), after = formation(u+.0001);
      for (const {origin,bow,id} of formation(u)) {
        const p = view.project(origin);
        if (p.z<=0 || p.x<0 || p.x>w || p.y<0 || p.y>h) continue;
        const a = before.find(s=>s.id===id), b = after.find(s=>s.id===id);
        if (!a || !b) continue;
        const dx = b.origin.x-a.origin.x, dy = b.origin.y-a.origin.y, dz = b.origin.z-a.origin.z;
        const alignment = (dx*bow.x+dy*bow.y+dz*bow.z) / Math.hypot(dx,dy,dz);
        assert.ok(alignment>Math.cos(5*Math.PI/180), 'heading of ship '+id+' at '+u+' on '+w+'x'+h);
        checks++;
      }
    }
    assert.ok(checks>0,'no traffic visible');
  }
});

const {Spin,identity,axes,longitude} = require('../src/components/spin');
const {worldUV} = require('../src/components/elevation');
const {ports,terminals,liftSites} = require('../src/components/cities');
const {transferPath,handoff} = require('../src/components/transfer');
const {lunarOrbits} = require('../src/components/lunar-relays');
const {martianMoons} = require('../src/components/martian-orbits');
const {terrainPlate,terrainRows} = require('../src/components/relief');

test('all drags respect the surveyed polar axis, even on a banked camera', () => {
  for(const kind of ['earth','mars']){
    const spin=new Spin(kind),axis=axes[kind];
    const bank=[0,-1,0,1,0,0,0,0,1];
    spin.grab({x:0,y:0},0,{x:0,y:0,r:100,basis:bank},100,false);
    for(let i=1;i<=300;i++){
      spin.drag({x:200*Math.sin(i*.07),y:150*Math.cos(i*.14)},i/60);
      const m=spin.pose;
      for(let row=0;row<3;row++){
        const k=row*3;
        const pole=m[k]*axis.x+m[k+1]*axis.y+m[k+2]*axis.z;
        assert.ok(Math.abs(pole-[axis.x,axis.y,axis.z][row])<1e-10);
      }
    }
    assert.ok(Math.abs(spin.angle)>.1);
    spin.turn(2*Math.PI-spin.angle);
    spin.pose.forEach((n,i)=>assert.ok(Math.abs(n-identity[i])<1e-9));
  }
});

test('all silk terminals take their turn without a jump at the date line', () => {
  for(const kind of ['earth','mars']){
    const angle=site=>longitude(axes[kind],site);
    const first=angle(terminals[kind][0]);
    for(const site of terminals[kind]){
      assert.ok(ports[kind].includes(site));
      const center=first-angle(site);
      const before=handoff(kind,center+1e-6),after=handoff(kind,center-1e-6);
      assert.equal(before.incoming,site);
      assert.equal(after.outgoing,site);
      assert.ok(before.share>.99999&&after.share<.00001);
    }
    for(const site of liftSites[kind])assert.ok(ports[kind].includes(site));
  }
});

test('a flick coasts independently of refresh rate, a stationary release stops', () => {
  const move = (fps,hold) => {
    const spin = new Spin('earth');
    spin.grab({x:10,y:10},0,{x:10,y:10,r:120,basis:identity},120,false);
    spin.drag({x:30,y:45},.1);
    spin.release(.1+hold,false);
    const before=spin.pose;
    for(let i=0;i<fps;i++)spin.step(1/fps);
    return {before,after:spin.pose};
  };
  const a=move(30,0),b=move(120,0),c=move(60,1);
  assert.notDeepEqual(a.before,a.after);
  a.after.forEach((n,i)=>assert.ok(Math.abs(n-b.after[i])<1e-9));
  assert.deepEqual(c.before,c.after);
});

test('both sides of each atlas contain settlements inside the sampled face', () => {
  for(const towns of Object.values(ports)){
    let near=0,far=0;
    for (const {x,y,z=Math.sqrt(1-x*x-y*y)} of towns) {
      const uv=worldUV(x,y,z);
      assert.ok(Math.abs(Math.hypot(x,y,z)-1)<1e-6);
      assert.ok(Math.hypot((uv.x-(z<0?.75:.25))*2,uv.y-.5)<.5);
      if(z<0)far++;else near++;
    }
    assert.ok(near>5 && far>5);
  }
});

test('the full width of the transfer lane clears lunar terrain', () => {
  for (const {x,y,z,width} of transferPath) {
    assert.ok(Math.hypot(x-moon.x,y-moon.y,z-moon.z)-width*1.75>moon.radius+.8);
  }
});

// The unsteered camera occupies the center of the gate and faces down its
// axis at the crossing. Its local z is signed distance from the ring plane.
const gateView = makeReach(1366,830,12*crossing,{x:0,y:0},0);
const gatePlaneIndex = transferPath.findIndex(point => Math.abs(gateView.camera(point).z)<1e-7);

test('both halves of the silk meet in the bore and clear its side walls', () => {
  assert.ok(gatePlaneIndex>0 && gatePlaneIndex<transferPath.length-1, 'missing shared sample at the ring plane');
  const positions = transferPath.map(point => gateView.camera(point));
  const boreRadius = .88*gateRadius;
  for (const [i,point] of positions.entries()) {
    if (i!==gatePlaneIndex) {
      assert.equal(Math.sign(point.z),Math.sign(i-gatePlaneIndex),'the silk must cross the plane just once');
    }
    if (Math.abs(point.z)<gateRadius*.5) {
      assert.ok(Math.hypot(point.x,point.y)+1.75*transferPath[i].width<boreRadius,
        'the full lane, including shoulder lights, must fit inside the barrel');
    }
  }
  for (const i of [gatePlaneIndex-1,gatePlaneIndex]) {
    const a=positions[i], b=positions[i+1];
    const across=Math.hypot(b.x-a.x,b.y-a.y), along=b.z-a.z;
    assert.ok(across < along*Math.tan(10*Math.PI/180),'silk turns across the mouth of the gate');
  }
});

test('the projected crossing stays inside the portal when approaching and scrolling back', () => {
  assert.ok(gatePlaneIndex>=0,'missing crossing');
  const crossingPoint=transferPath[gatePlaneIndex];
  for (const [width,height] of layouts) {
    const arch=new OrbitalArch();
    for (const look of [{x:0,y:0},{x:-.5,y:.5},{x:.5,y:-.5}]) {
      for (const u of [.58,.64,.698,.724,crossing+.02,.724,.698,.64,.58]) {
        const view=makeReach(width,height,12*u,look,0);
        const gate=arch.frame(view);
        if (u>=crossing) continue;
        assert.ok(gate,'portal missing on approach or return');
        const p=view.project(crossingPoint);
        const shoulder=1.75*crossingPoint.width*p.scale/Math.min(gate.rx,gate.r);
        assert.ok(apertureDistance(p,gate)+shoulder<.88,
          'silk projects onto the rim at '+u+' on '+width+'×'+height);
      }
    }
  }
});

test('the transfer bank is visible inside the opening during approach', () => {
  const lane = [.733, crossing, .777].map(t => transferPath[Math.round(t*(transferPath.length-1))]);
  for (const [width,height] of layouts) {
    for (const look of [{x:0,y:0},{x:-.5,y:.5},{x:.5,y:-.5}]) {
      for (const u of [.625,.668,.684,.704]) {
        const view = makeReach(width,height,u*12,look,0);
        const gate = new OrbitalArch().frame(view);
        const bank = lane.map(view.project);
        assert.ok(bank.every(point => apertureDistance(point,gate)<.85), 'bend hidden by the rim');
        // Measure how far the crossing stands off a straight sightline
        // between the approach and departure, in units of the apparent radius.
        const [entry,throat,exit] = bank;
        const dx=exit.x-entry.x, dy=exit.y-entry.y;
        const offset=Math.abs(dx*(throat.y-entry.y)-dy*(throat.x-entry.x))/Math.hypot(dx,dy);
        assert.ok(offset>.055*Math.min(gate.r,gate.rx), 'lane projects as a straight line through the rim');
      }
    }
  }
});

test('the lunar satellites stay above the surface on distinct, closed orbits', () => {
  const [a,b]=lunarOrbits.map(orbit=>orbit.axis);
  assert.ok(Math.abs(a.x*b.x+a.y*b.y+a.z*b.z)<.95);
  for(const {radius,position} of lunarOrbits){
    assert.ok(radius>moon.radius);
    for(let i=0;i<=180;i++){
      const {x,y,z}=position(i*Math.PI/90);
      assert.ok(Math.abs(Math.hypot(x-moon.x,y-moon.y,z-moon.z)-radius)<1e-9);
    }
    const start=position(0),end=position(2*Math.PI);
    assert.ok(Math.hypot(start.x-end.x,start.y-end.y,start.z-end.z)<1e-9);
  }
});

test('Phobos and Deimos clear Mars and the flight camera throughout their orbits', () => {
  const [phobos,deimos]=martianMoons;
  assert.deepEqual(martianMoons.map(moon=>moon.name),['Phobos','Deimos']);
  assert.ok(phobos.radius>deimos.radius && deimos.period/phobos.period>3.8);
  const distances=[];
  for(const moon of martianMoons){
    const relative = t => {
      const p=moon.position(t);
      return {x:p.x-mars.x,y:p.y-mars.y,z:p.z-mars.z};
    };
    const start=relative(0),quarter=relative(moon.period/4),end=relative(moon.period);
    const distance=Math.hypot(start.x,start.y,start.z);
    distances.push(distance);
    assert.ok(Math.hypot(end.x-start.x,end.y-start.y,end.z-start.z)<1e-8);
    for(let i=0;i<40;i++){
      const p=relative(i*moon.period/40);
      assert.ok(Math.abs(Math.hypot(p.x,p.y,p.z)-distance)<1e-8);
      assert.ok(distance-moon.radius>mars.radius);
    }
    // The closest point on this circle lies along the camera's projection
    // onto the orbital plane. This covers every moon phase on each shot.
    for(let i=0;i<=100;i++){
      const {eye}=makeReach(390,844,12*(.60+.4*i/100),{x:0,y:0},0);
      const x=eye.x-mars.x,y=eye.y-mars.y,z=eye.z-mars.z;
      const dot = v => x*v.x+y*v.y+z*v.z;
      const nearestSquared=x*x+y*y+z*z+distance*distance-2*Math.hypot(dot(start),dot(quarter));
      assert.ok(nearestSquared>(moon.radius+1)**2);
    }
  }
  assert.ok(distances[1]-distances[0]>phobos.radius+deimos.radius);
});

test('both Martian moons can be seen through the gate and on the open approach', () => {
  for(const [width,height] of [[390,844],[1366,860]]){
    for(const u of [.704,.835]){
      const view=makeReach(width,height,12*u,{x:0,y:0},6);
      const gate=new OrbitalArch().frame(view);
      const center=view.camera(mars);
      for(const moon of martianMoons){
        const position=moon.position(6),p=view.project(position),r=moon.radius*p.scale;
        assert.ok(p.z>0 && p.x-r>0 && p.y-r>0 && p.x+r<width && p.y+r<height);
        if(gate)assert.ok(apertureDistance(p,gate)+r/Math.min(gate.rx,gate.r)<.88);
        const ray=view.camera(position);
        const separation=Math.hypot(center.y*ray.z-center.z*ray.y,center.z*ray.x-center.x*ray.z,
          center.x*ray.y-center.y*ray.x)/Math.hypot(ray.x,ray.y,ray.z);
        assert.ok(separation>mars.radius+moon.radius,'moon lost against the disc of Mars');
      }
    }
  }
});

test('landing sites and elevators span multiple latitudes on each world', () => {
  for(const kind of ['earth','mars']){
    const pole=axes[kind];
    for(const sites of [terminals[kind],liftSites[kind]]){
      const latitudes=sites.map(p=>Math.asin(-(p.x*pole.x+p.y*pole.y+p.z*pole.z)));
      assert.ok(Math.max(...latitudes)-Math.min(...latitudes)>Math.PI/12);
    }
  }
});

test('weather and ground match when the fallback draws the survey in strips', () => {
  const land=new Uint8Array(2048*1024);
  for(const kind of ['earth','mars']){
    const full=terrainPlate(kind,96),sliced=terrainPlate(kind,96);
    terrainRows(full,land);
    for(let y=0;y<96;y+=3)terrainRows(sliced,land,undefined,y,3);
    assert.deepEqual(sliced.colors,full.colors);
    assert.deepEqual(sliced.air.cells,full.air.cells);
    // Both coverage and the second layer must survive the worker transfer.
    for(const channel of [0,1]){
      assert.ok(full.air.cells.some((value,i)=>i%2===channel&&value>50));
    }
  }
});

test('the Martian polar ice lies on the spin axis of each survey face', () => {
  const plate=terrainPlate('mars',192);
  terrainRows(plate,new Uint8Array());
  const axis=axes.mars;
  for(const sign of [-1,1]){
    const {x,y}=worldUV(sign*axis.x,sign*axis.y,sign*axis.z);
    const i=4*(Math.floor(y*192)*384+Math.floor(x*384));
    const [r,g,b]=plate.colors.subarray(i,i+3);
    assert.ok(b>180 && b>r && g>r, 'expected blue-white ice at the pole');
  }
});

const {RenderBudget} = require('../src/components/render-budget');

test('smaller drawing buffers leave the camera and pointer coordinates intact', () => {
  const desktop=new RenderBudget({hardwareConcurrency:8, deviceMemory:8});
  const small=new RenderBudget({hardwareConcurrency:2});
  for (const [w,h] of layouts) {
    const view=(budget)=>makeReach(w,h,4.8,{x:.21,y:-.17},5,budget.compact);
    const full=view(desktop),light=view(small);
    assert.deepEqual(full.project(moon),light.project(moon));
    assert.deepEqual(full.unproject({x:w*.22,y:h*.59},11),light.unproject({x:w*.22,y:h*.59},11));
    for(const layer of ['planet','traffic','sky']){
      const {width,height}=small.dimensions(w,h,layer,3);
      assert.ok(width*height<820000);
      assert.ok(Math.abs(width*h-height*w)<w+h);
    }
  }
});

test('isolated missed frames keep full detail, sustained stalls cut pixels without resize oscillation', () => {
  const budget=new RenderBudget({hardwareConcurrency:8});
  const pixels=()=>{
    const {width,height}=budget.dimensions(1920,1080,'planet',2);
    return width*height;
  };
  const initial=pixels();
  for(const ms of [16,17,71,16,5000,16])budget.observe(ms);
  assert.equal(pixels(),initial);
  for(let i=0;i<6;i++)budget.observe(33);
  const reduced=pixels();
  assert.ok(reduced<initial/2);
  for(let i=0;i<10;i++)budget.observe(55);
  const minimum=pixels();
  assert.ok(minimum<reduced);
  for(let i=0;i<120;i++)budget.observe(16);
  assert.equal(pixels(),minimum);
  assert.ok(new RenderBudget({connection:{saveData:true}}).compact);
});

test('planet downloads follow screen size, connection speed and current rendering speed', () => {
  const desktop=new RenderBudget({hardwareConcurrency:8});
  const mobileData=new RenderBudget({hardwareConcurrency:8,connection:{effectiveType:'3g'}});
  assert.equal(desktop.largeMaps(1440,900,1),true);
  assert.equal(desktop.largeMaps(390,844,3),true);
  assert.equal(desktop.largeMaps(844,390,3),true);
  assert.equal(desktop.largeMaps(390,844,1),false);
  assert.equal(mobileData.largeMaps(390,844,3),false);
  assert.equal(mobileData.compact,false);
  for(let i=0;i<4;i++)desktop.observe(250);
  assert.equal(desktop.largeMaps(1440,900,1),false);
});

test('high-density phones keep fine lines and large maps within the pixel budget', () => {
  const phone=new RenderBudget({hardwareConcurrency:4});
  assert.ok(phone.largeMaps(390,844,3));
  for (const [w,h] of [[390,844],[844,390],[430,932]]) {
    for (const layer of ['planet','traffic']) {
      const {width,height}=phone.dimensions(w,h,layer,3);
      assert.ok(width>=2*w && height>=2*h);
      assert.ok(width*height<2460000);
      assert.deepEqual(phone.dimensions(w,h,layer,1),{width:w,height:h});
    }
  }
  const weak=new RenderBudget({hardwareConcurrency:4,deviceMemory:2});
  assert.equal(weak.largeMaps(390,844,3),false);
  assert.ok(weak.dimensions(390,844,'planet',3).width<585);
});

test('each planet detail tier has a surface and the correct weather companion', () => {
  const path=require('node:path');
  const maps=path.join(__dirname,'../public/assets/flight');
  for(const suffix of ['','-large','-preview']){
    for(const kind of suffix==='-preview'?['earth']:['earth','moon','mars']){
      for(const layer of kind==='moon'?['']:['','-weather']){
        const file=path.join(maps,kind+suffix+layer+'.webp');
        const data=fs.readFileSync(file);
        assert.equal(data.toString('ascii',8,12),'WEBP',file);
        assert.equal(data.readUInt32LE(4)+8,data.length,file);
      }
    }
  }
});
