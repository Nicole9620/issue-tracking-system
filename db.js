// Database layer (PostgreSQL).
//  - Production: set DATABASE_URL to your Supabase connection string -> uses the `pg` driver.
//  - Local / tests: no DATABASE_URL -> PGlite (a real Postgres engine running inside Node).
//    DB_PATH picks where PGlite keeps its files (default ./data/pglite, or :memory: for tests).
// Everything is async: use `query()` / `one()` from the route files.
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

// "2026-12-02 10:11:52" as text (UTC), so the API returns the same timestamp format as before
const NOW = "to_char(now() AT TIME ZONE 'utc','YYYY-MM-DD HH24:MI:SS')";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE TABLE IF NOT EXISTS issues (
  id SERIAL PRIMARY KEY,
  issue_type TEXT NOT NULL DEFAULT 'Bug',
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open','In Progress','Closed')),
  priority TEXT NOT NULL DEFAULT 'Medium',
  customer_issue TEXT NOT NULL DEFAULT 'None',
  environment TEXT NOT NULL DEFAULT '',
  affects_versions TEXT NOT NULL DEFAULT '[]',   -- JSON array of strings
  components TEXT NOT NULL DEFAULT '[]',         -- JSON array of strings
  labels TEXT NOT NULL DEFAULT '[]',             -- JSON array of strings
  gdpr INTEGER NOT NULL DEFAULT 0,
  gdpr_notes TEXT NOT NULL DEFAULT '',
  release_notes TEXT NOT NULL DEFAULT '',
  servicenow_ref TEXT NOT NULL DEFAULT '',
  created_by INTEGER NOT NULL REFERENCES users(id),
  reporter_id INTEGER NOT NULL REFERENCES users(id),
  assignee_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  secondary_assignee_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (${NOW}),
  updated_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE TABLE IF NOT EXISTS comments (
  id SERIAL PRIMARY KEY,
  issue_id INTEGER NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE TABLE IF NOT EXISTS attachments (
  id SERIAL PRIMARY KEY,
  issue_id INTEGER NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  filename TEXT NOT NULL,
  mime TEXT NOT NULL DEFAULT 'application/octet-stream',
  size INTEGER NOT NULL,
  data BYTEA NOT NULL,
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
-- Supabase exposes the public schema through its REST API. Row Level Security with no policies blocks that
-- API completely; this server connects as the database owner, which bypasses RLS, so the app is unaffected.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_issues_status ON issues(status);
CREATE INDEX IF NOT EXISTS idx_issues_assignee ON issues(assignee_id);
CREATE INDEX IF NOT EXISTS idx_comments_issue ON comments(issue_id);
CREATE INDEX IF NOT EXISTS idx_attachments_issue ON attachments(issue_id);
`;

let driver; // { query(text, params) -> rows, exec(text), close() }

async function connect() {
  if (process.env.DATABASE_URL) {
    const { Pool } = require('pg');
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      // Supabase requires TLS. Set PGSSL=disable only for a local Postgres without TLS.
      ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: false },
      max: process.env.VERCEL ? 1 : 5, // serverless: one connection per function instance
    });
    return {
      name: 'postgres (DATABASE_URL)',
      query: async (text, params) => (await pool.query(text, params)).rows,
      exec: (text) => pool.query(text),
      close: () => pool.end(),
    };
  }
  const { PGlite } = await import('@electric-sql/pglite');
  const dir = process.env.DB_PATH || './data/pglite';
  if (dir !== ':memory:') fs.mkdirSync(path.dirname(dir), { recursive: true });
  const pg = new PGlite(dir === ':memory:' ? undefined : dir);
  await pg.waitReady;
  return {
    name: dir === ':memory:' ? 'PGlite (memory)' : `PGlite (${dir})`,
    query: async (text, params) => (await pg.query(text, params)).rows,
    exec: (text) => pg.exec(text),
    close: () => pg.close(),
  };
}

// Connects, creates the tables and seeds the admin account. Await this before serving requests.
const ready = (async () => {
  driver = await connect();
  await driver.exec(SCHEMA);

  // Seed admin account from environment
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@example.com').toLowerCase();
  const exists = await driver.query('SELECT 1 FROM users WHERE email=$1', [adminEmail]);
  if (exists.length === 0) {
    await driver.query("INSERT INTO users (name,email,password_hash,role) VALUES ($1,$2,$3,'admin')",
      ['Administrator', adminEmail, bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'ChangeMe123!', 10)]);
  }
  return driver.name;
})();

ready.catch((e) => console.error('Database setup failed:', e.message)); // do not crash a serverless cold start; queries will return 500

// All rows of a query
const query = async (text, params = []) => { await ready; return driver.query(text, params); };
// First row of a query (or undefined)
const one = async (text, params = []) => (await query(text, params))[0];
const close = async () => { await ready; return driver.close(); };

module.exports = { query, one, ready, close, NOW };
