const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('./db');

// Without a configured secret we generate one per process: logins then work, but every
// restart signs everyone out. Fine for dev, so warn loudly instead of crashing.
const SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.JWT_SECRET) console.warn('[auth] JWT_SECRET not set — using a random secret; users are logged out on restart.');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, createdAt: u.created_at });
const sign = (u) => jwt.sign({ sub: u.id }, SECRET, { expiresIn: '7d' });

// Loads the user on every request (not just trusting the token) so role changes
// and deletions by an admin take effect immediately.
async function loadUser(req) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ') || !db.isReady()) return null;
  try {
    const { sub } = jwt.verify(h.slice(7), SECRET);
    const { rows } = await db.query('SELECT * FROM users WHERE id = $1', [sub]);
    return rows[0] || null;
  } catch {
    return null;
  }
}

const optionalAuth = async (req, res, next) => { req.user = await loadUser(req); next(); };
const requireAuth = async (req, res, next) => {
  if (!db.isReady()) return res.status(503).json({ error: 'Accounts are unavailable: database not connected.' });
  req.user = await loadUser(req);
  if (!req.user) return res.status(401).json({ error: 'Please log in to continue.' });
  next();
};
const requireAdmin = [requireAuth, (req, res, next) => (req.user.role === 'admin' ? next() : res.status(403).json({ error: 'Admins only.' }))];

const router = express.Router();

router.post('/register', async (req, res, next) => {
  try {
    if (!db.isReady()) return res.status(503).json({ error: 'Accounts are unavailable: database not connected.' });
    const name = String(req.body.name || '').trim().slice(0, 80);
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!name) return res.status(400).json({ error: 'Name is required.' });
    if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Please enter a valid email.' });
    if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });

    const hash = await bcrypt.hash(password, 10);
    // First account becomes admin (no default admin password to leak); ADMIN_EMAIL also gets admin.
    const { rows } = await db.query(
      `INSERT INTO users (id, name, email, password_hash, role)
       VALUES ($5, $1, $2, $3, CASE WHEN NOT EXISTS (SELECT 1 FROM users) OR $2 = $4 THEN 'admin' ELSE 'user' END)
       RETURNING *`,
      [name, email, hash, (process.env.ADMIN_EMAIL || '').toLowerCase(), require('crypto').randomUUID()]
    );
    res.status(201).json({ token: sign(rows[0]), user: publicUser(rows[0]) });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'An account with this email already exists.' });
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    if (!db.isReady()) return res.status(503).json({ error: 'Accounts are unavailable: database not connected.' });
    const email = String(req.body.email || '').trim().toLowerCase();
    const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = rows[0];
    // same message for unknown email and wrong password: don't reveal which accounts exist
    if (!user || !(await bcrypt.compare(String(req.body.password || ''), user.password_hash))) {
      return res.status(401).json({ error: 'Incorrect email or password.' });
    }
    res.json({ token: sign(user), user: publicUser(user) });
  } catch (err) { next(err); }
});

router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

router.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const name = String(req.body.name ?? req.user.name).trim().slice(0, 80);
    if (!name) return res.status(400).json({ error: 'Name is required.' });
    let hash = req.user.password_hash;
    if (req.body.newPassword) {
      if (!(await bcrypt.compare(String(req.body.currentPassword || ''), req.user.password_hash))) {
        return res.status(400).json({ error: 'Current password is incorrect.' });
      }
      if (String(req.body.newPassword).length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters.' });
      hash = await bcrypt.hash(String(req.body.newPassword), 10);
    }
    const { rows } = await db.query('UPDATE users SET name = $1, password_hash = $2 WHERE id = $3 RETURNING *', [name, hash, req.user.id]);
    res.json({ user: publicUser(rows[0]) });
  } catch (err) { next(err); }
});

module.exports = { router, optionalAuth, requireAuth, requireAdmin, publicUser };
