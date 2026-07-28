// import type { Route } from "./+types/home";
import React from "react";
// import Link from "react-router-dom/";
import Carousel from "../components/Carousel";
import Publications from "../components/Publications";
// import ListedSection from "../components/Publications";

// export function meta({}: Route.MetaArgs) {
//   return [
//     { title: "New React Router App" },
//     { name: "description", content: "Welcome to React Router!" },
//   ];
// }

export default function Home() {
  const resumeLinks = [
    { label: "PDF", href: "/assets/docs/David_Wong_Resume.pdf" },
    { label: "HTML", href: "/assets/docs/David_Wong_Resume.html" },
  ];

  const highlights = [
    "AI Engineering Co-op at AbbVie",
    "Medical AI + human-AI interaction researcher",
    "Biomedical Engineering + Computer Science",
  ];

  const stats = [
    { value: "3", label: "First-Author AI research publications" },
    { value: "June 2027", label: "Graduating soon" },
    { value: "AI", label: "Agents, Automation, Data Systems" },
  ];

  const selfImages = [
    "/assets/self/img_1.jpg",
    // "/assets/self/img_2.jpg",
    "/assets/self/img_3.jpeg",
    "/assets/self/img_4.jpg",
    "/assets/self/img_5.jpg",
  ];

  const publications = [
    {
      id: 1,
      title: "GazeVaLM: A Multi-Observer Eye-Tracking Benchmark for Evaluating Clinical Realism in AI-Generated X-Rays",
      authors: "David Wong*, Zeynep Isik, Bin Wang, Marouane Tliba, Gorkem Durak, et al.",
      venue: "ETRA",
      year: 2026,
      links: [
        { label: "Paper", href: "https://dl.acm.org/doi/full/10.1145/3797246.3806796" },
        { label: "Dataset", href: "https://huggingface.co/datasets/davidcwong/GazeVaLM" },
      ],
      image: "/assets/projects/etra2.jpg",
    },
    {
      id: 2,
      title: "Shifts in Doctors’ Eye Movements Between Real and AI-Generated Medical Images",
      authors: "David Wong*, Bin Wang*, Gorkem Durak, Marouane Tliba, et al.",
      venue: "ETRA",
      year: 2025,
      links: [
        { label: "Paper", href: "https://dl.acm.org/doi/full/10.1145/3715669.3726789" },
      ],
      image: "/assets/projects/etralogo.png",
    },
    {
      id: 3,
      title: "Eyes Tell the Truth: GazeVal Highlights Shortcomings of Generative AI in Medical Imaging",
      authors: "David Wong*, Bin Wang*, Gorkem Durak, Marouane Tliba, et al.",
      venue: "CVPRW [Oral]",
      year: 2025,
        links: [
        { label: "Paper", href: "https://openaccess.thecvf.com/content/CVPR2025W/SyntaGen/papers/Wong_Eyes_Tell_the_Truth_GazeVal_Highlights_Shortcomings_of_Generative_AI_CVPRW_2025_paper.pdf" },
        { label: "Project Page", href: "/gazeval" },
      ],
      image: "/assets/projects/gazevallogo.png",
    },
  ];

  const projects = [
    {
      id: 1,
      title: "U.S. Energy Market Intelligence & Risk Monitoring Platform",
      authors: "Built an executive-facing U.S. natural gas market intelligence application in Palantir Foundry and AIP using real EIA data. Developed Pipeline Builder transformations, time-series market indicators, and forward-looking price projections; modeled markets, indicators, events, and risk alerts through the Foundry Ontology; and integrated AIP for AI-assisted market interpretation. Delivered a Workshop application with governed Actions for managing strategic risks and supporting executive decision-making.",
      venue: "Palantir Foundry + AIP",
      // year: 2026,
      links: [
        // { label: "Competition Page", href: "https://sanofi-challenge.web.app/" },
      ],
      image: "/assets/projects/Palantir-Emblem.png",
    },
    {
      id: 2,
      title: "HALŌ",
      authors: "As a part of the Sanofi Design Innovation Challenge, we designed a large-volume, on-body delivery system to deliver medicine subcutaneously as an alternative to IV infusions which improves the mobility of patients and allows for at-home treatment administration. The design and development of this system is built upon market analysis and patient feedback while avoiding patent infringement. This description is limited as the competition is still in progress.",
      venue: "",
      // year: 2025,
      links: [
        { label: "Competition Page", href: "https://sanofi-challenge.web.app/" },
      ],
      image: "/assets/projects/sanofi_logo.jpeg",
    },
    {
      id: 3,
      title: "MILO: Voice-Controlled Robotic Arm",
      authors: "A robotic arm that responds to a user's voice commands to assist paraplegic patients & patients with limited upper limb strength to do daily tasks, such as connect with family via video calling & drink water. My primary contribution is voice recognition & response system by building a microphone that is able to hear the user in noisy environments, optimizing the system for lower costs and a smaller size while maintaining high audio quality, and integrating the system with Arduino's speech recognition. This project made it to RESNA Student Design Challenge Finalist 2024 and recceived an honorable mention from the TOM Global Innovation Challenge 2025.",
      venue: "",
      // year: 2025,
      links: [
        { label: "Project Page", href: "https://numedicalmakers.org/project1.html" },
      ],
      image: "/assets/projects/milo_arm.png",
    },
  ];

  return (
    <main className="site-shell">
      <section className="hero-panel" aria-labelledby="intro-title">
        <div className="hero-copy">
          <p className="eyebrow">AI engineer / researcher / builder</p>
          <h1 id="intro-title">David Wong</h1>
          <p className="hero-subtitle">
            Soon-to-graduate AI engineer at Northwestern building production AI agents,
            medical AI evaluation systems, and decision tools for real-world teams.
          </p>

          <div className="highlight-list" aria-label="Professional highlights">
            {highlights.map((highlight) => (
              <span key={highlight}>{highlight}</span>
            ))}
          </div>

          <div className="hero-actions" aria-label="Profile links">
            <a href="mailto:david.wong@u.northwestern.edu" className="button primary">Email me</a>
            <a href="https://scholar.google.com/citations?user=PFAy4YkAAAAJ&hl=en" target="_blank" rel="noopener noreferrer" className="button secondary">Scholar</a>
            <a href="https://huggingface.co/davidcwong" target="_blank" rel="noopener noreferrer" className="button secondary">Hugging Face</a>
            <a href="https://github.com/dc-wong" target="_blank" rel="noopener noreferrer" className="button secondary">GitHub</a>
            <a href="https://www.linkedin.com/in/david-c-w-nu2027/" target="_blank" rel="noopener noreferrer" className="button secondary">LinkedIn</a>
          </div>

          <div className="resume-links">
            Resume:
            {resumeLinks.map((link, index) => (
              <React.Fragment key={link.label}>
                {" "}
                <a href={link.href} target="_blank" rel="noopener noreferrer">
                  {link.label}
                </a>
                {index < resumeLinks.length - 1 ? " /" : ""}
              </React.Fragment>
            ))}
          </div>
        </div>

        <aside className="hero-media" aria-label="David Wong photos">
          <Carousel images={selfImages} maxHeight={460} />
        </aside>
      </section>

      <section className="stats-grid" aria-label="Portfolio highlights">
        {stats.map((stat) => (
          <div className="stat-card" key={stat.label}>
            <strong>{stat.value}</strong>
            <span>{stat.label}</span>
          </div>
        ))}
      </section>

      <section className="content-section about-section">
        <h2>About</h2>
        <p>
          I am a fourth-year undergraduate at
          <a href="https://www.northwestern.edu/" target="_blank" rel="noopener noreferrer"> Northwestern University </a>
          studying Biomedical Engineering and Computer Science. I currently work at
          <a href="https://www.abbvie.com/" target="_blank" rel="noopener noreferrer"> AbbVie </a>
          as an AI Engineering Co-op, where I help build production AI agent systems for enterprise incident management, observability, and automated remediation.
        </p>
        <p>
          I also conduct research as a Research Intern in the
          <a href="https://bagcilab.com/" target="_blank" rel="noopener noreferrer"> Machine and Hybrid Intelligence Lab </a>
          under
          <a href="https://scholar.google.com/citations?user=9LUdPM4AAAAJ&hl=en" target="_blank" rel="noopener noreferrer"> Professor Ulas Bagci</a>,
          focusing on medical AI, computer vision, and human-AI interaction.
        </p>
      </section>

      <Publications title="Publications" items={publications} />
      <Publications title="Projects" items={projects} />
    </main>
  )
}
