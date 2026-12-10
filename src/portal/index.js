// ExigentHR client portal at /portal.
//
// Clients sign in with an emailed link (no passwords), see their roles and the candidates
// submitted to them, request interviews or pass, comment, download resumes and request new roles.
// The Recruiting Desk pushes data in and pulls client activity out through the connector
// endpoint in mcp.js (/portal/mcp/<PORTAL_SYNC_SECRET>).
//
// Settings: D1 binding PORTAL_DB; secrets RESEND_API_KEY (shared with the careers form) and
// PORTAL_SYNC_SECRET; variables NOTIFY_EMAIL (shared) and optional PORTAL_FROM_EMAIL.

import { db, now, sha256, randomToken, hashPassword, checkPassword } from './db.js';
import { handleMcp } from './mcp.js';
import { sendMail } from './mail.js';
import * as V from './views.js';

const SESSION_DAYS = 30;
const TOKEN_MINUTES = 20;
const COOKIE = '__Host-exhr_portal';

const html = (body, status = 200, headers = {}) =>
  new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY', 'referrer-policy': 'same-origin', 'x-robots-tag': 'noindex', ...headers } });
const redirect = (to, headers = {}) => new Response(null, { status: 303, headers: { location: to, 'cache-control': 'no-store', ...headers } });
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);
const oneLine = (v, max) => clean(v, max).replace(/\s*\n+\s*/g, ' ');

function cookieValue(req, name) {
  const m = (req.headers.get('cookie') || '').split(/;\s*/).find((p) => p.startsWith(name + '='));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : '';
}

// Browsers send Origin on POST; refuse cross-site form posts.
function sameOrigin(req, url) {
  const o = req.headers.get('origin');
  return !o || o === url.origin;
}

// Tell the recruiter something happened. Never blocks the client's action.
function notify(env, ctx, subject, text, replyTo) {
  if (!env.NOTIFY_EMAIL) return;
  const p = sendMail(env, { to: env.NOTIFY_EMAIL, subject, text, replyTo }).catch((e) => console.error(e));
  if (ctx && ctx.waitUntil) ctx.waitUntil(p);
}

// Simple fixed-window limiter stored in D1.
async function limited(d, key, max, windowSec) {
  const t = Math.floor(Date.now() / 1000);
  const row = await d.prepare('SELECT count, window_start FROM login_attempts WHERE key=?').bind(key).first();
  if (!row || t - row.window_start > windowSec) {
    await d.prepare('INSERT INTO login_attempts(key,count,window_start) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=1, window_start=excluded.window_start').bind(key, t).run();
    return false;
  }
  if (row.count >= max) return true;
  await d.prepare('UPDATE login_attempts SET count=count+1 WHERE key=?').bind(key).run();
  return false;
}

async function currentUser(req, d) {
  const sid = cookieValue(req, COOKIE);
  if (!sid) return null;
  const s = await d.prepare('SELECT email, expires_at FROM sessions WHERE id_hash=?').bind(await sha256(sid)).first();
  if (!s || s.expires_at < Date.now()) return null;
  const contact = await d.prepare('SELECT c.email, c.name AS contact_name, c.client_id, cl.name AS client_name FROM contacts c JOIN clients cl ON cl.id=c.client_id WHERE c.email=? AND c.active=1 AND cl.active=1').bind(s.email).first();
  if (!contact) return null;
  return { email: contact.email, name: contact.contact_name, client: { id: contact.client_id, name: contact.client_name } };
}

async function startSession(d, email) {
  const sid = randomToken();
  await d.batch([
    d.prepare('INSERT INTO sessions(id_hash,email,expires_at) VALUES(?,?,?)').bind(await sha256(sid), email, Date.now() + SESSION_DAYS * 86400000),
    d.prepare('DELETE FROM login_tokens WHERE expires_at < ?').bind(Date.now() - 86400000),
    d.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(Date.now()),
  ]);
  return `${COOKIE}=${encodeURIComponent(sid)}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`;
}

const activeContact = (d, email) => d.prepare('SELECT c.email, c.name FROM contacts c JOIN clients cl ON cl.id=c.client_id WHERE c.email=? AND c.active=1 AND cl.active=1').bind(email).first();

