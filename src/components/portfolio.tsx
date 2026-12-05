import React, {useEffect,useState} from 'react';
import { profile } from '../content/site';

export function Masthead() {
  return <header className="folio-header">
    <a className="folio-monogram" href="/#opening" aria-label="David Wong, home">dw<span>.</span></a>
    <a className="folio-resume" href={profile.resume}>Résumé <span aria-hidden="true">↓</span></a>
  </header>;
}

function SignalStar({id,lit,onLight}:{id:number;lit:boolean;onLight:(id:number)=>void}){
  return <button className={'signal-star signal-star-'+id} type="button" aria-label={'Signal star '+id}
    aria-pressed={lit} onClick={()=>onLight(id)}><i aria-hidden="true"/></button>;
}

export function Portfolio() {
  const [lit,setLit]=useState<ReadonlySet<number>>(()=>new Set());
  const [revealed,setRevealed]=useState(false);
  useEffect(()=>{
    if(lit.size!==5)return;
    setRevealed(true);
    const timer=window.setTimeout(()=>setRevealed(false),7800);
    return ()=>window.clearTimeout(timer);
  },[lit.size]);
  const light=(id:number)=>setLit(previous=>previous.has(id)?previous:new Set(previous).add(id));
  const star=(id:number)=><SignalStar key={id} id={id} lit={lit.has(id)} onLight={light}/>;
  return <main className="folio" id="main">
    <section className="identity" id="opening" aria-labelledby="identity-title">
      <div className="identity-text">
        <p className="folio-label"><i/> Agentic Engineer</p>
        <h1 id="identity-title">David <em>Wong</em><span>.</span></h1>
        <p className="identity-intro">Everyone with a good idea deserves an army of agents to help bring it to life.</p>
      </div>
      <nav className="current-stops" aria-label="Primary navigation">
        <a data-stop href="/work/"><i aria-hidden="true"/>Work</a>
        <a data-stop href="/research/"><i aria-hidden="true"/>Research</a>
        <a data-stop href="/about/"><i aria-hidden="true"/>About</a>
      </nav>
      {[1,2,3].map(star)}
    </section>
    <section className="outlook" id="outlook" aria-labelledby="questions-title">
      <header>
        <h2 id="questions-title">Questions I keep<br/><em>coming back to.</em></h2>
        <p className="outlook-intro">I like getting an idea into someone’s hands while the conversation that sparked it is still fresh. What they do with it usually changes what I build next.</p>
        <a className="about-link" href="/about/">More about me <span aria-hidden="true">→</span></a>
      </header>
      <div className="folio-index" id="work">
        <a href="/work/"><small>Agents &amp; autonomy</small><h3>When should a machine ask for help?</h3><p>At AbbVie I built agents that could investigate an alert, act on it, or hand it to an engineer.</p><span>Read about the work <b aria-hidden="true">→</b></span></a>
        <a href="/work/milo/"><small>Interface design</small><h3>What if the button is the hard part?</h3><p>For MILO, our assistive robotic arm, I worked on a way for someone to ask for a glass of water using their voice.</p><span>Meet MILO <b aria-hidden="true">→</b></span></a>
        <a href="/gazeval/" id="sources"><small>Human judgment</small><h3>What does an expert see that a model misses?</h3><p>We followed sixteen radiologists’ eyes as they read chest X-rays to find out what makes a synthetic image convincing.</p><span>Explore GazeVal <b aria-hidden="true">→</b></span></a>
      </div>
      {[4,5].map(star)}
    </section>
    <div className="secret-announcement" role="status">{revealed&&<div className="secret-transmission">
      <em>Wow, you found the secret code…</em>
      <span>You have spent waaaay too much time clicking around on this site.</span>
    </div>}</div>
  </main>;
}

export function Colophon() {
  return <footer id="retreat" className="folio-footer">
    <a className="footer-hello" href={'mailto:'+profile.email}>Get in <em>touch.</em></a>
    <nav aria-label="Contact links"><a href={'mailto:'+profile.email}>Email</a><a href={profile.linkedin}>LinkedIn</a><a href={profile.github}>GitHub</a><a href={profile.scholar}>Scholar</a></nav>
  </footer>;
}
