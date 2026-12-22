/**
 * Certificates and verified participation records shown on the portfolio.
 * Certificate images are kept in the public GitHub repository and linked via raw URLs.
 */
export interface Certificate {
  id: string;
  title: string;
  issuer: string;
  date: string;
  type: 'pdf' | 'image';
  file: string;
  preview?: string;
  credentialId?: string;
  learning: string;
}

const raw = 'https://raw.githubusercontent.com/UjjwalPratap001/ujjwal-portfolio/main/';

export const certificates: Certificate[] = [
  {
    id: 'introduction-to-data-science',
    title: 'Introduction to Data Science',
    issuer: 'Simplilearn SkillUp',
    date: '19 July 2026',
    type: 'image',
    file: raw + 'cf2.png',
    preview: raw + 'cf2.png',
    credentialId: '10486921',
    learning:
      'Learned the foundations of data science, including exploratory data analysis, descriptive and inferential statistics, Python libraries, introductory machine learning, and ways to interpret data patterns.',
  },
  {
    id: 'programming-with-python-3x',
    title: 'Programming with Python 3.X',
    issuer: 'Simplilearn SkillUp',
    date: '10 July 2026',
    type: 'image',
    file: raw + 'cf1.png',
    preview: raw + 'cf1.png',
    credentialId: '10452092',
    learning:
      'Strengthened Python fundamentals: syntax, variables and data types, conditionals, loops, functions, collections, debugging, file handling, modules, and object-oriented programming basics.',
  },
  {
    id: 'adobe-university-hackathon',
    title: 'Adobe University Hackathon',
    issuer: 'Adobe · Unstop',
    date: '9 August 2026',
    type: 'image',
    file: raw + 'cf3.png',
    preview: raw + 'cf3.png',
    learning:
      'Gained hackathon experience by collaborating with a team, exploring a problem, sharing ideas, and working through a time-bound innovation challenge.',
  },
  {
    id: 'uno-q-build-lab',
    title: 'UNO Q Build Lab',
    issuer: 'hackFront India × Arduino',
    date: '8 October 2026 · Issued 13 October 2026',
    type: 'image',
    file: raw + 'cf4.png',
    preview: raw + 'cf4.png',
    credentialId: 'f5edhnooc46l',
    learning:
      'Explored hands-on building and technical experimentation with the Arduino UNO Q ecosystem while practising creative problem-solving, curiosity, innovation, and collaboration.',
  },
  {
    id: 'build-with-bharat-5',
    title: 'Build with Bharat 5.0',
    issuer: 'Codeverse · Team GLAXITECODERS',
    date: '6 November 2026',
    type: 'image',
    file: raw + 'build%20with%20bharat%20certifiacate.jpg',
    preview: raw + 'build%20with%20bharat%20certifiacate.jpg',
    learning:
      'Participated in a national-level hackathon, building experience in team collaboration, problem framing, and exploring practical technology-led solutions under event constraints.',
  },
];
