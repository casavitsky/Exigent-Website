// Sends email through Resend (shared by the portal pages and the desk connector).
export async function sendMail(env, { to, subject, text, html: body, replyTo }) {
  if (!env.RESEND_API_KEY) {
    // Local testing only: print the email instead of sending it.
    if (env.PORTAL_DEV_LOG_LINKS === 'yes') { console.log('DEV email to', to, '|', subject, '\n' + text); return true; }
    console.error('RESEND_API_KEY missing'); return false;
  }
  const from = env.PORTAL_FROM_EMAIL || 'ExigentHR Recruiting <portal@send.exigenthr.com>';
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from, to: Array.isArray(to) ? to : [to], subject, text, ...(body ? { html: body } : {}), ...(replyTo ? { reply_to: replyTo } : {}) }),
  });
  if (!r.ok) console.error('Resend failed', r.status, await r.text().catch(() => ''));
  return r.ok;
}
