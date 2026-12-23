// Contact forms (homepage, service pages and recruiting page), posted to /api/contact.
// Flow: form -> Turnstile check -> email to info@exigenthr.com, reply-to set to the visitor.
// Recruiting inquiries (recruiting page, or "Recruiting" picked in any form) also go to NOTIFY_EMAIL, the inbox that gets resume submissions.
// Uses the same RESEND_API_KEY and TURNSTILE_SECRET as the careers form.

const INBOX = 'info@exigenthr.com';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FAILED = 'We could not send your message just now. Please call 727.634.0660 or email info@exigenthr.com.';

// Must match the options in the forms' "What can we help you with?" list.
const SERVICES = ['Cost comparison', 'Payroll', 'Benefits', 'HR services', 'Insurance', 'Recruiting', 'More than one, or not sure'];

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const clean = (v, max) => String(v || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);
const oneLine = (v, max) => clean(v, max).replace(/\s*\n+\s*/g, ' ');

export async function handleContact(req, env, turnstileOk) {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  let form;
  try { form = await req.formData(); } catch { return json({ error: 'Could not read the form.' }, 400); }

  // Honeypot: bots fill the hidden "website" field.
  if (clean(form.get('website'), 200)) return json({ ok: true });

  const name = oneLine(form.get('name'), 120);
  const email = oneLine(form.get('email'), 200).toLowerCase();
  const company = oneLine(form.get('company'), 200);
  const phone = oneLine(form.get('phone'), 40);
  const employees = oneLine(form.get('employees'), 40);
  const picked = oneLine(form.get('service'), 60);
  const service = SERVICES.includes(picked) ? picked : '';
  const message = clean(form.get('message'), 5000);
  if (!EMAIL_RE.test(email)) return json({ error: 'Please enter a valid email address.' }, 400);

  try {
    const ip = req.headers.get('CF-Connecting-IP') || '';
    if (!(await turnstileOk(form.get('cf-turnstile-response'), ip, env))) return json({ error: 'Please complete the verification and try again.' }, 400);

    const recruiting = form.get('form') === 'recruiting';
    const to = [INBOX];
    if ((recruiting || service === 'Recruiting') && env.NOTIFY_EMAIL) to.push(env.NOTIFY_EMAIL);

    const lines = [`Name: ${name || '(not given)'}`, `Email: ${email}`];
    if (company) lines.push(`Company: ${company}`);
    if (phone) lines.push(`Phone: ${phone}`);
    if (employees) lines.push(`Employees: ${employees}`);
    if (service) lines.push(`Needs help with: ${service}`);
    lines.push('', 'Message:', message || '(no message)');

    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: 'ExigentHR Website <website@send.exigenthr.com>',
        to,
        reply_to: email,
        subject: recruiting ? 'Recruiting inquiry from exigenthr.com' : `Website inquiry from exigenthr.com${service ? `: ${service}` : ''}`,
        text: lines.join('\n'),
      }),
    });
    if (!r.ok) {
      console.error('Contact email failed', r.status, await r.text().catch(() => ''));
      return json({ error: FAILED }, 502);
    }
  } catch (e) {
    console.error('Contact form failed', e);
    return json({ error: FAILED }, 502);
  }
  return json({ ok: true });
}