async function handleLogin(req, env, d, url, ctx) {
  const form = await req.formData().catch(() => null);
  const email = oneLine(form && form.get('email'), 200).toLowerCase();
  const mode = form && form.get('mode') === 'link' ? 'link' : 'password';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return html(V.loginPage({ error: 'Please enter a valid email address.', email }), 400);
  const ip = req.headers.get('CF-Connecting-IP') || 'unknown';
  if (mode === 'password') {
    const password = String((form && form.get('password')) || '').slice(0, 200);
    if (!password) return html(V.loginPage({ error: 'Enter your password, or use "Email me a sign-in link".', email }), 400);
    if ((await limited(d, 'pwip:' + ip, 20, 900)) || (await limited(d, 'pwem:' + email, 6, 900))) {
      return html(V.loginPage({ error: 'Too many sign-in attempts. Wait 15 minutes, or use "Email me a sign-in link".', email }), 429);
    }
    const contact = await activeContact(d, email);
    const row = contact ? await d.prepare('SELECT hash, salt, iter FROM passwords WHERE email=?').bind(email).first() : null;
    const ok = await checkPassword(password, row);
    if (!ok) return html(V.loginPage({ error: "That email and password don't match. Try again, or use \"Email me a sign-in link\" (first time here or forgot your password).", email }), 401);
    return redirect('/portal', { 'set-cookie': await startSession(d, email) });
  }
  if ((await limited(d, 'ip:' + ip, 10, 900)) || (await limited(d, 'em:' + email, 4, 900))) {
    return html(V.loginPage({ error: 'Too many sign-in requests. Please wait 15 minutes and try again.' }), 429);
  }
  const contact = await activeContact(d, email);
  if (contact) {
    const token = randomToken();
    await d.prepare('INSERT INTO login_tokens(token_hash,email,expires_at) VALUES(?,?,?)').bind(await sha256(token), email, Date.now() + TOKEN_MINUTES * 60000).run();
    const link = `${url.origin}/portal/auth?t=${encodeURIComponent(token)}`;
    if (env.PORTAL_DEV_LOG_LINKS === 'yes' && url.hostname === 'localhost') console.log('DEV sign-in link:', link);
    const p = sendMail(env, {
      to: email,
      subject: 'Your ExigentHR Client Portal sign-in link',
      text: `Hi${contact.name ? ' ' + contact.name.split(' ')[0] : ''},\n\nUse this link to sign in to the ExigentHR Client Portal. It works once and expires in ${TOKEN_MINUTES} minutes.\n\n${link}\n\nIf you didn't ask for this, you can ignore this email.\n\nExigentHR Recruiting`,
      html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#14201b;line-height:1.6"><p>Hi${contact.name ? ' ' + V.esc(contact.name.split(' ')[0]) : ''},</p><p>Use the button below to sign in to the ExigentHR Client Portal. It works once and expires in ${TOKEN_MINUTES} minutes.</p><p><a href="${V.esc(link)}" style="display:inline-block;background:#0c9c4c;color:#fff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:8px">Sign in to the portal</a></p><p style="font-size:13px;color:#5d6b64">If you didn't ask for this, you can ignore this email.</p><p>ExigentHR Recruiting</p></div>`,
    });
    if (ctx && ctx.waitUntil) ctx.waitUntil(p); else await p;
  }
  // Same answer either way so the form doesn't reveal who has an account.
  return html(V.loginPage({ sent: true }));
}

// Email security scanners open links ahead of the person, so GET only shows a button and the POST signs in.
async function handleAuth(req, d, url) {
  if (req.method === 'GET') {
    const t = url.searchParams.get('t') || '';
    return t ? html(V.confirmPage(t)) : redirect('/portal');
  }
  const form = await req.formData().catch(() => null);
  const t = clean(form && form.get('t'), 200);
  const row = t ? await d.prepare('SELECT token_hash, email, expires_at, used FROM login_tokens WHERE token_hash=?').bind(await sha256(t)).first() : null;
  if (!row || row.used || row.expires_at < Date.now()) return html(V.loginPage({ error: 'That sign-in link has expired or was already used. Enter your email for a new one.' }), 400);
  await d.prepare('UPDATE login_tokens SET used=1 WHERE token_hash=?').bind(row.token_hash).run();
  const cookie = await startSession(d, row.email);
  // No password yet: offer to set one so next time they don't need the email.
  const hasPw = await d.prepare('SELECT 1 FROM passwords WHERE email=?').bind(row.email).first();
  return redirect(hasPw ? '/portal' : '/portal/account?welcome=1', { 'set-cookie': cookie });
}

