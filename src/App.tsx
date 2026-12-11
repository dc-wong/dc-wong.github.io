import React, { useEffect, useRef } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Meta } from './components/layout';
import { About, NotFound, ProjectDetail, Research, Work, Writing, WritingDetail } from './routes/pages';
import GazeVal from './routes/gazeval';
import { DetailModal } from './components/detail-modal';
import './app.css';
import { FieldProvider, WorldGround } from './components/field-atlas';
import { redirects } from './content/redirects';
import { Colophon, Masthead, Portfolio } from './components/portfolio';
import './modal.css';
import './portfolio.css';

const homeDescription = 'Everyone with a good idea deserves an army of agents to help bring it to life.';

function modalTitle(path: string) {
  if (/^\/work\/?$/.test(path)) return 'Work';
  if (path.startsWith('/work/')) return 'Project details';
  if (path.startsWith('/research')) return 'Research';
  if (path.startsWith('/about')) return 'About';
  if (path.startsWith('/gazeval')) return 'GazeVal';
  if (path.startsWith('/writing') || path === '/journal/notes/') return 'Research & project notes';
  return 'Details';
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const lastHomeHash = useRef<string | undefined>(undefined);
  const dialogOrigin = useRef<number | null>(null);
  const destination=redirects[location.pathname.replace(/\/$/,'')];
  const modalOpen=location.pathname!=='/' && !destination;

  useEffect(() => {
    if(destination){navigate(destination,{replace:true});return;}
    if (modalOpen) {
      if (lastHomeHash.current !== undefined && dialogOrigin.current === null) {
        // Chromium can start a smooth scroll while moving focus into the dialog.
        // Stop it here so the flight stays still, including on a hashless home.
        dialogOrigin.current = window.scrollY;
        window.scrollTo({ top: dialogOrigin.current, behavior: 'instant' });
      }
      return;
    }
    const origin = dialogOrigin.current;
    dialogOrigin.current = null;
    if (origin !== null && location.hash === lastHomeHash.current) {
      // Back can start a fresh jump to the old fragment after popstate.
      // Cancel it before paint and return to the line that opened the dialog.
      const frame = requestAnimationFrame(() => window.scrollTo({ top: origin, behavior: 'instant' }));
      return () => cancelAnimationFrame(frame);
    }
    if (location.hash && location.hash !== lastHomeHash.current) {
      document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ behavior: 'instant' });
    }
    lastHomeHash.current = location.hash;
  }, [destination, modalOpen, location.hash, navigate]);

  // Every internal content link shares the same dialog. Replacing links within
  // it means Close and browser Back both return home in one step.
  const openInternalLink = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
    if (!anchor || anchor.hasAttribute('download') || (anchor.target && anchor.target !== '_self')) return;
    const url = new URL(anchor.href);
    if (url.origin !== window.location.origin || !/^\/(?:work|research|about|gazeval|writing|journal)(?:\/|$)/.test(url.pathname) || /\.[a-z0-9]+$/i.test(url.pathname)) return;
    event.preventDefault();
    navigate(`${url.pathname}${url.search}${url.hash}`, {
      replace: modalOpen,
      state: modalOpen ? location.state : { openedFromHome: true },
    });
  };
  const closeModal = () => {
    if (location.state?.openedFromHome) navigate(-1);
    else navigate('/', { replace: true });
  };

  return <FieldProvider covered={modalOpen}><div onClickCapture={openInternalLink}>
    <div className="home-surface">
      <a className="skip-link" href="#main">Skip to content</a><WorldGround/><Masthead/><Portfolio/><Colophon/>
    </div>
    {!modalOpen && <Meta description={homeDescription}/>}
    {modalOpen && <DetailModal title={modalTitle(location.pathname)} path={location.pathname} onClose={closeModal}>
      <Routes>
        <Route path="/work/" element={<Work/>}/><Route path="/work/:slug/" element={<ProjectDetail/>}/>
        <Route path="/research/" element={<Research/>}/>
        <Route path="/writing/" element={<Writing/>}/><Route path="/writing/:slug/" element={<WritingDetail/>}/>
        <Route path="/about/" element={<About/>}/>
        <Route path="/gazeval/" element={<GazeVal/>}/>
        <Route path="*" element={<NotFound/>}/>
      </Routes>
    </DetailModal>}
  </div></FieldProvider>;
}
