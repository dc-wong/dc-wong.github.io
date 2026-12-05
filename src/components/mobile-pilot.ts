import {seamOffset,type Point} from './reach';
import type {HunterContact} from './spaceports';

export type ScoutTarget=Point&{course?:Point;viewport:{left:number;top:number;width:number;height:number}};
export type TiltNotice='hidden'|'offer'|'pending'|'unavailable';
type TiltSource='angles'|'gravity';
type TiltSample={beta:number;gamma:number;angle:number};
type OrientationSensor = { requestPermission?: () => Promise<string> };
const bounded=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
const radians=Math.PI/180;

// Position belongs to the viewport; acceleration and velocity are in CSS pixels.
export class MobilePilot {
  private position:Point={x:.66,y:.56};
  private velocity:Point={x:0,y:0};
  private thrust:Point={x:0,y:0};
  private neutral:Partial<Record<TiltSource,TiltSample>>={};
  private lastAngle:TiltSample|null=null;
  private anglesChangedAt=-Infinity;
  private heading=-.45;
  private dragging=false;
  private optedIn=false;
  private dismissed=false;
  private cruiseBearing=this.heading;
  private cruiseTurn=0;
  private cruiseSpeed=0;
  private legRemaining=0;
  private escapeBearing:number|null=null;
  requestTilt:(()=>void)|null=null;
  engaged=false;

  private level() {
    this.neutral={};
    this.lastAngle=null;
    this.anglesChangedAt=-Infinity;
    this.thrust={x:0,y:0};
    this.velocity={x:0,y:0};
  }

  private orient(beta:number,gamma:number,angle:number,source:TiltSource) {
    let zero=this.neutral[source];
    if(zero&&zero.angle!==angle){this.level();zero=undefined;}
    const now=performance.now();
    if(!zero) this.neutral[source]=zero={beta,gamma,angle};

    // Some devices deliver an initial orientation event and then only gravity,
    // or repeat a placeholder orientation while gravity continues to change.
    // Keep both neutral readings so switching sources never resets a real lean.
    if(source==='angles'){
      const prev=this.lastAngle;
      if(!prev||Math.hypot(beta-prev.beta,gamma-prev.gamma)>.12){
        this.anglesChangedAt=now;
        this.lastAngle={beta,gamma,angle};
      }
      if(this.neutral.gravity&&now-this.anglesChangedAt>500)return;
    }else if(now-this.anglesChangedAt<=500)return;

    const axis=(delta:number)=>{
      const degrees=((delta+540)%360)-180;
      return Math.sign(degrees)*bounded((Math.abs(degrees)-2.5)/32,0,1);
    };
    const right=axis(gamma-zero.gamma), down=axis(beta-zero.beta);
    const cos=Math.cos(angle*radians), sin=Math.sin(angle*radians);
    this.thrust={x:right*cos+down*sin,y:down*cos-right*sin};
  }

  dismissNotice(){this.dismissed=true;}

