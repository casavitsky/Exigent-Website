// Connector endpoint for the Recruiting Desk: POST /portal/mcp/<PORTAL_SYNC_SECRET>
// A minimal stateless MCP server (JSON-RPC over HTTP, JSON responses). Added in claude.ai as a
// custom connector named "ExigentHR Portal"; the desk calls these tools through it.

import { db, now, timingSafeEqual } from './db.js';
import { sendMail } from './mail.js';
import { esc } from './views.js';

const MAX_RESUME_BYTES = 1_900_000; // D1 rows top out at 2 MB
const s = (v, max = 500) => (v == null ? null : String(v).slice(0, max));
const n = (v) => (v == null || v === '' || isNaN(Number(v)) ? null : Math.round(Number(v)));

const TOOLS = [
  {
    name: 'sync_client',
    description: 'Publish one client to the portal: its portal contacts, job orders and submitted candidates. Replaces what the portal holds for that client (jobs and candidates left out are removed; client-requested roles stay until the desk sends a job with the same id). Returns submittal ids whose resume file the portal still needs.',
    inputSchema: {
      type: 'object', required: ['client'],
      properties: {
        client: { type: 'object', required: ['id', 'name'], properties: { id: { type: 'string' }, name: { type: 'string' } } },
        contacts: { type: 'array', items: { type: 'object', required: ['email'], properties: { email: { type: 'string' }, name: { type: 'string' } } } },
        jobs: { type: 'array', items: { type: 'object', required: ['id', 'title'], properties: { id: { type: 'string' }, title: { type: 'string' }, location: { type: 'string' }, workplace: { type: 'string' }, status: { type: 'string' }, description: { type: 'string' }, salaryMin: { type: 'number' }, salaryMax: { type: 'number' }, openedOn: { type: 'string' } } } },
        candidates: { type: 'array', items: { type: 'object', required: ['submittalId', 'jobId', 'name', 'stage'], properties: { submittalId: { type: 'string' }, jobId: { type: 'string' }, name: { type: 'string' }, title: { type: 'string' }, employer: { type: 'string' }, location: { type: 'string' }, summary: { type: 'string' }, highlights: { type: 'string' }, desiredComp: { type: 'number' }, stage: { type: 'string' }, submittedOn: { type: 'string' }, resumeKey: { type: 'string', description: 'Id of the resume file; changes when the file changes' }, resumeName: { type: 'string' }, resumeType: { type: 'string' } } } },
      },
    },
  },
  {
    name: 'upload_resume',
    description: 'Store the resume file for one submitted candidate (base64, up to about 1.9 MB).',
    inputSchema: { type: 'object', required: ['submittalId', 'dataBase64'], properties: { submittalId: { type: 'string' }, dataBase64: { type: 'string' } } },
  },
  {
    name: 'get_client_activity',
    description: 'List client actions not yet pulled into the desk: interview requests, passes, comments and new role requests, oldest first.',
    inputSchema: { type: 'object', properties: { limit: { type: 'number' } } },
  },
  {
    name: 'mark_activity_synced',
    description: 'Mark client actions as pulled into the desk so they are not returned again.',
    inputSchema: { type: 'object', required: ['ids'], properties: { ids: { type: 'array', items: { type: 'number' } } } },
  },
  {
    name: 'set_client_access',
    description: 'Turn a client\'s portal access on or off. Off signs out every contact and hides the client.',
    inputSchema: { type: 'object', required: ['clientId', 'active'], properties: { clientId: { type: 'string' }, active: { type: 'boolean' } } },
  },
  {
    name: 'upload_document',
    description: 'Add a document to a client\'s Document Center: a fee agreement, invoice, guarantee terms or other file (base64, up to 1.9 MB).',
    inputSchema: { type: 'object', required: ['clientId', 'category', 'name', 'dataBase64'], properties: { clientId: { type: 'string' }, category: { type: 'string', enum: ['Fee agreement', 'Invoice', 'Guarantee terms', 'Other'] }, label: { type: 'string' }, name: { type: 'string' }, type: { type: 'string' }, dataBase64: { type: 'string' } } },
  },
  {
    name: 'list_documents',
    description: 'List the documents in a client\'s Document Center.',
    inputSchema: { type: 'object', required: ['clientId'], properties: { clientId: { type: 'string' } } },
  },
  {
    name: 'delete_document',
    description: 'Remove a document from a client\'s Document Center.',
    inputSchema: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
  },
  {
    name: 'send_candidate_alerts',
    description: 'Email a client\'s portal contacts about newly submitted candidates (call after sync_client and resume uploads, with the ids sync_client returned in newCandidates). Each candidate is only ever announced once.',
    inputSchema: { type: 'object', required: ['clientId', 'submittalIds'], properties: { clientId: { type: 'string' }, submittalIds: { type: 'array', items: { type: 'string' } } } },
  },
  {
    name: 'get_web_resume',
    description: 'Fetch the resume file from a website application by its Resume ID (from the "Resume submission from exigenthr.com" email). Returns name, type and base64 data.',
    inputSchema: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
  },
  {
    name: 'list_portal_clients',
    description: 'List clients on the portal with their contacts and counts.',
    inputSchema: { type: 'object', properties: {} },
  },
];

