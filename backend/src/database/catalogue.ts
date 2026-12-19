/**
 * Reference catalogues seeded into the database.
 *
 * Copied verbatim from the frontend (`src/services/data.ts`), in the same
 * order, so names, levels and display order match the existing UI exactly.
 * `catalogue.spec.ts` fails if the two drift apart.
 */

export const SKILL_NAMES = [
  'Python', 'JavaScript', 'React', 'HTML & CSS', 'TypeScript', 'SQL', 'Data Analysis',
  'Machine Learning', 'Statistics', 'Data Visualization', 'Git', 'Figma', 'UI Design',
  'UX Research', 'Node.js', 'REST APIs', 'Docker', 'Cloud Computing', 'Cybersecurity',
  'Networking', 'Linux', 'Communication', 'Project Management', 'Deep Learning',
  'TensorFlow', 'Excel', 'Power BI',
] as const;

export const INTEREST_NAMES = [
  'Artificial Intelligence', 'Data Science', 'Web Development', 'UI/UX Design',
  'Cybersecurity', 'Cloud Computing', 'Mobile Development', 'Entrepreneurship',
] as const;

export type SkillName = (typeof SKILL_NAMES)[number];

export interface CatalogueCareer {
  id: string;
  title: string;
  category: string;
  description: string;
  color: string;
  icon: string;
  required: ReadonlyArray<{ name: SkillName; level: number }>;
}

export const CAREERS: readonly CatalogueCareer[] = [
  {
    id: 'data-scientist', title: 'Data Scientist', category: 'Data & AI',
    description: 'Turn complex data into meaningful insights and predictive models.',
    color: 'blue', icon: 'chart',
    required: [
      { name: 'Python', level: 4 }, { name: 'SQL', level: 3 }, { name: 'Statistics', level: 3 },
      { name: 'Machine Learning', level: 4 }, { name: 'Data Visualization', level: 3 },
    ],
  },
  {
    id: 'frontend', title: 'Frontend Developer', category: 'Engineering',
    description: 'Build intuitive, responsive web experiences for real users.',
    color: 'purple', icon: 'code',
    required: [
      { name: 'HTML & CSS', level: 4 }, { name: 'JavaScript', level: 4 }, { name: 'React', level: 3 },
      { name: 'TypeScript', level: 3 }, { name: 'Git', level: 3 },
    ],
  },
  {
    id: 'ai-engineer', title: 'AI / ML Engineer', category: 'Data & AI',
    description: 'Design, train and deploy intelligent machine learning systems.',
    color: 'teal', icon: 'brain',
    required: [
      { name: 'Python', level: 4 }, { name: 'Machine Learning', level: 4 }, { name: 'Deep Learning', level: 3 },
      { name: 'TensorFlow', level: 3 }, { name: 'Docker', level: 2 },
    ],
  },
  {
    id: 'ux', title: 'UI/UX Designer', category: 'Design',
    description: 'Craft thoughtful digital products with user-centered design.',
    color: 'pink', icon: 'design',
    required: [
      { name: 'Figma', level: 4 }, { name: 'UI Design', level: 4 }, { name: 'UX Research', level: 3 },
      { name: 'Communication', level: 3 },
    ],
  },
  {
    id: 'security', title: 'Cybersecurity Analyst', category: 'Security',
    description: 'Identify digital threats and help protect applications and systems.',
    color: 'orange', icon: 'shield',
    required: [
      { name: 'Cybersecurity', level: 4 }, { name: 'Networking', level: 3 }, { name: 'Linux', level: 3 },
      { name: 'Python', level: 2 },
    ],
  },
  {
    id: 'cloud', title: 'Cloud Engineer', category: 'Engineering',
    description: 'Build and maintain reliable infrastructure in the cloud.',
    color: 'green', icon: 'cloud',
    required: [
      { name: 'Cloud Computing', level: 4 }, { name: 'Linux', level: 3 }, { name: 'Docker', level: 3 },
      { name: 'Networking', level: 3 },
    ],
  },
];
