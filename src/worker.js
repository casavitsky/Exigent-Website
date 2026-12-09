// ExigentHR site worker.
// Serves the static site and handles the careers form at /api/apply.
//
// Flow: form -> Turnstile check -> resume saved to R2 -> notification email
// (subject "Resume submission from exigenthr.com") -> the Recruiting Desk
// picks the email up from Outlook and files the applicant.
//
// Bindings and settings (see APPLY-FORM.md):
//   RESUMES (R2 bucket); secrets RESEND_API_KEY, TURNSTILE_SECRET, LINK_SECRET;
//   variables FROM_EMAIL, NOTIFY_EMAIL

const MAX_BYTES = 5 * 1024 * 1024;
const OK_EXT = ['pdf', 'doc', 'docx'];
const SITE = 'https://exigenthr.com';

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const clean = (v, max) => String(v || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);
const oneLine = (v, max) => clean(v, max).replace(/\s*\n+\s*/g, ' ');

async function hmac(secret, text) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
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

  const id = crypto.randomUUID();
  let resumeLink = '';
  let resumeName = '';
  const file = form.get('resume');
  if (file && typeof file === 'object' && file.size > 0) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!OK_EXT.includes(ext)) return json({ error: 'Please attach a PDF or Word resume.' }, 400);
    if (file.size > MAX_BYTES) return json({ error: 'That file is over 5 MB. Please attach a smaller one.' }, 400);
    resumeName = file.name.replace(/[^A-Za-z0-9._ -]/g, '_').slice(0, 100);
    await env.RESUMES.put(`resumes/${id}/${resumeName}`, file.stream(), { httpMetadata: { contentType: file.type || 'application/octet-stream' } });
    const t = await hmac(env.LINK_SECRET, `${id}/${resumeName}`);
    resumeLink = `${SITE}/api/resume/${id}/${encodeURIComponent(resumeName)}?t=${t}`;
  }

  // Keep a copy of every submission so nothing is lost if email fails.
  const record = { id, at: new Date().toISOString(), name, email, phone, interest, message, resume: resumeName };
  await env.RESUMES.put(`applications/${id}.json`, JSON.stringify(record));

  // Same line format the Recruiting Desk already parses. Message stays last.
  const text = [`Name: ${name}`, `Email: ${email}`, phone && `Phone: ${phone}`, interest && `Interest: ${interest}`, resumeLink && `Resume: ${resumeLink}`, `Message: ${message}`].filter(Boolean).join('\n');
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.FROM_EMAIL, to: [env.NOTIFY_EMAIL], reply_to: email, subject: 'Resume submission from exigenthr.com', text }),
  });
  if (!r.ok) console.error('Resend failed', r.status, await r.text().catch(() => ''), 'saved as', id);
  return json({ ok: true });
}

async function handleResume(url, env) {
  const m = /^\/api\/resume\/([0-9a-f-]{36})\/([^/]+)$/.exec(url.pathname);
  if (!m) return new Response('Not found', { status: 404 });
  const id = m[1], name = decodeURIComponent(m[2]);
  const ok = (await hmac(env.LINK_SECRET, `${id}/${name}`)) === url.searchParams.get('t');
  if (!ok) return new Response('Not found', { status: 404 });
  const obj = await env.RESUMES.get(`resumes/${id}/${name}`);
  if (!obj) return new Response('Not found', { status: 404 });
  return new Response(obj.body, { headers: { 'content-type': obj.httpMetadata?.contentType || 'application/octet-stream', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex' } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/apply') return handleApply(req, env);
    if (url.pathname.startsWith('/api/resume/')) return handleResume(url, env);
    return env.ASSETS.fetch(req);
  },
};
