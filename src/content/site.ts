export const profile = {
  name: 'David Wong',
  email: 'david.wong@u.northwestern.edu',
  location: 'Chicago, Illinois',
  resume: '/assets/docs/David_Wong_Resume.pdf',
  github: 'https://github.com/dc-wong',
  linkedin: 'https://www.linkedin.com/in/david-c-w-nu2027/',
  scholar: 'https://scholar.google.com/citations?user=PFAy4YkAAAAJ&hl=en',
};

export type LinkItem = { label: string; href: string };

export type Experience = {
  organization: string;
  role: string;
  period: string;
  place: string;
  summary: string;
  details: string[];
  measure?: string;
};

export const experience: Experience[] = [
  {
    organization: 'AbbVie',
    role: 'AI Agent Engineering Co-op',
    period: 'Mar–Sep 2026',
    place: 'North Chicago, IL',
    summary: 'Built a production incident-management platform that investigates enterprise alerts, follows governed runbooks, and resolves or escalates infrastructure issues.',
    details: [
      'Implemented core components for six custom agents across eight incident families.',
      'Balanced flexible investigation with scoped MCP tool access, strict runbooks, and operational guardrails.',
      'Worked with subject matter experts to improve root-cause understanding and remediation.',
      'Automated work previously handled by 5+ people.',
      'Saved AbbVie $10M+ across automation and other contributions.',
      'Reached 65% automated incident closure within eight weeks.',
    ],
    measure: '$10M+ saved across contributions',
  },
  {
    organization: 'Regeneron Pharmaceuticals',
    role: 'Data Engineering Co-op',
    period: 'Jun–Dec 2025',
    place: 'Tarrytown, NY',
    summary: 'Turned scientist-defined assays and experimental data into repeatable Python and Postgres pipelines and practical research interfaces.',
    details: [
      'Automated calculations from CSV and Excel data drops to produce decision-ready outputs.',
      'Built Flask and Jinja2 interfaces that brought together data from multiple databases.',
      'Worked directly with research scientists to preserve assay logic and experimental context.',
    ],
    measure: 'Three weeks to less than one hour for an assay workflow',
  },
  {
    organization: 'Northwestern Medicine',
    role: 'Undergraduate Researcher · Machine & Hybrid Intelligence Lab',
    period: 'Mar 2024–present',
    place: 'Chicago, IL',
    summary: 'Study medical AI with radiologists, combining eye tracking, computer vision, model evaluation, and clinical expertise.',
    details: [
      'Helped lead study design, radiologist recruitment, experiments, data analysis, and manuscript development.',
      'Co-developed GazeVal with 16 radiologists to evaluate synthetic chest X-rays.',
      'Published three first-author papers, including one at CVPR Workshops 2025.',
    ],
    measure: 'Three first-author publications',
  },
];

export type Project = {
  slug: string;
  title: string;
  category: string;
  summary: string;
  contribution: string;
  outcome: string;
  image: string;
  imageAlt: string;
  links: LinkItem[];
};

export const projects: Project[] = [
  {
    slug: 'energy-intelligence',
    title: 'U.S. Energy Market Intelligence',
    category: 'Data systems · Applied AI',
    summary: 'An executive-facing natural gas market intelligence and risk-monitoring application built in Palantir Foundry and AIP with real EIA data.',
    contribution: 'Built Pipeline Builder transformations, time-series indicators, price projections, an Ontology for markets and risk alerts, and governed Workshop Actions.',
    outcome: 'Brought market context and AI-assisted interpretation into one decision-support workflow.',
    image: '/assets/projects/Palantir-Emblem.png',
    imageAlt: 'Palantir emblem',
    links: [],
  },
  {
    slug: 'milo',
    title: 'MILO: Voice-Controlled Robotic Arm',
    category: 'Assistive engineering',
    summary: 'A voice-controlled robotic arm designed to help people with limited upper-limb strength with everyday tasks.',
    contribution: 'Developed the voice recognition and response system, including a microphone for noisy environments and integration with Arduino speech recognition.',
    outcome: 'RESNA Student Design Challenge finalist in 2024; honorable mention from the TOM Global Innovation Challenge in 2025.',
    image: '/assets/projects/milo_arm.png',
    imageAlt: 'MILO robotic arm prototype',
    links: [{ label: 'Project page', href: 'https://numedicalmakers.org/project1.html' }],
  },
  {
    slug: 'halo',
    title: 'HALŌ',
    category: 'Medical device design',
    summary: 'A concept for a large-volume on-body medicine delivery system developed for the Sanofi Design Innovation Challenge.',
    contribution: 'Worked on a design intended to offer an at-home alternative to IV infusions, informed by patient feedback and market analysis.',
    outcome: 'Public project details remain limited.',
    image: '/assets/projects/sanofi_logo.jpeg',
    imageAlt: 'Sanofi logo',
    links: [{ label: 'Competition page', href: 'https://sanofi-challenge.web.app/' }],
  },
];

