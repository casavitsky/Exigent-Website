// Client portal storage (Cloudflare D1, binding PORTAL_DB).
// Tables are created on first use, so no migration step is needed.

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS clients (id TEXT PRIMARY KEY, name TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, updated_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS contacts (email TEXT PRIMARY KEY, client_id TEXT NOT NULL, name TEXT, active INTEGER NOT NULL DEFAULT 1)`,
  `CREATE INDEX IF NOT EXISTS contacts_client ON contacts(client_id)`,
  `CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, client_id TEXT NOT NULL, title TEXT, location TEXT, workplace TEXT, status TEXT, description TEXT, salary_min INTEGER, salary_max INTEGER, opened_on TEXT, updated_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS jobs_client ON jobs(client_id)`,
  `CREATE TABLE IF NOT EXISTS candidates (submittal_id TEXT PRIMARY KEY, job_id TEXT NOT NULL, client_id TEXT NOT NULL, name TEXT, title TEXT, employer TEXT, location TEXT, summary TEXT, highlights TEXT, desired_comp INTEGER, stage TEXT, submitted_on TEXT, resume_key TEXT, resume_name TEXT, resume_type TEXT, client_decision TEXT, client_decision_at TEXT, updated_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS cand_client ON candidates(client_id)`,
  `CREATE INDEX IF NOT EXISTS cand_job ON candidates(job_id)`,
  `CREATE TABLE IF NOT EXISTS resumes (submittal_id TEXT PRIMARY KEY, data BLOB NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY AUTOINCREMENT, client_id TEXT NOT NULL, kind TEXT NOT NULL, submittal_id TEXT, job_id TEXT, body TEXT, by_email TEXT, created_at TEXT NOT NULL, synced INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS activity_unsynced ON activity(synced, id)`,
  `CREATE TABLE IF NOT EXISTS login_tokens (token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, expires_at INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS sessions (id_hash TEXT PRIMARY KEY, email TEXT NOT NULL, expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS web_resumes (id TEXT PRIMARY KEY, name TEXT, type TEXT, data BLOB NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS login_attempts (key TEXT PRIMARY KEY, count INTEGER NOT NULL, window_start INTEGER NOT NULL)`,
];

let ready = null;
export function db(env) {
  if (!env.PORTAL_DB) throw new Error('PORTAL_DB binding is missing');
  if (!ready) ready = env.PORTAL_DB.batch(SCHEMA.map((s) => env.PORTAL_DB.prepare(s))).catch((e) => { ready = null; throw e; });
  return ready.then(() => env.PORTAL_DB);
}

export const now = () => new Date().toISOString();

export async function sha256(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomToken(bytes = 32) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function timingSafeEqual(a, b) {
  a = String(a || ''); b = String(b || '');
  if (!a || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
