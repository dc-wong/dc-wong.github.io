import type {Point} from './reach';

const scale=[0,2,4,7,9];

// D pentatonic. Each partial has its own decay so the bright attack leaves
// a quieter fundamental, like a plucked string over a wooden soundboard.
export class SilkStrings{
  private audio:AudioContext|null=null;
  private previous=-1;
  private last=-Infinity;

  get ready(){return this.audio?.state==='running';}

  pluck(p:Point,attack:boolean){
    const degree=Math.round(Math.max(0,Math.min(1,(p.x+p.y)/2))*20);
    const now=performance.now();
    if(!attack&&(degree===this.previous||now-this.last<135))return;
    try{
      const audio=this.audio??=new AudioContext();
      if(audio.state!=='running')void audio.resume().catch(()=>{});
      this.previous=degree;this.last=now;
      const hz=73.416*2**(Math.floor(degree/5)+scale[degree%5]/12);
      const start=audio.currentTime;
      for(const [ratio,gain,decay] of [[1,.077,1.6],[2.002,.032,.84],[3.008,.019,.45],[6.016,.009,.16]]){
        const string=audio.createOscillator(),level=audio.createGain();
        string.frequency.setValueAtTime(hz*ratio,start);
        level.gain.setValueAtTime(.0001,start);level.gain.exponentialRampToValueAtTime(gain,start+.009);
        level.gain.exponentialRampToValueAtTime(.0001,start+decay);
        string.connect(level);level.connect(audio.destination);string.start(start);string.stop(start+decay+.02);
        string.onended=()=>{string.disconnect();level.disconnect();};
      }
    }catch{/* Audio may be unavailable in an embedded browser. */}
  }

  close(){if(this.audio)void this.audio.close().catch(()=>{});}
}