async function syncClient(d, a) {
  const cl = a.client || {};
  const cid = s(cl.id, 120);
  if (!cid || !cl.name) throw new Error('client.id and client.name are required');
  const t = now();
  const stmts = [d.prepare('INSERT INTO clients(id,name,active,updated_at) VALUES(?,?,1,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, active=1, updated_at=excluded.updated_at').bind(cid, s(cl.name, 200), t)];
  const booking = /^https:\/\/[^\s"<>]{4,500}$/.test(String(cl.bookingUrl || '')) ? String(cl.bookingUrl) : null;
  stmts.push(d.prepare('INSERT INTO client_settings(client_id,booking_url) VALUES(?,?) ON CONFLICT(client_id) DO UPDATE SET booking_url=excluded.booking_url').bind(cid, booking));
  const before = new Set(((await d.prepare('SELECT submittal_id FROM candidates WHERE client_id=?').bind(cid).all()).results || []).map((r) => r.submittal_id));

  // Contacts: the list is the whole set of people who may sign in for this client.
  const emails = [];
  for (const c of a.contacts || []) {
    const e = String(c.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) continue;
    emails.push(e);
    stmts.push(d.prepare('INSERT INTO contacts(email,client_id,name,active) VALUES(?,?,?,1) ON CONFLICT(email) DO UPDATE SET client_id=excluded.client_id, name=excluded.name, active=1').bind(e, cid, s(c.name, 160)));
  }
  stmts.push(d.prepare(`UPDATE contacts SET active=0 WHERE client_id=?${emails.length ? ` AND email NOT IN (${emails.map(() => '?').join(',')})` : ''}`).bind(cid, ...emails));

  const jobIds = [];
  for (const j of a.jobs || []) {
    const id = s(j.id, 120);
    if (!id) continue;
    jobIds.push(id);
    stmts.push(d.prepare(`INSERT INTO jobs(id,client_id,title,location,workplace,status,description,salary_min,salary_max,opened_on,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET client_id=excluded.client_id,title=excluded.title,location=excluded.location,workplace=excluded.workplace,status=excluded.status,description=excluded.description,salary_min=excluded.salary_min,salary_max=excluded.salary_max,opened_on=excluded.opened_on,updated_at=excluded.updated_at`)
      .bind(id, cid, s(j.title, 200), s(j.location, 200), s(j.workplace, 40), s(j.status, 40) || 'Open', s(j.description, 10000), n(j.salaryMin), n(j.salaryMax), s(j.openedOn, 30), t));
  }
  stmts.push(d.prepare(`DELETE FROM jobs WHERE client_id=? AND status<>'Requested'${jobIds.length ? ` AND id NOT IN (${jobIds.map(() => '?').join(',')})` : ''}`).bind(cid, ...jobIds));

  const subIds = [];
  for (const c of a.candidates || []) {
    const id = s(c.submittalId, 120);
    if (!id || !c.jobId) continue;
    subIds.push(id);
    stmts.push(d.prepare(`INSERT INTO candidates(submittal_id,job_id,client_id,name,title,employer,location,summary,highlights,desired_comp,stage,submitted_on,resume_name,resume_type,updated_at,rounds) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(submittal_id) DO UPDATE SET job_id=excluded.job_id,client_id=excluded.client_id,name=excluded.name,title=excluded.title,employer=excluded.employer,location=excluded.location,summary=excluded.summary,highlights=excluded.highlights,desired_comp=excluded.desired_comp,stage=excluded.stage,submitted_on=excluded.submitted_on,resume_name=excluded.resume_name,resume_type=excluded.resume_type,updated_at=excluded.updated_at,rounds=excluded.rounds,
      client_decision=CASE WHEN excluded.stage IN ('Submitted','Client review') THEN candidates.client_decision WHEN excluded.stage='Interviewing' AND candidates.stage='Interviewing' AND candidates.client_decision IN ('next_round','pass') AND COALESCE(excluded.rounds,0)<=COALESCE(candidates.rounds,0) THEN candidates.client_decision ELSE NULL END,
      pending_stage=CASE WHEN excluded.stage<>candidates.stage OR excluded.stage=candidates.pending_stage THEN NULL ELSE candidates.pending_stage END`)
      .bind(id, s(c.jobId, 120), cid, s(c.name, 160), s(c.title, 200), s(c.employer, 200), s(c.location, 160), s(c.summary, 6000), s(c.highlights, 6000), n(c.desiredComp), s(c.stage, 40), s(c.submittedOn, 30), s(c.resumeName, 160), s(c.resumeType, 120), t, n(c.rounds)));
  }
  const notIn = subIds.length ? ` AND submittal_id NOT IN (${subIds.map(() => '?').join(',')})` : '';
  stmts.push(d.prepare(`DELETE FROM resumes WHERE submittal_id IN (SELECT submittal_id FROM candidates WHERE client_id=?${notIn})`).bind(cid, ...subIds));
  stmts.push(d.prepare(`DELETE FROM candidates WHERE client_id=?${notIn}`).bind(cid, ...subIds));
  // Calendar: interviews always replaced; meetings only when the desk could read Outlook.
  if (Array.isArray(a.events)) {
    const kinds = a.meetingsKnown ? ['interview', 'meeting'] : ['interview'];
    stmts.push(d.prepare(`DELETE FROM events WHERE client_id=? AND kind IN (${kinds.map(() => '?').join(',')})`).bind(cid, ...kinds));
    for (const e of a.events.slice(0, 300)) {
      const kind = e.kind === 'meeting' ? 'meeting' : 'interview';
      if (!kinds.includes(kind) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(String(e.at || ''))) continue;
      stmts.push(d.prepare('INSERT OR REPLACE INTO events(id,client_id,kind,title,start_at,end_at,tz,with_text,location,submittal_id,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
        .bind(cid + ':' + s(e.id, 160), cid, kind, s(e.title, 200), String(e.at), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(String(e.end || '')) ? String(e.end) : null, s(e.tz, 60) || 'America/New_York', s(e.with, 300), s(e.location, 300), s(e.submittalId, 120), t));
    }
  }
  await d.batch(stmts);

  // Which resumes are missing or out of date?
  const needs = [];
  const want = new Map((a.candidates || []).filter((c) => c.submittalId && c.resumeKey).map((c) => [String(c.submittalId), String(c.resumeKey)]));
  for (const c of a.candidates || []) {
    const id = String(c.submittalId || '');
    if (!c.resumeKey) { await d.batch([d.prepare('DELETE FROM resumes WHERE submittal_id=?').bind(id), d.prepare('UPDATE candidates SET resume_key=NULL WHERE submittal_id=?').bind(id)]); continue; }
    const row = await d.prepare('SELECT c.resume_key, r.submittal_id AS has FROM candidates c LEFT JOIN resumes r ON r.submittal_id=c.submittal_id WHERE c.submittal_id=?').bind(id).first();
    if (!row || !row.has || row.resume_key !== want.get(id)) {
      needs.push(id);
      await d.prepare('UPDATE candidates SET resume_key=? WHERE submittal_id=?').bind('pending:' + want.get(id), id).run();
    }
  }
  const newCandidates = (a.candidates || []).filter((c) => c.submittalId && !before.has(String(c.submittalId)) && ['Submitted', 'Client review'].includes(c.stage)).map((c) => String(c.submittalId));
  return { ok: true, client: cid, contacts: emails.length, jobs: jobIds.length, candidates: subIds.length, needsResume: needs, newCandidates };
}

async function uploadResume(d, a) {
  const id = s(a.submittalId, 120);
  const row = await d.prepare('SELECT resume_key FROM candidates WHERE submittal_id=?').bind(id).first();
  if (!row) throw new Error('Unknown submittal; run sync_client first');
  let bytes;
  try { const bin = atob(String(a.dataBase64 || '')); bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); } catch { throw new Error('dataBase64 is not valid base64'); }
  if (!bytes.length) throw new Error('Empty file');
  if (bytes.length > MAX_RESUME_BYTES) throw new Error(`File is ${Math.round(bytes.length / 1024)} KB; the portal limit is ${Math.round(MAX_RESUME_BYTES / 1024)} KB`);
  const key = String(row.resume_key || '').replace(/^pending:/, '') || 'uploaded';
  await d.batch([
    d.prepare('INSERT INTO resumes(submittal_id,data) VALUES(?,?) ON CONFLICT(submittal_id) DO UPDATE SET data=excluded.data').bind(id, bytes),
    d.prepare('UPDATE candidates SET resume_key=? WHERE submittal_id=?').bind(key, id),
  ]);
  return { ok: true, submittalId: id, bytes: bytes.length };
}

async function getActivity(d, a) {
  const limit = Math.min(Math.max(n(a.limit) || 100, 1), 500);
  const rows = (await d.prepare('SELECT a.id, a.client_id, cl.name AS client_name, a.kind, a.submittal_id, a.job_id, a.body, a.by_email, a.created_at, c.name AS candidate_name FROM activity a LEFT JOIN clients cl ON cl.id=a.client_id LEFT JOIN candidates c ON c.submittal_id=a.submittal_id WHERE a.synced=0 ORDER BY a.id LIMIT ?').bind(limit).all()).results || [];
  return { activity: rows.map((r) => ({ id: r.id, clientId: r.client_id, clientName: r.client_name, kind: r.kind, submittalId: r.submittal_id, jobId: r.job_id, candidateName: r.candidate_name, by: r.by_email, at: r.created_at, ...JSON.parse(r.body || '{}') })) };
}

const DOC_CATS = ['Fee agreement', 'Invoice', 'Guarantee terms', 'Other'];
async function uploadDocument(d, a) {
  const cid = s(a.clientId, 120);
  if (!cid || !(await d.prepare('SELECT 1 FROM clients WHERE id=?').bind(cid).first())) throw new Error('Unknown client. Sync the client first.');
  const cat = DOC_CATS.includes(a.category) ? a.category : 'Other';
  let bytes;
  try { const bin = atob(String(a.dataBase64 || '')); bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); } catch { throw new Error('dataBase64 is not valid base64'); }
  if (!bytes.length) throw new Error('The file is empty');
  if (bytes.length > 1900000) throw new Error('Files over 1.9 MB can\'t go in the Document Center');
  const id = 'doc-' + crypto.randomUUID();
  const name = (s(a.name, 160) || 'document.pdf').replace(/[\r\n"]/g, '_');
  await d.prepare('INSERT INTO documents(id,client_id,category,label,name,type,size,data,created_at) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, cid, cat, s(a.label, 160), name, s(a.type, 120) || 'application/octet-stream', bytes.length, bytes, now()).run();
  return { ok: true, id, category: cat, name, bytes: bytes.length };
}
async function listDocuments(d, a) {
  const rows = (await d.prepare('SELECT id, category, label, name, type, size, created_at FROM documents WHERE client_id=? ORDER BY created_at DESC').bind(s(a.clientId, 120)).all()).results || [];
  return { documents: rows.map((r) => ({ id: r.id, category: r.category, label: r.label, name: r.name, type: r.type, bytes: r.size, addedAt: r.created_at })) };
}
async function deleteDocument(d, a) {
  const r = await d.prepare('DELETE FROM documents WHERE id=?').bind(s(a.id, 80)).run();
  return { ok: true, deleted: (r.meta && r.meta.changes) || 0 };
}

// Emails each active contact once about candidates they haven't been told about yet.
async function sendAlerts(d, a, env) {
  const cid = s(a.clientId, 120);
  const ids = [...new Set((a.submittalIds || []).map((x) => String(x)))].slice(0, 200);
  if (!cid || !ids.length) return { ok: true, emailed: 0, candidates: 0 };
  const ph = ids.map(() => '?').join(',');
  const cands = (await d.prepare(`SELECT c.submittal_id, c.title, c.location, c.job_id, j.title AS job_title FROM candidates c LEFT JOIN jobs j ON j.id=c.job_id
    WHERE c.client_id=? AND c.submittal_id IN (${ph}) AND c.stage IN ('Submitted','Client review') AND c.submittal_id NOT IN (SELECT submittal_id FROM alerts)`).bind(cid, ...ids).all()).results || [];
  if (!cands.length) return { ok: true, emailed: 0, candidates: 0 };
  const contacts = (await d.prepare('SELECT c.email, c.name FROM contacts c JOIN clients cl ON cl.id=c.client_id WHERE c.client_id=? AND c.active=1 AND cl.active=1').bind(cid).all()).results || [];
  if (!contacts.length) return { ok: true, emailed: 0, candidates: 0, note: 'No active portal contacts' };
  const base = env.PORTAL_BASE_URL || 'https://exigenthr.com';
  const byJob = new Map();
  for (const c of cands) { if (!byJob.has(c.job_id)) byJob.set(c.job_id, { title: c.job_title || 'Open role', list: [] }); byJob.get(c.job_id).list.push(c); }
  const n = cands.length;
  const jobs = [...byJob.entries()];
  const subject = jobs.length === 1 ? `${n} new candidate${n === 1 ? '' : 's'} for ${jobs[0][1].title}` : `${n} new candidates to review`;
  const line = (c) => [c.title || 'Candidate', c.location].filter(Boolean).join(', ');
  const text = (first) => `Hi${first ? ' ' + first : ''},\n\nYour recruiter just sent over ${n === 1 ? 'a new candidate' : n + ' new candidates'} in the ExigentHR Client Portal.\n\n${jobs.map(([id, j]) => `${j.title}\n${j.list.map((c) => '  • ' + line(c)).join('\n')}\n  ${base}/portal/jobs/${encodeURIComponent(id)}`).join('\n\n')}\n\nOpen a profile to see the full write-up and resume, then request an interview or pass.\n\nExigentHR Recruiting`;
  const html = (first) => `<div style="font-family:Arial,sans-serif;font-size:15px;color:#14201b;line-height:1.6"><p>Hi${first ? ' ' + esc(first) : ''},</p><p>Your recruiter just sent over ${n === 1 ? 'a new candidate' : n + ' new candidates'} in the ExigentHR Client Portal.</p>${jobs.map(([id, j]) => `<p style="margin:18px 0 6px"><strong>${esc(j.title)}</strong></p><ul style="margin:0 0 8px;padding-left:20px">${j.list.map((c) => `<li>${esc(line(c))}</li>`).join('')}</ul><p style="margin:0 0 6px"><a href="${esc(base)}/portal/jobs/${encodeURIComponent(id)}" style="display:inline-block;background:#0c9c4c;color:#fff;text-decoration:none;font-weight:bold;padding:10px 18px;border-radius:8px">Review candidates</a></p>`).join('')}<p style="font-size:13px;color:#5d6b64;margin-top:18px">Open a profile to see the full write-up and resume, then request an interview or pass.</p><p>ExigentHR Recruiting</p></div>`;
  let emailed = 0;
  for (const c of contacts) {
    const first = (c.name || '').trim().split(/\s+/)[0] || '';
    if (await sendMail(env, { to: c.email, subject, text: text(first), html: html(first), replyTo: env.NOTIFY_EMAIL })) emailed++;
  }
  if (emailed) {
    const t = now();
    await d.batch(cands.map((c) => d.prepare('INSERT OR IGNORE INTO alerts(submittal_id,sent_at) VALUES(?,?)').bind(c.submittal_id, t)));
  }
  return { ok: true, emailed, candidates: emailed ? cands.length : 0 };
}

async function markSynced(d, a) {
  const ids = (a.ids || []).map(Number).filter((x) => Number.isInteger(x)).slice(0, 1000);
  if (!ids.length) return { ok: true, marked: 0 };
  await d.prepare(`UPDATE activity SET synced=1 WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).run();
  return { ok: true, marked: ids.length };
}

async function setAccess(d, a) {
  const cid = s(a.clientId, 120);
  const on = a.active ? 1 : 0;
  const stmts = [d.prepare('UPDATE clients SET active=? WHERE id=?').bind(on, cid)];
  if (!on) stmts.push(d.prepare('DELETE FROM sessions WHERE email IN (SELECT email FROM contacts WHERE client_id=?)').bind(cid));
  await d.batch(stmts);
  return { ok: true, clientId: cid, active: !!on };
}

async function listClients(d) {
  const clients = (await d.prepare('SELECT id, name, active, updated_at FROM clients ORDER BY name').all()).results || [];
  const out = [];
  for (const c of clients) {
    const contacts = (await d.prepare('SELECT email, name FROM contacts WHERE client_id=? AND active=1').bind(c.id).all()).results || [];
    const jobs = await d.prepare('SELECT COUNT(*) AS n FROM jobs WHERE client_id=?').bind(c.id).first();
    const cands = await d.prepare('SELECT COUNT(*) AS n FROM candidates WHERE client_id=?').bind(c.id).first();
    out.push({ id: c.id, name: c.name, active: !!c.active, lastSync: c.updated_at, contacts, jobs: jobs.n, candidates: cands.n });
  }
  return { clients: out };
}

async function getWebResume(d, a) {
  const id = s(a.id, 80);
  const r = id ? await d.prepare('SELECT name, type, data FROM web_resumes WHERE id=?').bind(id).first() : null;
  if (!r) throw new Error('No stored resume with that ID (files are kept 90 days).');
  const u = new Uint8Array(r.data);
  let bin = '';
  for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return { id, name: r.name, type: r.type, bytes: u.length, dataBase64: btoa(bin) };
}

const HANDLERS = { upload_document: uploadDocument, list_documents: listDocuments, delete_document: deleteDocument, send_candidate_alerts: sendAlerts, get_web_resume: getWebResume, sync_client: syncClient, upload_resume: uploadResume, get_client_activity: getActivity, mark_activity_synced: markSynced, set_client_access: setAccess, list_portal_clients: (d) => listClients(d) };

const rpc = (id, result) => ({ jsonrpc: '2.0', id, result });
const rpcErr = (id, code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
const out = (obj, status = 200) => new Response(obj == null ? null : JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

async function dispatch(d, msg, env) {
  const { id, method, params = {} } = msg || {};
  if (method === 'initialize') {
    const v = ['2025-06-18', '2025-03-26', '2024-11-05'].includes(params.protocolVersion) ? params.protocolVersion : '2025-06-18';
    return rpc(id, { protocolVersion: v, capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'exigenthr-portal', version: '1.0.0' }, instructions: 'Publishes Recruiting Desk clients, jobs and submitted candidates to the ExigentHR client portal and returns client actions.' });
  }
  if (method && method.startsWith('notifications/')) return null;
  if (method === 'ping') return rpc(id, {});
  if (method === 'tools/list') return rpc(id, { tools: TOOLS });
  if (method === 'tools/call') {
    const h = HANDLERS[params.name];
    if (!h) return rpcErr(id, -32602, `Unknown tool ${params.name}`);
    try {
      const r = await h(d, params.arguments || {}, env);
      return rpc(id, { content: [{ type: 'text', text: JSON.stringify(r) }], structuredContent: r });
    } catch (e) {
      return rpc(id, { content: [{ type: 'text', text: String(e.message || e) }], isError: true });
    }
  }
  return id == null ? null : rpcErr(id, -32601, `Method not found: ${method}`);
}

export async function handleMcp(req, env, secret) {
  if (!env.PORTAL_SYNC_SECRET || env.PORTAL_SYNC_SECRET.length < 24 || !timingSafeEqual(secret, env.PORTAL_SYNC_SECRET)) return new Response('Not found', { status: 404 });
  if (req.method === 'GET' || req.method === 'DELETE') return new Response('Method not allowed', { status: 405, headers: { allow: 'POST' } });
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  let body;
  try { body = await req.json(); } catch { return out(rpcErr(null, -32700, 'Parse error'), 400); }
  const d = await db(env);
  if (Array.isArray(body)) {
    const res = (await Promise.all(body.map((m) => dispatch(d, m, env)))).filter(Boolean);
    return res.length ? out(res) : new Response(null, { status: 202 });
  }
  const r = await dispatch(d, body, env);
  return r ? out(r) : new Response(null, { status: 202 });
}
