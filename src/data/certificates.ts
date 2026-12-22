/**
 * Earned certificates and participation records.
 * Add an original file path only when the certificate document is stored in public/.
 */
export interface Certificate {
  id: string;
  title: string;
  issuer?: string;
  date?: string;
  type?: 'pdf' | 'image';
  file?: string;
  preview?: string;
  verifyUrl?: string;
  credentialId?: string;
  learning: string;
}

export const certificates: Certificate[] = [
  {
    id: 'introduction-to-data-science',
    title: 'Introduction to Data Science',
    learning:
      'Built a foundation in the data-science workflow: understanding a problem, exploring data, finding patterns, and using evidence to support decisions.',
  },
  {
    id: 'programming-with-python',
    title: 'Programming with Python',
    learning:
      'Strengthened programming fundamentals and the ability to express a solution as clear, step-by-step Python code.',
  },
  {
    id: 'programming-with-python-3x',
    title: 'Programming with Python 3.X',
    issuer: 'Simplilearn',
    date: '10 July 2026',
    type: 'pdf',
    credentialId: '10452092',
    learning:
      'Practised Python syntax, variables, conditionals, loops, functions, collections, debugging, file handling, modules, and classes.',
  },
  {
    id: 'uno-q-build-lab',
    title: 'UNO Q Build Lab',
    learning:
      'Explored hands-on prototyping with the Arduino UNO Q platform and the workflow of taking an AI model toward an app experience.',
  },
  {
    id: 'adobe-university-hackathon',
    title: 'Adobe University Hackathon',
    issuer: 'Participation',
    learning:
      'Practised turning an idea into a solution with a team, working through problems under time constraints, and communicating a project clearly.',
  },
];
