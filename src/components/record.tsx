import React from 'react';
import { Meta } from './layout';
import { RecordCurrent } from './record-current';
import type { LinkItem } from '../content/site';

export function RecordPage({title,kicker,summary,figure,children}:{
  title:string;kicker:string;summary:string;figure?:React.ReactNode;children?:React.ReactNode
}){
  return <article className="record">
    <Meta title={title} description={summary}/>
    <div className={figure?'record-opening illustrated':'record-opening'}>
      <RecordCurrent title={title}/>
      <header className="record-head"><p className="folio-label">{kicker}</p><h1>{title}<i aria-hidden="true">.</i></h1><p>{summary}</p></header>
      {figure}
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
export function Citation({text}:{text:string}){
  const [status,setStatus]=React.useState('');
  return <details className="record-cite"><summary>Citation</summary><pre>{text}</pre><button onClick={async()=>{try{await navigator.clipboard.writeText(text);setStatus('Copied');}catch{setStatus('Select the citation above to copy it.');}}}>Copy citation</button> <span role="status">{status}</span></details>;
}
