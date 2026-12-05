import React from 'react';
import { Citation, Links, RecordPage, Section } from '../components/record';

const authors = [["David Wong*", "1"], ["Bin Wang*", "1"], ["Gorkem Durak", "1"], ["Marouane Tliba", "2"], ["Akshay Chaudhari", "3"], ["Aladine Chetouani", "4"], ["Ahmet Enis Cetin", "2"], ["Cagdas Topel", "1"], ["Nicolo Gennaro", "1"], ["Camila Lopes Vendrami", "1"], ["Tugce Agirlar Trabzonlu", "1"], ["Amir Ali Rahsepar", "1"], ["Laetitia Perronne", "1"], ["Matthew Antalek", "1"], ["Onural Ozturk", "1"], ["Gokcan Okur", "5"], ["Andrew C. Gordon", "1"], ["Ayis Pyrros", "6"], ["Frank H. Miller", "1"], ["Amir Borhani", "1"], ["Hatice Savas", "1"], ["Eric Hart", "1"], ["Drew Torigian", "7"], ["Jayaram K. Udupa", "7"], ["Elizabeth Krupinski", "8"], ["Ulas Bagci", "1"]];
const institutions = ["Northwestern University", "University of Illinois at Chicago", "Stanford University", "Université Sorbonne Paris Nord", "Loyola University Chicago", "DuPage Medical Group", "University of Pennsylvania", "Emory University"];
const citation = "@misc{wong2025eyestelltruthgazeval,\n  title={Eyes Tell the Truth: GazeVal Highlights Shortcomings of Generative AI in Medical Imaging}, \n  author={David Wong and Bin Wang and Gorkem Durak and Marouane Tliba and Akshay Chaudhari and Aladine Chetouani and Ahmet Enis Cetin and Cagdas Topel and Nicolo Gennaro and Camila Lopes Vendrami and Tugce Agirlar Trabzonlu and Amir Ali Rahsepar and Laetitia Perronne and Matthew Antalek and Onural Ozturk and Gokcan Okur and Andrew C. Gordon and Ayis Pyrros and Frank H. Miller and Amir Borhani and Hatice Savas and Eric Hart and Drew Torigian and Jayaram K. Udupa and Elizabeth Krupinski and Ulas Bagci},\n  year={2025},\n  eprint={2503.20967},\n  archivePrefix={arXiv},\n  primaryClass={cs.CV},\n  url={https://arxiv.org/abs/2503.20967}, \n}";
const abstract = "The demand for high-quality synthetic data for model training and augmentation has never been greater in medical imaging. However, current evaluations predominantly rely on computational metrics that fail to align with human expert recognition. This leads to synthetic images that may appear realistic numerically but lack clinical authenticity, posing significant challenges in ensuring the reliability and effectiveness of AI-driven medical tools. To address this gap, we introduce GazeVal, a practical framework that synergizes expert eye-tracking data with direct radiological evaluations to assess the quality of synthetic medical images. GazeVal leverages gaze patterns of radiologists as they provide a deeper understanding of how experts perceive and interact with synthetic data in different tasks (i.e., diagnostic or Turing tests). Experiments with sixteen radiologists revealed that 96.6% of the generated images (by the most recent state-of-the-art AI algorithm) were identified as fake, demonstrating the limitations of generative AI in producing clinically accurate images.";
const figures: [string,string,number,number][] = [
  ['framework.png','The two tasks and their evaluation metrics.',1393,422],
  ['setup.png','Eye-tracking setup, calibration screen, and an example attention map.',1450,585],
  ['Box_Whisker2.png','Diagnostic agreement for real and synthetic chest X-rays.',841,392],
  ['table.png','Radiologist evaluations in the diagnostic and Turing tasks.',1154,315],
  ['Table2.png','Task-dependent fixation and scanpath measurements.',1085,176],
  ['IoUFigure3.png','Overlap between observers’ attention maps.',1130,468],
  ['pathology.png','Pathology details in generated chest X-rays.',643,210],
];
export default function GazeVal(){
  return <RecordPage title="Eyes Tell the Truth" kicker="GazeVal · CVPR Workshops 2025" summary="GazeVal Highlights Shortcomings of Generative AI in Medical Imaging">
    <Links items={[{href:'https://arxiv.org/pdf/2503.20967',label:'Read paper'},{href:'/research/',label:'All research'},{href:'/writing/evaluating-medical-ai-with-clinicians/',label:'Study note'}]}/>
    <Section title="Authors"><p>{authors.map(([name,n],i)=><React.Fragment key={name}>{i>0?', ':''}{name}<sup>{n}</sup></React.Fragment>)}</p><p>* Equal contribution.</p><details><summary>Affiliations</summary><ol>{institutions.map(i=><li key={i}>{i}</li>)}</ol></details></Section>
    <Section title="Abstract"><p>{abstract}</p></Section>
    <Section title="Experiment"><p>Sixteen radiologists reviewed real chest X-rays and images synthesized from reports with RoentGen. They first made diagnoses, then distinguished real images from generated ones. The eye tracker recorded where their attention went during each task.</p></Section>
    <Section title="Findings"><p>In this study, radiologists identified 96.6% of generated images as fake. Diagnostic agreement could be similar even when viewing patterns differed. Those differences increased over longer viewing periods and varied with the task. Generating convincing pathology remained particularly difficult.</p></Section>
    <section className="record-section figure-section" aria-labelledby="study-figures"><h2 id="study-figures">Figures</h2>
      {figures.map(([src,caption,width,height],i)=><figure className="record-figure" key={src}>
        <a href={'/assets/gazeval/'+src} aria-label={'Open full-size figure '+(i+1)+'. '+caption}>
          <img src={'/assets/gazeval/'+src} width={width} height={height} loading="lazy" alt={caption}/>
        </a>
        <figcaption><span>Fig. {i+1}</span>{caption}</figcaption>
      </figure>)}
    </section>
    <Section title="Reference"><Citation text={citation}/></Section>
  </RecordPage>;
}
