import React from 'react';
import { Meta } from './layout';
import type { LinkItem } from '../content/site';

export function RecordPage({title,kicker,summary,heading,children}:{
  title:string;kicker:string;summary:string;heading?:React.ReactNode;children?:React.ReactNode
}){
  const length=typeof heading==='string'?heading.length:title.length;
  let size='short';
  if(length>10)size='medium';
  if(length>27)size='long';
  return <article className="record">
    <Meta title={title} description={summary}/>
    <div className="record-opening">
      <header className="record-head">
        <p className="folio-label">{kicker}</p>
        <h1 data-length={size} aria-label={title}>
          <span className="lettering">{heading??title}<i aria-hidden="true">.</i></span>
        </h1>
        <p>{summary}</p>
      </header>
      <div className="record-vista" aria-hidden="true"><canvas className="sky"/><canvas className="traffic"/></div>
    </div>
    <div className="record-body">{children}</div>
  </article>;
}
export function Section({title,children}:{title:string;children:React.ReactNode}){
  return <section className="record-section"><h2>{title}</h2><div>{children}</div></section>;
}
export function Links({items}:{items:LinkItem[]}){
  return <div className="record-links">{items.map(link=><a key={link.href} href={link.href}>{link.label}</a>)}</div>;
}
export function RecordFigure({src,caption,alt=caption,width,height,index}:{
  src:string;caption:string;alt?:string;width:number;height:number;index?:number
}){
  const viewer=React.useRef<HTMLDialogElement>(null);
  const [mode,setMode]=React.useState<'closed'|'fit'|'full'>('closed');
  const label=index?'Figure '+index+'. '+caption:caption;
  return <figure className={index?'record-figure':'prototype-figure'}>
    <a href={src} aria-label={'Open full-size '+label} aria-haspopup="dialog" onClick={event=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      setMode('fit');
      viewer.current!.showModal();
    }}>
      <img src={src} alt={alt} width={width} height={height} loading="lazy" style={{aspectRatio:width+' / '+height}}/>
    </a>
    <figcaption>{index&&<span>Fig. {index}</span>}{caption}</figcaption>
    <dialog ref={viewer} className="figure-view" aria-label={label}
      onKeyDown={event=>event.stopPropagation()} onCancel={event=>event.stopPropagation()}
      onClick={event=>{if(event.target===event.currentTarget)event.currentTarget.close();}}
      onClose={()=>setMode('closed')}>
      <header>
        <button className="figure-size" onClick={()=>setMode(mode==='fit'?'full':'fit')}>
          {mode==='full'?'Fit to screen':'Full size'}
        </button>
        <button className="detail-close" aria-label="Close figure" onClick={()=>viewer.current!.close()}><span>Close</span></button>
      </header>
      {mode!=='closed'&&<div className="figure-stage" data-size={mode} tabIndex={0} role="region" aria-label="Figure detail">
        <img src={src} alt={alt} width={width} height={height}/>
      </div>}
      <p>{label}</p>
    </dialog>
  </figure>;
}
export function Citation({text}:{text:string}){
  const [status,setStatus]=React.useState('');
  return <details className="record-cite"><summary>Citation</summary><pre>{text}</pre><button onClick={async()=>{try{await navigator.clipboard.writeText(text);setStatus('Copied');}catch{setStatus('Select the citation above to copy it.');}}}>Copy citation</button> <span role="status">{status}</span></details>;
}
