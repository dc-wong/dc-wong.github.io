import React from 'react';
import { useParams } from 'react-router-dom';
import { experience, notes, profile, projects, publications } from '../content/site';
import { dossierSections, workflows } from '../content/dossiers';
import { Citation, Links, RecordPage, Section } from '../components/record';

export function Work(){
  return <RecordPage title="Work" kicker="Engineering & design" summary="I build software for people with difficult jobs. These are some of the places that work has taken me.">
    <Section title="Experience">{experience.map(job=><article className="record-item" key={job.organization}><small>{job.period} · {job.place}</small><h3>{job.organization}</h3><em>{job.role}</em><p>{job.summary}</p><details><summary>Contributions</summary><ul>{job.details.map(s=><li key={s}>{s}</li>)}</ul></details></article>)}</Section>
    <Section title="Projects">{projects.map(p=><article className="record-item" key={p.slug}><small>{p.category}</small><h3><a href={'/work/'+p.slug+'/'}>{p.title}</a></h3><p>{p.summary}</p></article>)}</Section>
  </RecordPage>;
}
export function ProjectDetail(){
  const {slug}=useParams();const p=projects.find(i=>i.slug===slug);if(!p)return <NotFound/>;
  const path='/work/'+p.slug+'/',note=notes.find(n=>n.related===path);
  const flow=workflows[p.slug];
  const figure=p.slug==='milo'?<figure className="prototype-figure">
    <img src={p.image} alt={p.imageAlt} width="602" height="918"/>
    <figcaption>MILO arm prototype</figcaption>
  </figure>:undefined;
  return <RecordPage title={p.title} kicker={p.category} summary={p.summary} figure={figure}>
    <Links items={[{href:'/work/',label:'All work'},...p.links]}/>
    {dossierSections[p.slug].map(s=><Section key={s.heading} title={s.heading}>{s.paragraphs.map(t=><p key={t}>{t}</p>)}</Section>)}
    {flow&&<Section title={flow.title}>{flow.steps.map(step=><details key={step.label}><summary>{step.label}</summary><p>{step.detail}</p></details>)}</Section>}
    {note&&<Links items={[{label:note.title,href:'/writing/'+note.slug+'/'}]}/>}
  </RecordPage>;
}
export function Research(){
  return <RecordPage kicker="Studies & publications" title="Research" summary="A synthetic X-ray can earn a good score and still look wrong to the person reading it. I study what happens in that gap.">
    <Section title="Clinical attention"><p>At Northwestern’s Machine &amp; Hybrid Intelligence Lab, I work with Professor Ulas Bagci and radiologists on experiments that pair clinical judgment with eye tracking.</p><Links items={[{href:'/gazeval/',label:'Explore GazeVal'},{href:'/writing/'+notes[0].slug+'/',label:notes[0].title},{href:profile.scholar,label:'Google Scholar'}]}/></Section>
    <Section title="Publications">{publications.map(p=><article className="record-item" key={p.title}><small>{p.venue} · {p.year}</small><h3>{p.title}</h3><p>{p.authors}</p><p>{p.description}</p><Links items={p.links}/><Citation text={p.authors+' ('+p.year+'). '+p.title+'. '+p.venue+'. '+p.links[0].href}/></article>)}<p>* Shared first authorship as listed in the original records.</p></Section>
  </RecordPage>;
}
export function About(){
  return <RecordPage kicker="David Wong · Chicago" title="About me" summary="I want to see what a person with a good idea can do when the distance between imagining it and trying it gets very short.">
    <Section title="What's worth building"><p>I build with AI because it lets me follow a question all the way to a working thing. The interesting part comes when someone else gets their hands on it. Where do they hesitate? What do they try that I never thought of?</p><p>That’s what ties together the agents, the data systems, and the little world on this page. I care about the person on the other side of the interface.</p></Section>
    <Section title="Right now"><p>I study biomedical engineering at Northwestern, with minors in computer science and economics. My work has taken me from medical imaging experiments with radiologists to software for scientists and infrastructure teams.</p><Links items={[{href:'/work/',label:'Work'},{href:'/research/',label:'Research'},{href:profile.resume,label:'Résumé'}]}/></Section>
    <Section title="Write to me"><Links items={[{href:'mailto:'+profile.email,label:profile.email},{href:profile.github,label:'GitHub'},{href:profile.linkedin,label:'LinkedIn'}]}/></Section>
  </RecordPage>;
}
export function Writing(){
  return <RecordPage kicker="Engineering & research" title="Working notes" summary="A closer look at the decisions and experiments behind the work.">{notes.map(n=><Section key={n.slug} title={n.type}><h3><a href={'/writing/'+n.slug+'/'}>{n.title}</a></h3><p>{n.summary}</p></Section>)}</RecordPage>;
}
export function WritingDetail(){
  const {slug}=useParams();const n=notes.find(i=>i.slug===slug);if(!n)return <NotFound/>;
  return <RecordPage title={n.title} kicker={n.type+' · '+n.year} summary={n.summary}>{n.sections.map(s=><Section key={s.heading} title={s.heading}>{s.paragraphs.map(t=><p key={t}>{t}</p>)}</Section>)}<Links items={[{href:n.related,label:n.relatedLabel}]}/></RecordPage>;
}
export function NotFound(){return <RecordPage title="Signal lost" kicker="404" summary="There’s no page at this address."><Links items={[{href:'/',label:'Return home'}]}/></RecordPage>;}
