import type {Point} from './reach';

const scale=[0,2,4,7,9];
const partials=[[1,.11,1.45],[2.002,.046,.82],[3.008,.026,.46],[6.016,.012,.16]];
const frequency=(degree:number)=>73.416*2**(Math.floor(degree/5)+scale[degree%5]/12);

export class SilkStrings{
  private audio:AudioContext|null=null;
  private output:AudioNode|null=null;
  private player:HTMLAudioElement|null=null;
  private pending:(()=>void)[]=[];
  private previous=-1;
  private last=-Infinity;
  private session=(navigator as Navigator & {audioSession?:{type:string}}).audioSession;
  private originalSession=this.session?.type;

  get ready(){return this.audio?.state==='running'&&(!this.player||!this.player.paused);}

  // Call synchronously from a user gesture. Older iOS releases can route
  // the same polyphonic synth through a single persistent media element.
  unlock=()=>{
    try{
      if(!this.audio){
        if(this.session)this.session.type='playback';
        this.audio=new AudioContext({latencyHint:'interactive'});
        this.output=this.audio.destination;
        if(!this.session&&(/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)){
          const stream=this.audio.createMediaStreamDestination();
          this.player=new Audio();this.player.setAttribute('playsinline','');this.player.srcObject=stream.stream;this.output=stream;
        }
      }
      const flush=()=>{if(this.ready)this.pending.splice(0).forEach(note=>note());};
      if(this.player?.paused)void this.player.play().then(flush,()=>{});
      if(this.audio.state!=='running')void this.audio.resume().then(flush,()=>{});
      flush();
    }catch{/* The field is still playable when browser audio is disabled. */}
  };

  retryGesture=()=>{if(this.audio&&!this.ready)this.unlock();};

  private sound(degrees:number[]){
    this.unlock();
    const audio=this.audio,output=this.output;
    if(!audio||!output)return;
    const requested=performance.now();
    const play=()=>{
      if(performance.now()-requested>1100)return;
      const now=audio.currentTime+.006;
      degrees.forEach((degree,i)=>{
        const start=now+i*.014,hz=frequency(degree);
        for(const [ratio,gain,decay] of partials){
          const string=audio.createOscillator(),level=audio.createGain();
          string.frequency.setValueAtTime(hz*ratio,start);
          level.gain.setValueAtTime(.0001,start);level.gain.exponentialRampToValueAtTime(gain/degrees.length**.65,start+.007);
          level.gain.exponentialRampToValueAtTime(.0001,start+decay);
          string.connect(level);level.connect(output);string.start(start);string.stop(start+decay+.02);
          string.onended=()=>{string.disconnect();level.disconnect();};
        }
      });
    };
    if(this.ready)play();
    else{this.pending.push(play);if(this.pending.length>8)this.pending.shift();}
  }

  pluck(p:Point,attack:boolean){
    const degree=Math.round(Math.max(0,Math.min(1,(p.x+p.y)/2))*20),now=performance.now();
    if(!attack&&(degree===this.previous||now-this.last<75))return;
    this.previous=degree;this.last=now;this.sound([degree]);
  }
  chord(p:Point){
    const root=3+Math.round(p.y*4);
    this.sound([root,root+2,root+4]);
  }
  close(){
    this.pending=[];this.player?.pause();
    if(this.player)this.player.srcObject=null;
    if(this.audio)void this.audio.close().catch(()=>{});
    if(this.session&&this.originalSession&&this.session.type==='playback')this.session.type=this.originalSession;
  }
}
