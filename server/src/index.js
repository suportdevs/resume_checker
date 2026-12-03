// Resolve .env relative to this file: hosts like cPanel/LiteSpeed start node from a different cwd.
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { extractText } = require('./parse');
const { analyzeResume } = require('./analyze');
const db = require('./db');
const auth = require('./auth');
const resumes = require('./resumes');
const admin = require('./admin');

const app = express();
const PORT = process.env.PORT || 5000;
const UUID_RE = /^[0-9a-f-]{36}$/i;

// exposedHeaders: browsers hide Content-Disposition from cross-origin JS unless allowed,
// and the client needs it to save downloads under the right filename.
// CLIENT_ORIGIN may be a comma-separated list. Browsers compare the exact origin, so a value
// typed without "https://" or with a trailing "/" silently fails CORS — normalize it here.
const ORIGINS = (process.env.CLIENT_ORIGIN || 'http://localhost:3000')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean)
  .map((o) => (/^https?:\/\//.test(o) ? o : `https://${o}`));
console.log(`[cors] Allowed origins: ${ORIGINS.join(', ')}`);
app.use(cors({ origin: ORIGINS, exposedHeaders: ['Content-Disposition'] }));
app.use(express.json({ limit: '1mb' }));

// Keep files in memory: we only need the text, never persist the original upload.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

app.get('/api/health', (req, res) => res.json({ ok: true, db: db.isReady() }));

app.use('/api/auth', auth.router);
app.use('/api/resumes', resumes.router);
app.use('/api/admin', admin.router);

// Accepts either a file ("resume") or pasted text ("resumeText"), plus an optional job description.
// Works logged out too; when logged in, the report is attached to the user's history.
app.post('/api/analyze', auth.optionalAuth, upload.single('resume'), async (req, res, next) => {
  try {
    const jobDescription = (req.body.jobDescription || '').slice(0, 20000);
    const jobTitle = (req.body.jobTitle || '').trim().slice(0, 120);
    let parsed;
    let fileName;
    if (req.file) {
      parsed = await extractText(req.file);
      fileName = req.file.originalname;
    } else if (req.body.resumeText && req.body.resumeText.trim()) {
      parsed = { text: req.body.resumeText.slice(0, 50000), fileType: 'txt', pages: null };
      fileName = 'Pasted resume';
    } else {
      return res.status(400).json({ error: 'Please upload a resume file or paste your resume text.' });
    }

    const result = analyzeResume({ ...parsed, jobDescription, jobTitle });
    result.fileName = fileName;

    let id = null;
    let createdAt = new Date().toISOString();
    if (db.isReady()) {
      const row = await db.saveAnalysis({ fileName, jobTitle: result.summary.jobTitle, score: result.summary.score, result, userId: req.user?.id });
      id = row.id;
      createdAt = row.created_at;
    }
    res.json({ id, createdAt, saved: !!id, result });
  } catch (err) {
    next(err);
  }
});

// The current user's scan history.
app.get('/api/analyses', auth.requireAuth, async (req, res, next) => {
  try { res.json(await db.listAnalyses(req.user.id)); } catch (err) { next(err); }
});

// Reports are readable by their unguessable UUID (acts as a share link), like before.
app.get('/api/analyses/:id', async (req, res, next) => {
  try {
    if (!db.isReady()) return res.status(503).json({ error: 'Database not connected.' });
    if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Report not found.' });
    const row = await db.getAnalysis(req.params.id);
    if (!row) return res.status(404).json({ error: 'Report not found.' });
    res.json({ id: row.id, createdAt: row.created_at, saved: true, result: row.result });
  } catch (err) { next(err); }
});

app.delete('/api/analyses/:id', auth.requireAuth, async (req, res, next) => {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Report not found.' });
    const ok = await db.deleteAnalysis(req.params.id, req.user);
    res.status(ok ? 204 : 404).end();
  } catch (err) { next(err); }
});

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'File is too large (max 5 MB).' : err.message });
  }
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong on the server. Please try again.' : err.message });
});

db.initDb()
  // Full message + PG code (e.g. 42883 = missing function, 42501 = permission denied) for host logs.
  .catch((err) => console.error(`[db] init failed (${err.code || 'no code'}): ${err.message}`))
  .finally(() => app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`)));
