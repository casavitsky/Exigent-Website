// ExigentHR site worker.
// Serves the static site and handles the careers form at /api/apply.
//
// Flow: form -> Turnstile check -> notification email with the resume attached
// (subject "Resume submission from exigenthr.com") -> the Recruiting Desk
// picks the email up from Outlook and files the applicant.
//
// Settings (see APPLY-FORM.md):
//   secrets RESEND_API_KEY, TURNSTILE_SECRET; variables FROM_EMAIL, NOTIFY_EMAIL
// Also serves the client portal at /portal (src/portal/, see CLIENT-PORTAL.md).

import { handlePortal } from './portal/index.js';

const MAX_BYTES = 5 * 1024 * 1024;
const OK_EXT = ['pdf', 'doc', 'docx'];

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const clean = (v, max) => String(v || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);
const oneLine = (v, max) => clean(v, max).replace(/\s*\n+\s*/g, ' ');

function toBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function turnstileOk(token, ip, env) {
  if (!env.TURNSTILE_SECRET) return false;
  const body = new FormData();
  body.append('secret', env.TURNSTILE_SECRET);
  body.append('response', token || '');
  if (ip) body.append('remoteip', ip);
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
  const d = await r.json().catch(() => ({}));
  return !!d.success;
}

async function handleApply(req, env) {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  let form;
  try { form = await req.formData(); } catch { return json({ error: 'Could not read the form.' }, 400); }

  // Honeypot: bots fill the hidden "website" field.
  if (clean(form.get('website'), 200)) return json({ ok: true });

  const ip = req.headers.get('CF-Connecting-IP') || '';
  if (!(await turnstileOk(form.get('cf-turnstile-response'), ip, env))) return json({ error: 'Please complete the verification and try again.' }, 400);

  const name = oneLine(form.get('name'), 120);
  const email = oneLine(form.get('email'), 200).toLowerCase();
  const phone = oneLine(form.get('phone'), 40);
  const interest = oneLine(form.get('interest'), 300);
  const message = clean(form.get('message'), 3000);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Please enter your name and a valid email address.' }, 400);
  if (!form.get('consent')) return json({ error: 'Please confirm the consent box.' }, 400);

  let attachments;
  let resumeName = '';
  const file = form.get('resume');
  if (file && typeof file === 'object' && file.size > 0) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!OK_EXT.includes(ext)) return json({ error: 'Please attach a PDF or Word resume.' }, 400);
    if (file.size > MAX_BYTES) return json({ error: 'That file is over 5 MB. Please attach a smaller one.' }, 400);
    resumeName = file.name.replace(/[^A-Za-z0-9._ -]/g, '_').slice(0, 100);
    attachments = [{ filename: resumeName, content: toBase64(await file.arrayBuffer()) }];
  }

  // Same line format the Recruiting Desk already parses. Message stays last.
  const text = [`Name: ${name}`, `Email: ${email}`, phone && `Phone: ${phone}`, interest && `Interest: ${interest}`, resumeName && `Resume: attached (${resumeName})`, `Message: ${message}`].filter(Boolean).join('\n');
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.FROM_EMAIL, to: [env.NOTIFY_EMAIL], reply_to: email, subject: 'Resume submission from exigenthr.com', text, ...(attachments ? { attachments } : {}) }),
  });
  if (!r.ok) {
    console.error('Resend failed', r.status, await r.text().catch(() => ''));
    return json({ error: 'We could not send your resume just now. Please try again in a few minutes or call us at 727.634.0660.' }, 502);
  }
  return json({ ok: true });
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname === '/api/apply') return handleApply(req, env);
    if (url.pathname === '/portal' || url.pathname.startsWith('/portal/')) return handlePortal(req, env, ctx);
    return env.ASSETS.fetch(req);
  },
};
