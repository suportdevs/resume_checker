const test = require('node:test');
const assert = require('node:assert');
const { resumeToText } = require('../src/resumes');
const { analyzeResume } = require('../src/analyze');

test('builder data converts to ATS-readable text with sections and bullets', () => {
  const text = resumeToText({
    personal: { fullName: 'Ana Lee', title: 'Data Analyst', email: 'ana@lee.dev', phone: '+44 7700 900123', location: 'London, UK', linkedin: 'linkedin.com/in/analee', summary: 'Analyst with 3 years of SQL and Tableau experience.' },
    experience: [{ role: 'Data Analyst', company: 'Shop Co', start: 'Jan 2022', current: true, description: 'Built Tableau dashboards used by 40 managers\n- Automated weekly reporting with Python, saving 6 hours/week\nAnalyzed churn across 2M orders' }],
    education: [{ degree: 'BSc Mathematics', school: 'UCL', end: '2021' }],
    skills: ['SQL', 'Python', 'Tableau', 'Excel'],
  });
  assert.match(text, /^EXPERIENCE$/m);
  assert.match(text, /^• Automated weekly reporting/m);
  assert.match(text, /Jan 2022 – Present/);
  const r = analyzeResume({ text, fileType: 'pdf' });
  assert.ok(r.sections.filter((s) => s.required).every((s) => s.found), 'all required sections found');
  assert.strictEqual(r.summary.bulletCount, 3);
  assert.strictEqual(r.contact.location, 'London, UK');
});