export type Publication = {
  title: string;
  authors: string;
  venue: string;
  year: number;
  description: string;
  links: LinkItem[];
};

export const publications: Publication[] = [
  {
    title: 'GazeVaLM: A Multi-Observer Eye-Tracking Benchmark for Evaluating Clinical Realism in AI-Generated X-Rays',
    authors: 'David Wong*, Zeynep Isik, Bin Wang, Marouane Tliba, Gorkem Durak, et al.',
    venue: 'ETRA',
    year: 2026,
    description: 'A multi-observer benchmark for assessing clinical realism in AI-generated X-rays using expert eye tracking.',
    links: [{ label: 'Read paper', href: 'https://dl.acm.org/doi/full/10.1145/3797246.3806796' }],
  },
  {
    title: 'Shifts in Doctors’ Eye Movements Between Real and AI-Generated Medical Images',
    authors: 'David Wong*, Bin Wang*, Gorkem Durak, Marouane Tliba, et al.',
    venue: 'ETRA',
    year: 2025,
    description: 'A study of how clinicians look at real and synthetic medical images.',
    links: [{ label: 'Read paper', href: 'https://dl.acm.org/doi/full/10.1145/3715669.3726789' }],
  },
  {
    title: 'Eyes Tell the Truth: GazeVal Highlights Shortcomings of Generative AI in Medical Imaging',
    authors: 'David Wong*, Bin Wang*, Gorkem Durak, Marouane Tliba, et al.',
    venue: 'CVPR Workshops · Oral',
    year: 2025,
    description: 'Expert gaze and clinical judgment reveal where synthetic chest X-rays fall short.',
    links: [
      { label: 'Read paper', href: 'https://openaccess.thecvf.com/content/CVPR2025W/SyntaGen/papers/Wong_Eyes_Tell_the_Truth_GazeVal_Highlights_Shortcomings_of_Generative_AI_CVPRW_2025_paper.pdf' },
      { label: 'Explore GazeVal', href: '/gazeval/' },
    ],
  },
];

// Notes explain existing project and research material; they are not personal essays.
export const notes = [
  {
    slug: 'evaluating-medical-ai-with-clinicians',
    type: 'Research explained',
    title: 'What GazeVal measures',
    summary: 'Two tasks, sixteen radiologists, and a closer look at the clinical realism of synthetic chest X-rays.',
    year: '2025 research',
    related: '/gazeval/',
    relatedLabel: 'Full research page and paper',
    sections: [
      { heading: 'Why expert evaluation matters', paragraphs: ['A computational image-quality score does not necessarily tell us whether a synthetic image is clinically convincing. GazeVal combines direct radiological evaluations with eye tracking to study that gap. It measures both what clinicians conclude and how they look at an image.'] },
      { heading: 'Two different tasks', paragraphs: ['Real chest X-rays and their reports were used to generate synthetic images with RoentGen, a latent diffusion model. Radiologists then reviewed a mixture of real and synthetic images in two settings.', 'In the diagnostic task, radiologists were asked to provide a diagnosis without knowing that synthetic images were included. In the Turing task, they were asked to decide whether an image was real or generated. Eye tracking recorded their gaze in both settings.'] },
      { heading: 'What the study found', paragraphs: ['In experiments with sixteen radiologists, 96.6% of the generated images were identified as fake. Real and synthetic images could produce similar diagnostic agreement while still prompting different viewing patterns.', 'The gaze analyses also showed that visual attention depended on the task. Fixation-based and scanpath-based congruency, together with shared-attention measurements, helped quantify those differences.'] },
      { heading: 'How to interpret the result', paragraphs: ['The results describe the model, images, observers, and tasks evaluated in this study. They are evidence of a gap between numerical image realism and expert clinical judgment in that setting, rather than a performance claim about every generative model.', 'The full paper and project page include the experimental setup, figures, and evaluation details.'] },
    ],
  },
  {
    slug: 'building-for-the-person-at-the-end',
    type: 'Project explained',
    title: 'From market data to an operational application',
    summary: 'The data, object model, and interface behind a natural gas intelligence project in Palantir Foundry.',
    year: 'Project note',
    related: '/work/energy-intelligence/',
    relatedLabel: 'Explore the project',
    sections: [
      { heading: 'Start with the data', paragraphs: ['The U.S. Energy Market Intelligence project uses real EIA data to support an executive-facing natural gas market application. Pipeline Builder transformations turn the inputs into time-series indicators and forward-looking price projections.'] },
      { heading: 'Give the data an operational structure', paragraphs: ['The Foundry Ontology represents markets, indicators, events, and risk alerts as connected objects. This gives the interface a model of the decisions and information it needs to expose, rather than leaving users to navigate disconnected tables.'] },
      { heading: 'Connect interpretation to action', paragraphs: ['AIP adds AI-assisted market interpretation. A Workshop application presents the market context and supports governed Actions for managing strategic risks.', 'The project spans the path from data preparation to an interface for decision support: transformations, indicators, object modeling, AI-assisted interpretation, and application actions.'] },
    ],
  },
];
