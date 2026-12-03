const express = require('express');
const db = require('./db');
const { requireAdmin, publicUser } = require('./auth');

const router = express.Router();
router.use(requireAdmin);

const UUID_RE = /^[0-9a-f-]{36}$/i;
const badId = (req, res) => { if (UUID_RE.test(req.params.id)) return false; res.status(404).json({ error: 'Not found.' }); return true; };

router.get('/stats', async (req, res, next) => {
  try {
    const { rows: [totals] } = await db.query(`
      SELECT (SELECT count(*) FROM users)::int AS users,
             (SELECT count(*) FROM users WHERE created_at > now() - interval '7 days')::int AS new_users_7d,
             (SELECT count(*) FROM resumes)::int AS resumes,
             (SELECT count(*) FROM analyses)::int AS scans,
             (SELECT count(*) FROM analyses WHERE created_at > now() - interval '7 days')::int AS scans_7d,
             (SELECT coalesce(round(avg(score)), 0) FROM analyses)::int AS avg_score`);
    // scans per day for the last 14 days, zero-filled so the chart has no gaps
    const { rows: daily } = await db.query(`
      SELECT to_char(d, 'YYYY-MM-DD') AS day, count(a.id)::int AS scans
        FROM generate_series(current_date - 13, current_date, interval '1 day') d
        LEFT JOIN analyses a ON a.created_at::date = d::date
       GROUP BY d ORDER BY d`);
    const { rows: grades } = await db.query(`
      SELECT result->'summary'->>'grade' AS grade, count(*)::int AS count FROM analyses GROUP BY 1`);
    res.json({ totals, daily, grades });
  } catch (err) { next(err); }
});

router.get('/users', async (req, res, next) => {
  try {
    const { rows } = await db.query(`
      SELECT u.*, (SELECT count(*) FROM resumes r WHERE r.user_id = u.id)::int AS resume_count,
                  (SELECT count(*) FROM analyses a WHERE a.user_id = u.id)::int AS scan_count
        FROM users u ORDER BY u.created_at DESC`);
    res.json(rows.map((u) => ({ ...publicUser(u), resumeCount: u.resume_count, scanCount: u.scan_count })));
  } catch (err) { next(err); }
});

router.patch('/users/:id', async (req, res, next) => {
  try {
    if (badId(req, res)) return;
    const role = req.body.role;
    if (!['user', 'admin'].includes(role)) return res.status(400).json({ error: 'Role must be "user" or "admin".' });
    // prevent the last admin locking everyone out of the panel
    if (req.params.id === req.user.id && role !== 'admin') return res.status(400).json({ error: 'You cannot remove your own admin role.' });
    const { rows } = await db.query('UPDATE users SET role = $1 WHERE id = $2 RETURNING *', [role, req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'User not found.' });
    res.json(publicUser(rows[0]));
  } catch (err) { next(err); }
});

router.delete('/users/:id', async (req, res, next) => {
  try {
    if (badId(req, res)) return;
    if (req.params.id === req.user.id) return res.status(400).json({ error: 'You cannot delete your own account here.' });
    const { rowCount } = await db.query('DELETE FROM users WHERE id = $1', [req.params.id]); // cascades to resumes & scans
    res.status(rowCount ? 204 : 404).end();
  } catch (err) { next(err); }
});

router.get('/analyses', async (req, res, next) => {
  try {
    const { rows } = await db.query(`
      SELECT ${db.LIST_COLUMNS}, u.email AS user_email
        FROM analyses a LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.created_at DESC LIMIT 500`);
    res.json(rows);
  } catch (err) { next(err); }
});

router.get('/resumes', async (req, res, next) => {
  try {
    const { rows } = await db.query(`
      SELECT r.id, r.title, r.template, r.last_score, r.updated_at, u.email AS user_email, u.name AS user_name
        FROM resumes r JOIN users u ON u.id = r.user_id ORDER BY r.updated_at DESC LIMIT 500`);
    res.json(rows);
  } catch (err) { next(err); }
});

router.delete('/resumes/:id', async (req, res, next) => {
  try {
    if (badId(req, res)) return;
    const { rowCount } = await db.query('DELETE FROM resumes WHERE id = $1', [req.params.id]);
    res.status(rowCount ? 204 : 404).end();
  } catch (err) { next(err); }
});

module.exports = { router };
