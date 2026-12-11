import { profile } from '../content/site';

export function Navigation({section}:{section?:string}) {
  return <nav className="current-stops" aria-label={section?'Detail navigation':'Primary navigation'}>
    {['Work','Research','About'].map(name=>{
      const slug=name.toLowerCase();
      return <a key={slug} href={'/'+slug+'/'} aria-current={section===slug?'location':undefined}>
        <i aria-hidden="true"/>{name}
      </a>;
    })}
  </nav>;
}

export function Masthead() {
  return <header className="folio-header">
    <a className="folio-monogram" href="/#opening" aria-label="David Wong, home">dw<span>.</span></a>
    <Navigation/>
    <a className="folio-resume" href={profile.resume}>Résumé <span aria-hidden="true">↓</span></a>
  </header>;
}

export function Portfolio() {
  return <main className="folio" id="main">
    <section className="identity" id="opening" aria-labelledby="identity-title">
      <div className="identity-text" data-scene="">
        <h1 id="identity-title"><span className="lettering">David <em>Wong</em><span className="period">.</span></span></h1>
        <p className="identity-intro">Everyone with a good idea deserves an army of agents to help bring it to life.</p>
      </div>
    </section>
    <section className="outlook" id="outlook" aria-labelledby="questions-title">
      <div className="folio-stop">
        <header data-scene="">
          <h2 id="questions-title"><span className="lettering">Questions I keep<br/><em>coming back to.</em></span></h2>
          <p className="outlook-intro">I like getting an idea into someone’s hands while the conversation that sparked it is still fresh. What they do with it usually changes what I build next.</p>
          <a className="about-link" href="/about/">More about me <span aria-hidden="true">→</span></a>
        </header>
      </div>
      <div className="folio-index" id="work">
        <div className="folio-stop">
          <a data-scene="" href="/work/">
            <small>Agents &amp; autonomy</small>
            <h3><span className="lettering">When should a machine <em>ask for help?</em></span></h3>
            <p>At AbbVie I built agents that could investigate an alert, act on it, or hand it to an engineer.</p>
            <span>Read about the work <b aria-hidden="true">→</b></span>
          </a>
        </div>
        <div className="folio-stop">
          <a data-scene="" href="/work/milo/">
            <small>Interface design</small>
            <h3><span className="lettering">What if the button is <em>the hard part?</em></span></h3>
            <p>For MILO, our assistive robotic arm, I worked on a way for someone to ask for a glass of water using their voice.</p>
            <span>Meet MILO <b aria-hidden="true">→</b></span>
          </a>
        </div>
        <div className="folio-stop" id="sources">
          <a data-scene="" href="/gazeval/">
            <small>Human judgment</small>
            <h3><span className="lettering">What does an expert see <em>that a model misses?</em></span></h3>
            <p>We followed sixteen radiologists’ eyes as they read chest X-rays to find out what makes a synthetic image convincing.</p>
            <span>Explore GazeVal <b aria-hidden="true">→</b></span>
          </a>
        </div>
      </div>
    </section>
  </main>;
}

export function Colophon() {
  return <footer id="retreat" className="folio-footer">
    <div data-scene="">
      <a className="footer-hello" href={'mailto:'+profile.email}><span className="lettering">Get in <em>touch.</em></span></a>
      <nav aria-label="Contact links"><a href={'mailto:'+profile.email}>Email</a><a href={profile.linkedin}>LinkedIn</a><a href={profile.github}>GitHub</a><a href={profile.scholar}>Scholar</a></nav>
    </div>
  </footer>;
}
