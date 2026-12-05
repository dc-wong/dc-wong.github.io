import React, { useEffect, useRef } from 'react';

/** Native dialog supplies focus containment and makes the page behind it inert. */
export function DetailModal({ title, path, onClose, children }: {
  title: string; path: string; onClose: () => void; children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const backdropPress = useRef(false);

  useEffect(() => {
    const element = dialog.current!;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    element.showModal();
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      element.close();
      document.body.style.overflow = overflow;
      trigger?.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const reader=body.current!;
    const updateProgress=()=>{
      const travel=reader.scrollHeight-reader.clientHeight;
      dialog.current?.style.setProperty('--read',String(travel>0?Math.min(1,Math.max(0,reader.scrollTop/travel)):1));
    };
    reader.scrollTo({ top: 0, behavior: 'instant' });
    closeButton.current?.focus({ preventScroll: true });
    const observer=new ResizeObserver(updateProgress);
    observer.observe(reader);
    if(reader.firstElementChild)observer.observe(reader.firstElementChild);
    reader.addEventListener('scroll',updateProgress,{passive:true});updateProgress();
    return ()=>{
      reader.removeEventListener('scroll',updateProgress);
      observer.disconnect();
    };
  }, [path]);

  return <>
    <dialog ref={dialog} className="detail-modal" aria-labelledby="detail-modal-title" aria-modal="true"
      onKeyDown={event => {
        if (event.key !== 'Tab') return;
        const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [tabindex]')).filter(element => element.tabIndex >= 0 && !element.matches(':disabled') && element.getClientRects().length > 0);
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onPointerDown={event => { backdropPress.current = event.target === event.currentTarget; }}
      onClick={event => { if (backdropPress.current && event.target === event.currentTarget) onClose(); backdropPress.current = false; }}>
      <header className="detail-modal-toolbar"><h2 id="detail-modal-title">{title}</h2><button ref={closeButton} type="button" onClick={onClose} aria-label="Close details"><span>Close</span><span aria-hidden="true">×</span></button></header>
      <div ref={body} className="detail-modal-body" tabIndex={0} role="region" aria-label={`${title} content`}>{children}</div>
    </dialog>
    <noscript><style>{'.detail-modal { display: flex; position: relative; margin: 24px auto; max-height: none; } .detail-modal-toolbar button, .home-surface { display: none; } .detail-modal-body { overflow: visible; }'}</style><a href="/">Return home</a></noscript>
  </>;
}
