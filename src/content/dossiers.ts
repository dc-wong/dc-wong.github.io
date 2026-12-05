export type Workflow = {
  title: string;
  caption: string;
  steps: { label: string; detail: string }[];
};

export const workflows: Record<string, Workflow> = {
  abbvie: {
    title: 'From alert to resolution',
    caption: 'A high-level view of the incident-management workflow.',
    steps: [
      { label: 'Enterprise alert', detail: 'Infrastructure alerts enter the incident-management platform. The system supports eight incident families.' },
      { label: 'Governed runbook', detail: 'The incident is assigned a runbook. Tool access and operational guardrails constrain the actions available to the agents.' },
      { label: 'Investigation', detail: 'Custom agents investigate the incident and use the available tools to understand its root cause.' },
      { label: 'Resolve or escalate', detail: 'The workflow remediates and closes an incident when appropriate, or escalates it for further attention.' },
    ],
  },
  regeneron: {
    title: 'From assay data to a usable result',
    caption: 'Scientist-defined calculations, made repeatable.',
    steps: [
      { label: 'CSV / Excel', detail: 'Experimental data arrives in the formats scientists already use: CSV and Excel files.' },
      { label: 'Python pipelines', detail: 'Automated pipelines apply the quantitative assay logic and standardized calculations defined with research scientists.' },
      { label: 'Postgres', detail: 'Processed data becomes part of a consistent data product, supporting repeatable analysis.' },
      { label: 'Research interfaces', detail: 'Flask and Jinja2 interfaces bring experimental data from multiple databases into a single place for scientists.' },
    ],
  },
  'energy-intelligence': {
    title: 'How the application fits together',
    caption: 'A conceptual overview of the implemented Foundry application.',
    steps: [
      { label: 'EIA data', detail: 'Real U.S. Energy Information Administration data provides the market inputs for the natural gas intelligence application.' },
      { label: 'Market indicators', detail: 'Pipeline Builder transformations produce time-series indicators and forward-looking price projections.' },
      { label: 'Foundry Ontology', detail: 'Markets, indicators, events, and risk alerts are modeled as connected business objects.' },
      { label: 'AIP + Workshop', detail: 'AI-assisted market interpretation and governed Actions support strategic risk management in an executive-facing Workshop application.' },
    ],
  },
  milo: {
    title: 'The voice interface',
    caption: 'My contribution to the team’s assistive robotic arm.',
    steps: [
      { label: 'Voice input', detail: 'The microphone needs to hear the user in a noisy environment while keeping the system compact and affordable.' },
      { label: 'Speech recognition', detail: 'The audio system is integrated with Arduino speech recognition to interpret a user’s commands.' },
      { label: 'Robot response', detail: 'Recognized commands become inputs to the robotic arm, allowing the user to request help without a conventional manual control.' },
    ],
  },
};

export const dossierSections: Record<string, { heading: string; paragraphs: string[] }[]> = {
  'energy-intelligence': [
    { heading: 'The problem', paragraphs: ['A natural gas market dashboard needs to connect changes in the data to the decisions an executive has to make. The application brings market indicators, events, and strategic risk alerts into a shared operational view.'] },
    { heading: 'Data and application design', paragraphs: ['I built the application in Palantir Foundry and AIP using real EIA data. Pipeline Builder transformations produce time-series indicators and price projections. The Foundry Ontology connects markets, indicators, events, and risk alerts.', 'A Workshop interface makes that model available to users. AIP supports market interpretation, while governed Actions let users manage strategic risks from the application.'] },
    { heading: 'What I delivered', paragraphs: ['The result is an executive-facing market intelligence and risk-monitoring application, spanning data transformation, object modeling, AI-assisted interpretation, and an operational interface.'] },
  ],
  milo: [
    { heading: 'The problem', paragraphs: ['MILO is a team project intended to help people with paraplegia or limited upper-limb strength complete everyday tasks, including drinking water and connecting with family through video calls. Voice control gives the user another way to interact with the arm.'] },
    { heading: 'My contribution', paragraphs: ['I worked on the voice recognition and response system. The microphone needed to hear the user in noisy environments, retain high audio quality, and fit within the project’s cost and size constraints.', 'I integrated the audio system with Arduino speech recognition. That work connected the physical microphone design to the software interface used to interpret commands.'] },
    { heading: 'Recognition', paragraphs: ['The project was a RESNA Student Design Challenge finalist in 2024 and received an honorable mention in the TOM Global Innovation Challenge in 2025.'] },
  ],
  halo: [
    { heading: 'The design question', paragraphs: ['HALŌ explores a large-volume, on-body system for delivering medicine subcutaneously. The goal is to offer an alternative to IV infusion that supports patient mobility and treatment at home.'] },
    { heading: 'Approach', paragraphs: ['The team’s design and development work was informed by market analysis and patient feedback, with attention to existing patents. The concept was developed through the Sanofi Design Innovation Challenge.'] },
    { heading: 'Public scope', paragraphs: ['The public description covers the intended use and design approach. Detailed device specifications and development results are not included in the material available here.'] },
  ],
};
