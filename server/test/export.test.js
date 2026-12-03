const test = require('node:test');
const assert = require('node:assert');
const mammoth = require('mammoth');
const { toPdf, toDocx } = require('../src/export');
const { extractText } = require('../src/parse');
const { analyzeResume } = require('../src/analyze');

const resume = {
  title: 'Test', template: 'modern', accent: '#0f766e',
  data: {
    personal: { fullName: 'Ana Lee', title: 'Data Analyst', email: 'ana@lee.dev', phone: '+44 7700 900123', location: 'London, UK', linkedin: 'linkedin.com/in/analee', summary: 'Analyst with 3 years of SQL and Tableau experience — curly “quotes” too.' },
    experience: [{ role: 'Data Analyst', company: 'Shop Co', start: 'Jan 2022', current: true, description: 'Built Tableau dashboards used by 40 managers\nAutomated weekly reporting with Python, saving 6 hours/week\nAnalyzed churn across 2M orders' }],
    education: [{ degree: 'BSc Mathematics', school: 'UCL', end: '2021' }],
    skills: ['SQL', 'Python', 'Tableau', 'Excel'],
    certifications: [{ name: 'Google Data Analytics', issuer: 'Google', date: '2023' }],
  },
};

// The real test of "ATS-friendly": parse our own export back and score it.
for (const template of ['modern', 'classic', 'minimal']) {
  test(`PDF (${template}) is text-based and re-parses with all sections`, async () => {
    const buf = await toPdf({ ...resume, template });
    assert.strictEqual(buf.subarray(0, 4).toString(), '%PDF');
    const { text } = await extractText({ originalname: 'r.pdf', buffer: buf });
    assert.match(text, /Ana Lee/);
    assert.match(text, /Automated weekly reporting/);
    const r = analyzeResume({ text, fileType: 'pdf' });
    assert.ok(r.sections.filter((s) => s.required).every((s) => s.found), `sections: ${JSON.stringify(r.sections.filter((s) => !s.found))}`);
    assert.ok(r.contact.email && r.contact.phone);
  });
}

test('DOCX opens and re-parses with all sections', async () => {
  const buf = await toDocx(resume);
  assert.strictEqual(buf.subarray(0, 2).toString(), 'PK'); // zip container
  const { value } = await mammoth.extractRawText({ buffer: buf });
  assert.match(value, /Automated weekly reporting/);
  const r = analyzeResume({ text: value, fileType: 'docx' });
  assert.ok(r.sections.filter((s) => s.required).every((s) => s.found));
});