  frame(button:HTMLButtonElement,w:number,h:number,dt:number,allowAmbientMotion:boolean,hunter:HunterContact|null):ScoutTarget {
    const viewport=window.visualViewport;
    const width=viewport?.width??w, height=viewport?.height??h;
    const left=viewport?.offsetLeft??0, top=viewport?.offsetTop??0;
    const roaming=this.dismissed&&!this.optedIn&&allowAmbientMotion;
    const recovering=allowAmbientMotion&&(roaming||this.optedIn)&&!this.dragging&&hunter&&hunter.catchAge<1.15;
    const boosting=Boolean(recovering&&hunter.catchAge>=.5);
    button.toggleAttribute('data-boosting',boosting);
    if (!this.dragging && dt>0) {
      let drag=Math.exp(-2.7*dt);
      let targetX=this.thrust.x*800/2.7, targetY=this.thrust.y*800/2.7;
      if(roaming){
        this.legRemaining-=dt;
        if(this.legRemaining<=0){
          this.legRemaining=2.2+Math.random()*3.8;
          this.cruiseTurn=(Math.random()-.5)*1.35;
          this.cruiseSpeed=1.35+Math.random()*.35;
        }
        this.cruiseBearing+=this.cruiseTurn*dt;
        let speed=this.cruiseSpeed*(hunter?.speed??42);
        if(hunter){
          const dx=seamOffset(left+this.position.x*width-hunter.x,width);
          const dy=seamOffset(top+this.position.y*height-hunter.y,height);
          const threat=bounded(1-Math.hypot(dx,dy)/110,0,1);
          const away=Math.atan2(dy,dx)-this.cruiseBearing;
          this.cruiseBearing+=bounded(Math.atan2(Math.sin(away),Math.cos(away)),-2.8*dt,2.8*dt)*threat;
          speed*=1+.65*threat;
        }
        targetX=speed*Math.cos(this.cruiseBearing);
        targetY=speed*Math.sin(this.cruiseBearing);
      }
      if(recovering){
        // Pick one breakaway course per catch, even when the hulls overlap.
        if(this.escapeBearing===null)this.escapeBearing=hunter.heading+(Math.random()<.5?-1:1)*1.4;
        if(boosting){
          this.cruiseBearing=this.escapeBearing;
          const speed=Math.max(225,hunter.speed*5);
          targetX=speed*Math.cos(this.escapeBearing);targetY=speed*Math.sin(this.escapeBearing);
          drag=Math.exp(-14*dt);
        }else{
          targetX=0;targetY=0;drag=0;
        }
      }else{
        this.escapeBearing=null;
      }
      this.velocity.x=this.velocity.x*drag+targetX*(1-drag);
      this.velocity.y=this.velocity.y*drag+targetY*(1-drag);
      this.position.x+=this.velocity.x*dt/width;
      this.position.y+=this.velocity.y*dt/height;
      if (Math.hypot(this.velocity.x,this.velocity.y)>4) {
        const turn=Math.atan2(this.velocity.y,this.velocity.x)-this.heading;
        this.heading+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-9*dt));
      }
    }
    // Carry the overshoot through each seam, including diagonal crossings.
    this.position.x-=Math.floor(this.position.x);
    this.position.y-=Math.floor(this.position.y);
    const x=this.position.x*width, y=this.position.y*height;
    button.style.transform='translate3d('+(left+x-22)+'px,'+(top+y-22)+'px,0)';
    button.style.setProperty('--bearing',this.heading+'rad');
    return {x:(left+x)/w,y:(top+y)/h,course:roaming&&!this.dragging?this.velocity:undefined,viewport:{left,top,width,height}};
  }

  bind(button:HTMLButtonElement, wake:()=>void, notice:(value:TiltNotice)=>void) {
    const orientation=window.DeviceOrientationEvent as OrientationSensor|undefined;
    const motion=window.DeviceMotionEvent as OrientationSensor|undefined;
    const gate=orientation?.requestPermission?orientation:motion;
    let disposed=false, pending=false, listening=false, dragged=false;
    let pointer:{id:number;x:number;y:number;origin:Point}|null=null;
    let gravitySign=0;
    const steer=(beta:number,gamma:number,kind:'angles'|'gravity')=>{
      if(document.hidden||this.dragging)return;
      const angle=window.orientation??window.screen.orientation?.angle??0;
      this.orient(beta,gamma,angle,kind);
      if(!this.engaged){
        this.engaged=true;
        button.setAttribute('aria-label','Scout ship. Tap to recalibrate or drag to steer.');
      }
      wake();
    };
    const reading=(e:DeviceOrientationEvent)=>{
      if(e.beta!==null&&e.gamma!==null&&Number.isFinite(e.beta)&&Number.isFinite(e.gamma))
        steer(e.beta,e.gamma,'angles');
    };
    const gravity=(e:DeviceMotionEvent)=>{
      const g=e.accelerationIncludingGravity;
      if(!g||g.x===null||g.y===null||g.z===null||!Number.isFinite(g.x+g.y+g.z)||Math.hypot(g.x,g.y,g.z)<2)return;
      // Core Motion and some Android sensors report opposite gravity signs.
      // A face-up neutral pose establishes the convention for this session.
      gravitySign ||= Math.sign(g.z)||1;
      const beta=Math.atan2(gravitySign*g.y,Math.hypot(g.x,g.z))/radians;
      const gamma=Math.atan2(-gravitySign*g.x,gravitySign*g.z)/radians;
      steer(beta,gamma,'gravity');
    };
    const listen=()=>{
      if(listening||disposed)return;
      listening=true;
      window.addEventListener('deviceorientation',reading);
      window.addEventListener('devicemotion',gravity);
    };
    const enable=async()=>{
      if(listening||pending||(!orientation&&!motion))return;
      pending=true;notice('pending');
      try {
        if(gate?.requestPermission&&await gate.requestPermission()!=='granted'){
          if(!disposed)notice('unavailable');
          return;
        }
        this.level();this.optedIn=true;
        if(!disposed){listen();notice('hidden');}
      } catch {
        if(!disposed)notice('unavailable');
      } finally {pending=false;}
    };
    const activate=()=>{
      if(dragged)return;
      if(this.optedIn)this.level();
      else if(orientation||motion)notice('offer');
    };
    const down=(e:PointerEvent)=>{
      if(pointer||!e.isPrimary||e.button!==0)return;
      dragged=false;pointer={id:e.pointerId,x:e.clientX,y:e.clientY,origin:{...this.position}};
      this.dragging=true;button.setPointerCapture(e.pointerId);
    };
    const move=(e:PointerEvent)=>{
      if(pointer?.id!==e.pointerId||!pointer)return;
      const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
      if(!dragged&&Math.hypot(dx,dy)<4)return;
      dragged=true;this.engaged=true;
      this.position={x:pointer.origin.x+dx/(window.visualViewport?.width??innerWidth),
        y:pointer.origin.y+dy/(window.visualViewport?.height??innerHeight)};
      this.heading=Math.atan2(dy,dx);wake();
    };
    const end=(e:PointerEvent)=>{
      if(pointer?.id!==e.pointerId)return;
      pointer=null;this.dragging=false;this.cruiseBearing=this.heading;this.level();
    };
    const reset=()=>this.level();
    this.level();this.dragging=false;
    if(this.optedIn)listen();
    notice((orientation||motion)&&!this.optedIn&&!this.dismissed?'offer':'hidden');
    this.requestTilt=enable;
    button.addEventListener('click',activate);
    button.addEventListener('pointerdown',down);button.addEventListener('pointermove',move);
    button.addEventListener('pointerup',end);button.addEventListener('pointercancel',end);
    button.addEventListener('lostpointercapture',end);
    document.addEventListener('visibilitychange',reset);
    return ()=>{
      disposed=true;this.dragging=false;this.level();
      window.removeEventListener('deviceorientation',reading);
      window.removeEventListener('devicemotion',gravity);
      this.requestTilt=null;
      button.removeEventListener('click',activate);
      button.removeEventListener('pointerdown',down);button.removeEventListener('pointermove',move);
      button.removeEventListener('pointerup',end);button.removeEventListener('pointercancel',end);
      button.removeEventListener('lostpointercapture',end);
      document.removeEventListener('visibilitychange',reset);
    };
  }
}
