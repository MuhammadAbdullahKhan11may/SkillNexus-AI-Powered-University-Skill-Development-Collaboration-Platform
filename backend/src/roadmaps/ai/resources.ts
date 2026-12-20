/**
 * Allowed learning links, keyed by the EXACT skill names in the SkillNexus catalogue (27).
 * Gemini may only use links from this list, so it cannot invent URLs.
 * TODO before demo: open every link once and replace any that no longer work.
 */
export interface Resource {
  title: string;
  url: string;
}

export const RESOURCES: Record<string, Resource[]> = {
  Python: [{ title: 'Official Python Tutorial', url: 'https://docs.python.org/3/tutorial/' }],
  JavaScript: [{ title: 'MDN JavaScript Guide', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide' }],
  React: [{ title: 'React: Learn', url: 'https://react.dev/learn' }],
  'HTML & CSS': [{ title: 'MDN Learn Web Development', url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development' }],
  TypeScript: [{ title: 'TypeScript Handbook', url: 'https://www.typescriptlang.org/docs/handbook/intro.html' }],
  SQL: [{ title: 'SQLBolt Interactive Lessons', url: 'https://sqlbolt.com/' }],
  'Data Analysis': [{ title: 'pandas: Getting Started', url: 'https://pandas.pydata.org/docs/getting_started/index.html' }],
  'Machine Learning': [{ title: 'scikit-learn User Guide', url: 'https://scikit-learn.org/stable/user_guide.html' }],
  Statistics: [{ title: 'Khan Academy: Statistics and Probability', url: 'https://www.khanacademy.org/math/statistics-probability' }],
  'Data Visualization': [{ title: 'Matplotlib Tutorials', url: 'https://matplotlib.org/stable/tutorials/index.html' }],
  Git: [{ title: 'Pro Git Book', url: 'https://git-scm.com/book/en/v2' }],
  Figma: [{ title: 'Figma Help Center', url: 'https://help.figma.com/' }],
  'UI Design': [{ title: 'Material Design 3', url: 'https://m3.material.io/' }],
  'UX Research': [{ title: 'Nielsen Norman Group: Research Articles', url: 'https://www.nngroup.com/topic/research-methods/' }],
  'Node.js': [{ title: 'Node.js Learn', url: 'https://nodejs.org/en/learn' }],
  'REST APIs': [{ title: 'MDN: Introduction to Web APIs', url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Client-side_APIs/Introduction' }],
  Docker: [{ title: 'Docker: Get Started', url: 'https://docs.docker.com/get-started/' }],
  'Cloud Computing': [{ title: 'AWS: What is Cloud Computing', url: 'https://aws.amazon.com/what-is/cloud-computing/' }],
  Cybersecurity: [{ title: 'OWASP Top Ten', url: 'https://owasp.org/www-project-top-ten/' }],
  Networking: [{ title: 'Cloudflare Learning Center', url: 'https://www.cloudflare.com/learning/' }],
  Linux: [{ title: 'Linux Journey', url: 'https://linuxjourney.com/' }],
  Communication: [{ title: 'MindTools: Communication Skills', url: 'https://www.mindtools.com/pages/main/newMN_CS.htm' }],
  'Project Management': [{ title: 'Atlassian: Project Management Guide', url: 'https://www.atlassian.com/agile/project-management' }],
  'Deep Learning': [{ title: 'Dive into Deep Learning', url: 'https://d2l.ai/' }],
  TensorFlow: [{ title: 'TensorFlow Tutorials', url: 'https://www.tensorflow.org/tutorials' }],
  Excel: [{ title: 'Microsoft Excel Support', url: 'https://support.microsoft.com/en-us/excel' }],
  'Power BI': [{ title: 'Power BI Documentation', url: 'https://learn.microsoft.com/en-us/power-bi/' }],
};

export function resourcesFor(skillNames: string[]): Resource[] {
  return skillNames.flatMap((n) => RESOURCES[n] ?? []);
}

export function allowedUrlSet(skillNames: string[]): Set<string> {
  return new Set(resourcesFor(skillNames).map((r) => r.url));
}
