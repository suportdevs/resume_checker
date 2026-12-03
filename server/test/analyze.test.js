const test = require('node:test');
const assert = require('node:assert');
const { analyzeResume } = require('../src/analyze');

const GOOD = `Jane Doe
Austin, TX | jane.doe@gmail.com | +1 512 555 0199 | linkedin.com/in/janedoe | github.com/janedoe

SUMMARY
Full-stack engineer with 5 years of experience building React and Node.js applications used by 200K+ users.

EXPERIENCE
Senior Software Engineer, Acme Corp — Jan 2021 – Present
• Led migration of a monolith to microservices on AWS, cutting deploy time by 70%
• Built a React design system adopted by 6 teams, reducing UI bugs by 35%
• Optimized PostgreSQL queries, lowering p95 API latency from 900ms to 180ms
• Mentored 4 junior engineers through weekly code reviews
Software Engineer, Beta Inc — Jun 2018 – Dec 2020
• Developed REST APIs in Node.js and Express serving 2M requests/day
• Automated CI/CD with GitHub Actions and Docker, saving 10 hours per week
• Responsible for the billing dashboard
• Worked on the onboarding flow

EDUCATION
B.S. Computer Science, University of Texas — 2018

SKILLS
JavaScript, TypeScript, React, Next.js, Node.js, Express, PostgreSQL, MongoDB, AWS, Docker, Kubernetes, Git, Jest, Agile

PROJECTS
• Created an open-source resume parser with 1,200 GitHub stars
`.repeat(1);

test('good resume scores well and finds sections/contact', () => {
  const r = analyzeResume({ text: GOOD });
  assert.ok(r.summary.score >= 65, `score ${r.summary.score}`);
  assert.ok(r.contact.email && r.contact.phone && r.contact.linkedin);
  assert.strictEqual(r.contact.location, 'Austin, TX');
  assert.ok(r.sections.filter((s) => s.required).every((s) => s.found));
  assert.ok(r.keywords.resumeSkills.includes('react'));
  assert.ok(r.issues.some((i) => i.id === 'weak-phrases'));
  assert.ok(r.rewrites.some((w) => w.improved.startsWith('Led the billing')));
  console.log('score', r.summary.score, r.categories.map((c) => `${c.key}:${c.score}`).join(' '));
});

test('job description matching', () => {
  const jd = 'Senior Full Stack Engineer\nWe need React, TypeScript, GraphQL, Node.js and Kubernetes experience. GraphQL is a must. Terraform on AWS. Kubernetes clusters.';
  const r = analyzeResume({ text: GOOD, jobDescription: jd });
  const missing = r.keywords.missing.map((m) => m.term);
  const matched = r.keywords.matched.map((m) => m.term);
  assert.ok(missing.includes('graphql'));
  assert.ok(matched.includes('react') && matched.includes('kubernetes'));
  assert.strictEqual(r.summary.jobTitle, 'Senior Full Stack Engineer');
  console.log('match', r.keywords.matchRate, 'missing', missing);
});

test('empty/scanned resume is flagged critical', () => {
  const r = analyzeResume({ text: 'John' });
  assert.ok(r.summary.score <= 15);
  assert.ok(r.issues.some((i) => i.id === 'unreadable'));
});
