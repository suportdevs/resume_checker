const express = require('express');
const db = require('./db');
const { requireAuth } = require('./auth');
const { analyzeResume } = require('./analyze');
const { toPdf, toDocx } = require('./export');

const router = express.Router();
router.use(requireAuth);

const UUID_RE = /^[0-9a-f-]{36}$/i;
const TEMPLATES = ['modern', 'classic', 'minimal'];
const COLOR_RE = /^#[0-9a-f]{6}$/i;

// Builder data -> plain text with standard headings and "•" bullets: the same
// shape an ATS extracts from a well-made PDF, so the score reflects the export.
function resumeToText(d = {}) {
  const p = d.personal || {};
  const out = [];
  const line = (...parts) => parts.filter(Boolean).join(' | ');
  const bullets = (s) => String(s || '').split('\n').map((b) => b.replace(/^[•\-*]\s*/, '').trim()).filter(Boolean).map((b) => `• ${b}`);
  const dates = (x) => [x.start, x.current ? 'Present' : x.end].filter(Boolean).join(' – ');

  out.push(p.fullName || '', p.title || '', line(p.location, p.email, p.phone, p.linkedin, p.website), '');
  if (p.summary) out.push('SUMMARY', p.summary, '');
  if (d.experience?.length) {
    out.push('EXPERIENCE');
    d.experience.forEach((e) => out.push(line(e.role, e.company, e.location), dates(e), ...bullets(e.description), ''));
  }
  if (d.education?.length) {
    out.push('EDUCATION');
    d.education.forEach((e) => out.push(line(e.degree, e.school, e.location), dates(e), ...bullets(e.details), ''));
  }
  if (d.skills?.length) out.push('SKILLS', d.skills.join(', '), '');
  if (d.projects?.length) {
    out.push('PROJECTS');
    d.projects.forEach((x) => out.push(line(x.name, x.link), ...bullets(x.description), ''));
  }
  if (d.certifications?.length) {
    out.push('CERTIFICATIONS');
    d.certifications.forEach((c) => out.push(line(c.name, c.issuer, c.date)));
  }
  return out.join('\n');
}

function clean(body) {
  const out = {};
  if (body.title !== undefined) out.title = String(body.title).trim().slice(0, 120) || 'Untitled resume';
  if (body.template !== undefined) out.template = TEMPLATES.includes(body.template) ? body.template : 'modern';
  if (body.accent !== undefined) out.accent = COLOR_RE.test(body.accent) ? body.accent : '#2563eb';
  if (body.data !== undefined) {
    if (typeof body.data !== 'object' || body.data === null || Array.isArray(body.data)) {
      const e = new Error('Invalid resume data.'); e.status = 400; throw e;
    }
    out.data = body.data;
  }
  return out;
}

async function findOwn(req, res) {
  if (!UUID_RE.test(req.params.id)) { res.status(404).json({ error: 'Resume not found.' }); return null; }
  const { rows } = await db.query('SELECT * FROM resumes WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
  if (!rows[0]) { res.status(404).json({ error: 'Resume not found.' }); return null; }
  return rows[0];
}

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT id, title, template, accent, last_score, created_at, updated_at,
              data->'personal'->>'fullName' AS full_name, data->'personal'->>'title' AS job_title
         FROM resumes WHERE user_id = $1 ORDER BY updated_at DESC`, [req.user.id]);
    res.json(rows);
  } catch (err) { next(err); }
});

router.post('/', async (req, res, next) => {
  try {
    const c = clean({ title: 'Untitled resume', template: 'modern', accent: '#2563eb', data: {}, ...req.body });
    const { rows } = await db.query(
      'INSERT INTO resumes (id, user_id, title, template, accent, data) VALUES ($6, $1, $2, $3, $4, $5) RETURNING *',
      [req.user.id, c.title, c.template, c.accent, c.data, require('crypto').randomUUID()]);
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

router.get('/:id', async (req, res, next) => {
  try { const r = await findOwn(req, res); if (r) res.json(r); } catch (err) { next(err); }
});

router.put('/:id', async (req, res, next) => {
  try {
    const r = await findOwn(req, res);
    if (!r) return;
    const c = { ...r, ...clean(req.body) };
    const { rows } = await db.query(
      'UPDATE resumes SET title = $1, template = $2, accent = $3, data = $4, updated_at = now() WHERE id = $5 RETURNING *',
      [c.title, c.template, c.accent, c.data, r.id]);
    res.json(rows[0]);
  } catch (err) { next(err); }
});

router.post('/:id/duplicate', async (req, res, next) => {
  try {
    const r = await findOwn(req, res);
    if (!r) return;
    const { rows } = await db.query(
      'INSERT INTO resumes (id, user_id, title, template, accent, data) VALUES ($6, $1, $2, $3, $4, $5) RETURNING *',
      [req.user.id, `${r.title} (copy)`.slice(0, 120), r.template, r.accent, r.data, require('crypto').randomUUID()]);
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Resume not found.' });
    const { rowCount } = await db.query('DELETE FROM resumes WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    res.status(rowCount ? 204 : 404).end();
  } catch (err) { next(err); }
});

// Download as a real file: ?format=pdf | docx | txt
const FORMATS = {
  pdf: { type: 'application/pdf', build: (r) => toPdf(r) },
  docx: { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', build: (r) => toDocx(r) },
  txt: { type: 'text/plain; charset=utf-8', build: async (r) => Buffer.from(resumeToText(r.data), 'utf8') },
};
router.get('/:id/download', async (req, res, next) => {
  try {
    const fmt = FORMATS[req.query.format] ? req.query.format : 'pdf';
    const r = await findOwn(req, res);
    if (!r) return;
    const buf = await FORMATS[fmt].build(r);
    const base = `${r.data?.personal?.fullName || r.title} - Resume`.replace(/[\\/:*?"<>|\r\n]+/g, '').trim() || 'Resume';
    // filename* carries non-ASCII names safely; plain filename is the ASCII fallback
    res.set({
      'Content-Type': FORMATS[fmt].type,
      'Content-Disposition': `attachment; filename="${base.replace(/[^\x20-\x7E]/g, '_')}.${fmt}"; filename*=UTF-8''${encodeURIComponent(base)}.${fmt}`,
      'Content-Length': buf.length,
    });
    res.send(buf);
  } catch (err) { next(err); }
});

// Score the built resume (as saved) and store the report in the user's history.
router.post('/:id/analyze', async (req, res, next) => {
  try {
    const r = await findOwn(req, res);
    if (!r) return;
    const result = analyzeResume({
      text: resumeToText(r.data), fileType: 'pdf', pages: null,
      jobDescription: String(req.body.jobDescription || '').slice(0, 20000),
      jobTitle: String(req.body.jobTitle || '').trim().slice(0, 120),
    });
    result.fileName = r.title;
    const row = await db.saveAnalysis({ fileName: r.title, jobTitle: result.summary.jobTitle, score: result.summary.score, result, userId: req.user.id });
    await db.query('UPDATE resumes SET last_score = $1 WHERE id = $2', [result.summary.score, r.id]);
    res.json({ id: row.id, createdAt: row.created_at, saved: true, result });
  } catch (err) { next(err); }
});

module.exports = { router, resumeToText };
