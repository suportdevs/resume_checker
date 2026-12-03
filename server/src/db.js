const { Pool } = require('pg');
const { randomUUID } = require('crypto');

let pool = null;
let ready = false;

// Creates the target database if it doesn't exist (error 3D000), then the tables.
// If Postgres is unreachable the app still analyzes resumes; accounts/history are disabled.
async function initDb() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.warn('[db] DATABASE_URL not set — accounts and history disabled.');
    return false;
  }
  // Log target without the password so misconfigured env vars are visible in host logs.
  try {
    const u = new URL(url);
    console.log(`[db] Connecting as "${decodeURIComponent(u.username)}" to ${u.hostname}:${u.port || 5432}${u.pathname} (password length ${decodeURIComponent(u.password).length})`);
  } catch { console.warn('[db] DATABASE_URL is not a valid URL.'); }
  try {
    pool = new Pool({ connectionString: url });
    await pool.query('SELECT 1');
  } catch (err) {
    if (err.code === '3D000') {
      await createDatabase(url);
      pool = new Pool({ connectionString: url });
    } else {
      console.warn(`[db] Cannot connect to Postgres (${err.message}) — accounts and history disabled.`);
      pool = null;
      return false;
    }
  }
  // Idempotent schema: safe to run on every start, also upgrades older installs.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS analyses (
      id UUID PRIMARY KEY,
      file_name TEXT NOT NULL,
      job_title TEXT,
      score INTEGER NOT NULL,
      result JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    ALTER TABLE analyses ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS analyses_created_at_idx ON analyses (created_at DESC);
    CREATE INDEX IF NOT EXISTS analyses_user_idx ON analyses (user_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS resumes (
      id UUID PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      template TEXT NOT NULL DEFAULT 'modern',
      accent TEXT NOT NULL DEFAULT '#2563eb',
      data JSONB NOT NULL,
      last_score INTEGER,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS resumes_user_idx ON resumes (user_id, updated_at DESC);
  `);
  ready = true;
  const { rows: [v] } = await pool.query('SHOW server_version');
  console.log(`[db] Connected (PostgreSQL ${v.server_version}) and schema ready.`);
  return true;
}

async function createDatabase(url) {
  const u = new URL(url);
  const dbName = u.pathname.slice(1);
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) throw new Error(`Unsafe database name: ${dbName}`);
  u.pathname = '/postgres';
  const admin = new Pool({ connectionString: u.toString() });
  try {
    await admin.query(`CREATE DATABASE ${dbName}`);
    console.log(`[db] Created database "${dbName}".`);
  } finally {
    await admin.end();
  }
}

const isReady = () => ready;
// Thin wrapper so route files can run their own parameterized SQL.
const query = (text, params) => pool.query(text, params);

async function saveAnalysis({ fileName, jobTitle, score, result, userId = null }) {
  const { rows } = await pool.query(
    'INSERT INTO analyses (id, file_name, job_title, score, result, user_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, created_at',
    [randomUUID(), fileName, jobTitle || null, score, result, userId]
  );
  return rows[0];
}

const LIST_COLUMNS = `a.id, a.file_name, a.job_title, a.score, a.created_at,
  a.result->'summary'->>'grade' AS grade,
  (a.result->'keywords'->>'matchRate')::int AS match_rate`;

async function listAnalyses(userId) {
  const { rows } = await pool.query(
    `SELECT ${LIST_COLUMNS} FROM analyses a WHERE a.user_id = $1 ORDER BY a.created_at DESC LIMIT 200`, [userId]
  );
  return rows;
}

async function getAnalysis(id) {
  const { rows } = await pool.query('SELECT * FROM analyses WHERE id = $1', [id]);
  return rows[0] || null;
}

// Admins may delete any analysis; users only their own.
async function deleteAnalysis(id, user) {
  const { rowCount } = user.role === 'admin'
    ? await pool.query('DELETE FROM analyses WHERE id = $1', [id])
    : await pool.query('DELETE FROM analyses WHERE id = $1 AND user_id = $2', [id, user.id]);
  return rowCount > 0;
}

module.exports = { initDb, isReady, query, saveAnalysis, listAnalyses, getAnalysis, deleteAnalysis, LIST_COLUMNS };