async function handleLogout(req, d) {
  const sid = cookieValue(req, COOKIE);
  if (sid) await d.prepare('DELETE FROM sessions WHERE id_hash=?').bind(await sha256(sid)).run();
  return redirect('/portal', { 'set-cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` });
}

async function loadCandidate(d, user, id) {
  return d.prepare('SELECT * FROM candidates WHERE submittal_id=? AND client_id=?').bind(id, user.client.id).first();
}

async function candidateView(d, user, c, flash, error) {
  const job = await d.prepare('SELECT * FROM jobs WHERE id=? AND client_id=?').bind(c.job_id, user.client.id).first();
  const rows = (await d.prepare("SELECT kind, body, by_email, created_at FROM activity WHERE client_id=? AND submittal_id=? AND kind IN ('comment','interview','pass') ORDER BY id").bind(user.client.id, c.submittal_id).all()).results || [];
  const comments = rows.map((r) => { const b = JSON.parse(r.body || '{}'); return { by_email: r.by_email, created_at: r.created_at, text: b.text || b.note || '' }; }).filter((m) => m.text);
  const last = [...rows].reverse().find((r) => r.kind === c.client_decision);
  const decided = last ? JSON.parse(last.body || '{}') : null;
  const hasResume = !!(await d.prepare('SELECT 1 FROM resumes WHERE submittal_id=?').bind(c.submittal_id).first());
  const st = await d.prepare('SELECT booking_url FROM client_settings WHERE client_id=?').bind(user.client.id).first();
  return html(V.candidatePage({ client: user.client, email: user.email, job, c, comments, flash, error, hasResume, decided, bookingUrl: st && st.booking_url }), error ? 400 : 200);
}

export async function handlePortal(req, env, ctx) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '') || '/portal';

  if (path.startsWith('/portal/mcp/')) return handleMcp(req, env, path.slice('/portal/mcp/'.length));

  let d;
  try { d = await db(env); } catch (e) {
    console.error(e);
    return html(V.page({ title: 'Unavailable', body: '<div class="login"><div class="card"><h1>Portal unavailable</h1><p>The client portal is being set up. Please check back soon or call 727.634.7377.</p></div></div>' }), 503);
  }

  if (req.method === 'POST' && !sameOrigin(req, url)) return new Response('Forbidden', { status: 403 });

  if (path === '/portal/login' && req.method === 'POST') return handleLogin(req, env, d, url, ctx);
  if (path === '/portal/auth') return handleAuth(req, d, url);
  if (path === '/portal/logout' && req.method === 'POST') return handleLogout(req, d);

  const user = await currentUser(req, d);
  if (!user) return path === '/portal' ? html(V.loginPage()) : redirect('/portal');
  const cid = user.client.id;
  const hasPassword = !!(await d.prepare('SELECT 1 FROM passwords WHERE email=?').bind(user.email).first());

  if (path === '/portal/account') {
    const base = { client: user.client, email: user.email, hasPassword };
    if (req.method === 'GET') {
      const q = url.searchParams;
      return html(V.accountPage({ ...base, welcome: !!q.get('welcome'), flash: q.get('saved') ? 'Password saved. Next time, sign in with your email and password.' : '' }));
    }
    if (req.method === 'POST') {
      const form = await req.formData().catch(() => null);
      const pw = String((form && form.get('password')) || '');
      const pw2 = String((form && form.get('confirm')) || '');
      const welcome = form && form.get('welcome') === '1';
      let error = '';
      if (pw.length < 10) error = 'Use at least 10 characters.';
      else if (pw.length > 200) error = 'That password is too long.';
      else if (pw !== pw2) error = "The two passwords don't match.";
      if (error) return html(V.accountPage({ ...base, welcome, error }), 400);
      const h = await hashPassword(pw);
      const keep = await sha256(cookieValue(req, COOKIE));
      await d.batch([
        d.prepare('INSERT INTO passwords(email,hash,salt,iter,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET hash=excluded.hash, salt=excluded.salt, iter=excluded.iter, updated_at=excluded.updated_at').bind(user.email, h.hash, h.salt, h.iter, now()),
        // Changing the password signs out other devices.
        d.prepare('DELETE FROM sessions WHERE email=? AND id_hash<>?').bind(user.email, keep),
      ]);
      return redirect(welcome ? '/portal' : '/portal/account?saved=1');
    }
  }

  if (path === '/portal' && req.method === 'GET') {
    const jobs = (await d.prepare("SELECT * FROM jobs WHERE client_id=? ORDER BY CASE status WHEN 'Requested' THEN 0 WHEN 'Open' THEN 1 WHEN 'On hold' THEN 2 ELSE 3 END, opened_on DESC").bind(cid).all()).results || [];
    const cands = (await d.prepare('SELECT * FROM candidates WHERE client_id=? ORDER BY submitted_on DESC').bind(cid).all()).results || [];
    const flash = url.searchParams.get('sent') ? "Thanks. Your request is in, and your recruiter will be in touch shortly." : '';
    return html(V.dashboard({ client: user.client, email: user.email, jobs, cands, flash, hasPassword }));
  }

  let m = path.match(/^\/portal\/jobs\/([^/]+)\/compare$/);
  if (m && req.method === 'GET') {
    const job = await d.prepare('SELECT * FROM jobs WHERE id=? AND client_id=?').bind(decodeURIComponent(m[1]), cid).first();
    if (!job) return redirect('/portal');
    const cands = (await d.prepare('SELECT c.*, (SELECT 1 FROM resumes r WHERE r.submittal_id=c.submittal_id) AS has_resume FROM candidates c WHERE c.job_id=? AND c.client_id=?').bind(job.id, cid).all()).results || [];
    return html(V.comparePage({ client: user.client, email: user.email, job, cands, all: url.searchParams.get('all') === '1' }));
  }

  m = path.match(/^\/portal\/jobs\/([^/]+)$/);
  if (m && req.method === 'GET') {
    const job = await d.prepare('SELECT * FROM jobs WHERE id=? AND client_id=?').bind(decodeURIComponent(m[1]), cid).first();
    if (!job) return redirect('/portal');
    const cands = (await d.prepare('SELECT * FROM candidates WHERE job_id=? AND client_id=?').bind(job.id, cid).all()).results || [];
    return html(V.jobPage({ client: user.client, email: user.email, job, cands }));
  }

  m = path.match(/^\/portal\/candidates\/([^/]+)(\/(resume|decision|comment))?$/);
  if (m) {
    const c = await loadCandidate(d, user, decodeURIComponent(m[1]));
    if (!c) return redirect('/portal');
    const action = m[3];
    if (!action && req.method === 'GET') {
      const f = url.searchParams.get('done');
      return candidateView(d, user, c, f === 'interview' ? "Got it. Your recruiter will reach out to set up the interview." : f === 'pass' ? 'Thanks for the feedback. We marked this candidate as passed.' : f === 'comment' ? 'Comment sent to your recruiter.' : '');
    }
    if (action === 'resume' && req.method === 'GET') {
      const r = await d.prepare('SELECT data FROM resumes WHERE submittal_id=?').bind(c.submittal_id).first();
      if (!r) return redirect(`/portal/candidates/${encodeURIComponent(c.submittal_id)}`);
      const name = (c.resume_name || 'resume.pdf').replace(/[^A-Za-z0-9._ -]/g, '_');
      const bytes = r.data instanceof ArrayBuffer ? new Uint8Array(r.data) : new Uint8Array(r.data);
      return new Response(bytes, { headers: { 'content-type': c.resume_type || 'application/octet-stream', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } });
    }
    if (action === 'decision' && req.method === 'POST') {
      const form = await req.formData().catch(() => null);
      const decision = form && form.get('decision');
      if (!['interview', 'pass'].includes(decision) || c.client_decision || !['Submitted', 'Client review'].includes(c.stage)) return redirect(`/portal/candidates/${encodeURIComponent(c.submittal_id)}`);
      const note = clean(form.get('note'), 2000);
      const t = now();
      const body = { note };
      let extra = '';
      if (decision === 'interview') {
        const tz = /^[A-Za-z_]{1,30}(\/[A-Za-z_+\-0-9]{1,40}){0,2}$/.test(String(form.get('tz') || '')) ? String(form.get('tz')) : 'America/New_York';
        const slots = form.getAll('slot').map((v) => String(v)).filter((v) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)).slice(0, 3);
        if (slots.length) { body.slots = slots; body.tz = tz; body.times = slots.map((x) => V.fmtSlot(x, tz)); extra = '\nTimes that work: ' + body.times.join('; '); }
      } else {
        const reason = V.PASS_REASONS.includes(String(form.get('reason') || '')) ? String(form.get('reason')) : '';
        if (!reason) return candidateView(d, user, c, '', 'Pick a reason so your recruiter can adjust the search.');
        body.reason = reason; extra = '\nReason: ' + reason;
      }
      await d.batch([
        d.prepare('UPDATE candidates SET client_decision=?, client_decision_at=? WHERE submittal_id=?').bind(decision, t, c.submittal_id),
        d.prepare('INSERT INTO activity(client_id,kind,submittal_id,job_id,body,by_email,created_at) VALUES(?,?,?,?,?,?,?)').bind(cid, decision, c.submittal_id, c.job_id, JSON.stringify(body), user.email, t),
      ]);
      notify(env, ctx, `${user.client.name}: ${decision === 'interview' ? 'interview requested' : 'passed'} on ${c.name}`,
        `${user.email} (${user.client.name}) ${decision === 'interview' ? 'asked to interview' : 'passed on'} ${c.name}.${extra}\n${note ? '\nNote: ' + note + '\n' : ''}\nThe Recruiting Desk picks this up within a minute.`, user.email);
      return redirect(`/portal/candidates/${encodeURIComponent(c.submittal_id)}?done=${decision}`);
    }
    if (action === 'comment' && req.method === 'POST') {
      const form = await req.formData().catch(() => null);
      const text = clean(form && form.get('text'), 4000);
      if (text) {
        await d.prepare('INSERT INTO activity(client_id,kind,submittal_id,job_id,body,by_email,created_at) VALUES(?,?,?,?,?,?,?)').bind(cid, 'comment', c.submittal_id, c.job_id, JSON.stringify({ text }), user.email, now()).run();
        notify(env, ctx, `${user.client.name}: comment on ${c.name}`, `${user.email} (${user.client.name}) commented on ${c.name}:\n\n${text}`, user.email);
      }
      return redirect(`/portal/candidates/${encodeURIComponent(c.submittal_id)}?done=comment`);
    }
  }

  if (path === '/portal/request') {
    if (req.method === 'GET') return html(V.requestPage({ client: user.client, email: user.email }));
    if (req.method === 'POST') {
      const form = await req.formData().catch(() => null);
      const values = {};
      for (const [k, max] of [['title', 160], ['location', 160], ['workplace', 20], ['salary', 80], ['start', 80], ['manager', 160]]) values[k] = oneLine(form && form.get(k), max);
      values.description = clean(form && form.get('description'), 8000);
      if (!['On-site', 'Hybrid', 'Remote'].includes(values.workplace)) values.workplace = 'On-site';
      if (!values.title || !values.description) return html(V.requestPage({ client: user.client, email: user.email, values, error: 'Please add a job title and a short description.' }), 400);
      const t = now();
      const jobId = 'req-' + randomToken(9);
      await d.batch([
        d.prepare('INSERT INTO jobs(id,client_id,title,location,workplace,status,description,opened_on,updated_at) VALUES(?,?,?,?,?,?,?,?,?)').bind(jobId, cid, values.title, values.location, values.workplace, 'Requested', values.description, t.slice(0, 10), t),
        d.prepare('INSERT INTO activity(client_id,kind,job_id,body,by_email,created_at) VALUES(?,?,?,?,?,?)').bind(cid, 'job_request', jobId, JSON.stringify(values), user.email, t),
      ]);
      notify(env, ctx, `${user.client.name}: new role request – ${values.title}`,
        `${user.email} (${user.client.name}) requested a new role.\n\nTitle: ${values.title}\nLocation: ${values.location}\nSetting: ${values.workplace}\nPay: ${values.salary}\nStart: ${values.start}\nHiring manager: ${values.manager}\n\n${values.description}\n\nThe Recruiting Desk adds it as a job order within a minute.`, user.email);
      return redirect('/portal?sent=1');
    }
  }

  return redirect('/portal');
}
