// HTML for the client portal. Everything from the database goes through esc().

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const PASS_REASONS = ['Compensation', 'Experience or skills', 'Industry background', 'Location or commute', 'Culture or team fit', 'Role filled or on hold', 'Other'];
const TZ_ABBR = { 'America/New_York': 'ET', 'America/Detroit': 'ET', 'America/Indiana/Indianapolis': 'ET', 'America/Chicago': 'CT', 'America/Denver': 'MT', 'America/Phoenix': 'MST', 'America/Los_Angeles': 'PT', 'America/Anchorage': 'AKT', 'Pacific/Honolulu': 'HT' };
// "2026-12-15T14:00" typed in the client's time zone -> "Tue, Dec 15, 2:00 PM ET"
export function fmtSlot(v, tz) {
  const dt = new Date(v + ':00Z');
  if (isNaN(dt)) return v;
  return dt.toLocaleString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ' + (TZ_ABBR[tz] || tz);
}
const money = (n) => (n == null || n === '' || isNaN(n) ? '' : '$' + Math.round(Number(n)).toLocaleString('en-US'));
export const range = (a, b) => (a && b ? `${money(a)} – ${money(b)}` : money(a || b));
const fmtDate = (s) => {
  if (!s) return '';
  const d = new Date(String(s).length === 10 ? s + 'T12:00:00Z' : s);
  return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' });
};
export { fmtDate };

// What the client sees for a candidate's status.
export function clientStatus(c) {
  const review = ['Submitted', 'Client review'].includes(c.stage);
  if (c.stage === 'Declined' || (review && c.client_decision === 'pass')) return { label: 'Passed', tone: 'mute' };
  if (review && c.client_decision === 'interview') return { label: 'Interview requested', tone: 'info' };
  if (review) return { label: 'Awaiting your review', tone: 'warn' };
  if (c.stage === 'Interviewing') return { label: 'Interviewing', tone: 'info' };
  if (c.stage === 'Offer') return { label: 'Offer stage', tone: 'good' };
  if (c.stage === 'Placed') return { label: 'Hired', tone: 'good' };
  return { label: c.stage || 'In process', tone: 'mute' };
}
const pill = (s) => `<span class="pill ${s.tone}">${esc(s.label)}</span>`;

const CSS = `:root{--green:#0c9c4c;--green-d:#0a8642;--navy:#12306b;--ink:#14201b;--mute:#5d6b64;--tint:#f4f7f5;--line:#e1e6e3}
*{box-sizing:border-box}body{margin:0;font:400 16px/1.6 "Albert Sans",system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ink);background:var(--tint);-webkit-font-smoothing:antialiased}
h1,h2,h3{font-weight:500;line-height:1.2;letter-spacing:-.01em;margin:0 0 .4em}h1{font-size:28px}h2{font-size:20px}h3{font-size:17px}
a{color:var(--green-d)}.wrap{max-width:1040px;margin:0 auto;padding:0 20px}
header{background:#fff;border-bottom:1px solid var(--line)}header .wrap{display:flex;align-items:center;gap:16px;padding-top:12px;padding-bottom:12px}
header img{height:44px;width:auto;display:block}header .who{margin-left:auto;text-align:right;font-size:14px;color:var(--mute)}header .who strong{display:block;color:var(--ink);font-weight:600}
header form{display:inline}.linkbtn{background:none;border:0;padding:0;color:var(--green-d);font:inherit;font-size:14px;cursor:pointer;text-decoration:underline}
main{padding:28px 0 60px}.crumb{font-size:14px;margin-bottom:10px}.crumb a{text-decoration:none}
.card{background:#fff;border:1px solid var(--line);border-radius:12px;padding:20px 22px;margin-bottom:16px}
.grid{display:grid;gap:16px}@media(min-width:800px){.grid.two{grid-template-columns:2fr 1fr}}
.row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px}.spacer{flex:1}
.s{font-size:14px;color:var(--mute)}.num{font-size:28px;font-weight:600;line-height:1}
.pill{display:inline-block;font-size:12.5px;font-weight:600;padding:3px 10px;border-radius:99px;white-space:nowrap}
.pill.warn{background:#fff4d6;color:#7a5600}.pill.info{background:#e6eefc;color:var(--navy)}.pill.good{background:#e2f5ea;color:var(--green-d)}.pill.mute{background:#eef1ef;color:var(--mute)}
.btn{display:inline-block;border:1px solid var(--green);background:var(--green);color:#fff;font:600 15px "Albert Sans",system-ui,sans-serif;padding:10px 18px;border-radius:8px;cursor:pointer;text-decoration:none}
.btn:hover{background:var(--green-d)}.btn.ghost{background:#fff;color:var(--green-d)}.btn.ghost:hover{background:var(--tint)}.btn.quiet{background:#fff;color:var(--ink);border-color:var(--line)}.btn.quiet:hover{border-color:var(--mute)}
.list{list-style:none;margin:0;padding:0}.list li{border-top:1px solid var(--line)}.list li:first-child{border-top:0}
.list a.item{display:flex;flex-wrap:wrap;gap:4px 14px;align-items:center;padding:14px 4px;text-decoration:none;color:inherit}.list a.item:hover{background:var(--tint)}
.list .t{font-weight:600}.list .grow{flex:1;min-width:200px}
label{display:block;font-weight:600;font-size:14px;margin:14px 0 4px}input,textarea,select{width:100%;font:inherit;padding:10px 12px;border:1px solid #c9d2cd;border-radius:8px;background:#fff}
textarea{min-height:110px;resize:vertical}input:focus,textarea:focus,select:focus{outline:2px solid var(--green);outline-offset:1px;border-color:var(--green)}
.two-col{display:grid;gap:0 14px}@media(min-width:640px){.two-col{grid-template-columns:1fr 1fr}}
.note{background:#e2f5ea;border:1px solid #bfe5cc;color:#0b5a30;border-radius:8px;padding:10px 14px;margin-bottom:16px}
.err{background:#fdeaea;border:1px solid #f3c1c1;color:#8a1f1f;border-radius:8px;padding:10px 14px;margin-bottom:16px}
.pre{white-space:pre-wrap}.comment{border-top:1px solid var(--line);padding:12px 0}.comment:first-child{border-top:0}
.login{max-width:440px;margin:60px auto}.login .card{padding:30px}.login img{height:56px;margin:0 auto 18px;display:block}
.empty{color:var(--mute);padding:8px 4px}
footer{font-size:13px;color:var(--mute);text-align:center;padding:24px 0}`;

export function page({ title, body, client, email }) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · ExigentHR Client Portal</title><meta name="robots" content="noindex,nofollow">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Albert+Sans:wght@300..700&display=swap" rel="stylesheet">
<style>${CSS}</style></head><body>
${client ? `<header><div class="wrap"><a href="/portal"><img src="/assets/exigenthr-logo.webp" alt="ExigentHR" width="136" height="44"></a>
<div class="who"><strong>${esc(client.name)}</strong>${esc(email)} · <a href="/portal/account">Account</a> · <form method="post" action="/portal/logout"><button class="linkbtn" type="submit">Sign out</button></form></div></div></header>` : ''}
<main><div class="wrap">${body}</div></main>
<footer>ExigentHR Recruiting · Questions? Call 727.634.7377 or email <a href="mailto:coles@exigenthr.com">coles@exigenthr.com</a></footer>
</body></html>`;
}

export function loginPage({ sent, error, email = '' } = {}) {
  return page({
    title: 'Sign in',
    body: `<div class="login"><div class="card"><img src="/assets/exigenthr-logo.webp" alt="ExigentHR" width="172" height="56">
<h1 style="text-align:center">Client Portal</h1>
${sent ? `<div class="note">If that address belongs to a portal account, a sign-in link is on its way. It works for 20 minutes.</div>` : ''}
${error ? `<div class="err">${esc(error)}</div>` : ''}
<p class="s" style="text-align:center">See your open roles, review candidates and send feedback to your ExigentHR recruiter.</p>
<form method="post" action="/portal/login"><label for="email">Work email</label><input id="email" name="email" type="email" autocomplete="username" value="${esc(email)}" required>
<label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password">
<div style="margin-top:16px"><button class="btn" type="submit" name="mode" value="password" style="width:100%">Sign in</button></div>
<div style="margin-top:10px"><button class="btn ghost" type="submit" name="mode" value="link" formnovalidate style="width:100%">Email me a sign-in link</button></div>
<p class="s" style="text-align:center;margin-top:12px">First time here or forgot your password? Use the emailed link, then set a password.</p></form></div></div>`,
  });
}

export function confirmPage(token) {
  return page({
    title: 'Sign in',
    body: `<div class="login"><div class="card"><img src="/assets/exigenthr-logo.webp" alt="ExigentHR" width="172" height="56">
<h1 style="text-align:center">Welcome back</h1><p class="s" style="text-align:center">Press continue to finish signing in.</p>
<form method="post" action="/portal/auth"><input type="hidden" name="t" value="${esc(token)}"><button class="btn" type="submit" style="width:100%">Continue to the portal</button></form></div></div>`,
  });
}

export function dashboard({ client, email, jobs, cands, flash, hasPassword = true }) {
  const byJob = new Map();
  for (const c of cands) { if (!byJob.has(c.job_id)) byJob.set(c.job_id, []); byJob.get(c.job_id).push(c); }
  const review = cands.filter((c) => clientStatus(c).label === 'Awaiting your review');
  const interviewing = cands.filter((c) => ['Interviewing', 'Interview requested', 'Offer stage'].includes(clientStatus(c).label));
  const isOpen = (j) => ['Open', 'On hold', 'Requested'].includes(j.status);
  const open = jobs.filter(isOpen);
  const closed = jobs.filter((j) => !isOpen(j));
  const jobRow = (j) => {
    const cs = byJob.get(j.id) || [];
    const n = cs.filter((c) => clientStatus(c).label === 'Awaiting your review').length;
    return `<li><a class="item" href="/portal/jobs/${encodeURIComponent(j.id)}"><span class="grow"><span class="t">${esc(j.title)}</span><br><span class="s">${esc([j.location, j.workplace].filter(Boolean).join(' · '))}${j.opened_on ? ' · Opened ' + esc(fmtDate(j.opened_on)) : ''}</span></span>
<span class="s">${cs.length} candidate${cs.length === 1 ? '' : 's'}</span>${n ? pill({ label: `${n} to review`, tone: 'warn' }) : ''}${j.status === 'Requested' ? pill({ label: 'Request received', tone: 'info' }) : j.status !== 'Open' ? pill({ label: j.status, tone: 'mute' }) : ''}</a></li>`;
  };
  return page({
    title: 'Dashboard', client, email,
    body: `${flash ? `<div class="note">${esc(flash)}</div>` : ''}${hasPassword ? '' : `<div class="note" style="background:#e6eefc;border-color:#c9d8f5;color:#1d3566"><a href="/portal/account">Set a password</a> so you can sign in without waiting for an email.</div>`}
<div class="row" style="margin-bottom:18px"><h1 style="margin:0">Your recruiting</h1><span class="spacer"></span><a class="btn" href="/portal/request">Request a new role</a></div>
<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr));margin-bottom:16px">
<div class="card" style="margin:0"><div class="num">${open.filter((j) => j.status === 'Open').length}</div><div class="s">Open roles</div></div>
<div class="card" style="margin:0"><div class="num">${review.length}</div><div class="s">Candidates to review</div></div>
<div class="card" style="margin:0"><div class="num">${interviewing.length}</div><div class="s">In interviews or offer</div></div></div>
${review.length ? `<div class="card"><h2>Waiting on your review</h2><ul class="list">${review.map((c) => candRow(c, jobs)).join('')}</ul></div>` : ''}
<div class="card"><h2>Open roles</h2>${open.length ? `<ul class="list">${open.map(jobRow).join('')}</ul>` : `<div class="empty">No open roles right now. <a href="/portal/request">Request a new role</a> and we'll get started.</div>`}</div>
${closed.length ? `<div class="card"><h2>Past roles</h2><ul class="list">${closed.map(jobRow).join('')}</ul></div>` : ''}`,
  });
}

function candRow(c, jobs) {
  const j = jobs && jobs.find((x) => x.id === c.job_id);
  return `<li><a class="item" href="/portal/candidates/${encodeURIComponent(c.submittal_id)}"><span class="grow"><span class="t">${esc(c.name)}</span><br><span class="s">${esc([c.title, c.employer].filter(Boolean).join(' at '))}${j ? ' · for ' + esc(j.title) : ''}</span></span>
<span class="s">${c.submitted_on ? 'Submitted ' + esc(fmtDate(c.submitted_on)) : ''}</span>${pill(clientStatus(c))}</a></li>`;
}

export function jobPage({ client, email, job, cands }) {
  const order = { 'Awaiting your review': 0, 'Interview requested': 1, Interviewing: 2, 'Offer stage': 3, Hired: 4, Passed: 9 };
  const sorted = [...cands].sort((a, b) => (order[clientStatus(a).label] ?? 5) - (order[clientStatus(b).label] ?? 5));
  return page({
    title: job.title, client, email,
    body: `<div class="crumb"><a href="/portal">← All roles</a></div>
<div class="card"><div class="row"><h1 style="margin:0">${esc(job.title)}</h1>${job.status !== 'Open' ? pill({ label: job.status === 'Requested' ? 'Request received' : job.status, tone: 'mute' }) : ''}</div>
<div class="s" style="margin-top:6px">${esc([job.location, job.workplace, range(job.salary_min, job.salary_max)].filter(Boolean).join(' · '))}${job.opened_on ? ' · Opened ' + esc(fmtDate(job.opened_on)) : ''}</div>
${job.description ? `<details style="margin-top:12px"><summary style="cursor:pointer">Role details</summary><div class="pre" style="margin-top:8px">${esc(job.description)}</div></details>` : ''}</div>
<div class="card"><div class="row"><h2 style="margin:0">Candidates</h2>${cands.length >= 2 ? `<a class="btn quiet" href="/portal/jobs/${encodeURIComponent(job.id)}/compare" style="margin-left:auto;padding:7px 14px;font-size:14px">Compare side by side</a>` : ''}</div><div style="margin-top:10px"></div>${sorted.length ? `<ul class="list">${sorted.map((c) => candRow(c)).join('')}</ul>` : `<div class="empty">No candidates submitted yet. You'll get an email as soon as we send someone over.</div>`}</div>`,
  });
}

export function candidatePage({ client, email, job, c, comments, flash, error, hasResume, decided, bookingUrl }) {
  const st = clientStatus(c);
  const canDecide = ['Submitted', 'Client review'].includes(c.stage) && !c.client_decision;
  return page({
    title: c.name, client, email,
    body: `<div class="crumb"><a href="/portal">All roles</a> / ${job ? `<a href="/portal/jobs/${encodeURIComponent(job.id)}">${esc(job.title)}</a>` : ''}</div>
${flash ? `<div class="note">${esc(flash)}</div>` : ''}${error ? `<div class="err">${esc(error)}</div>` : ''}
<div class="grid two"><div>
<div class="card"><div class="row"><h1 style="margin:0">${esc(c.name)}</h1>${pill(st)}</div>
<div class="s" style="margin-top:4px">${esc([c.title, c.employer].filter(Boolean).join(' at '))}</div>
<div class="s">${esc([c.location, c.desired_comp ? 'Target pay ' + money(c.desired_comp) : '', c.submitted_on ? 'Submitted ' + fmtDate(c.submitted_on) : ''].filter(Boolean).join(' · '))}</div>
${c.summary ? `<h3 style="margin-top:18px">Recruiter summary</h3><div class="pre">${esc(c.summary)}</div>` : ''}
${c.highlights ? `<h3 style="margin-top:18px">Highlights</h3><div class="pre">${esc(c.highlights)}</div>` : ''}
${hasResume ? `<div style="margin-top:18px"><a class="btn ghost" href="/portal/candidates/${encodeURIComponent(c.submittal_id)}/resume">Download resume${c.resume_name ? ' (' + esc(c.resume_name) + ')' : ''}</a></div>` : ''}</div>
<div class="card"><h2>Comments</h2>${comments.length ? comments.map((m) => `<div class="comment"><div class="s">${esc(m.by_email)} · ${esc(fmtDate(m.created_at))}</div><div class="pre">${esc(m.text)}</div></div>`).join('') : '<div class="empty">No comments yet.</div>'}
<form method="post" action="/portal/candidates/${encodeURIComponent(c.submittal_id)}/comment"><label for="cm">Add a comment for your recruiter</label><textarea id="cm" name="text" required maxlength="4000" placeholder="Questions, interview feedback, availability…"></textarea>
<div style="margin-top:10px"><button class="btn quiet" type="submit">Send comment</button></div></form></div></div>
<div><div class="card"><h2>Your decision</h2>${canDecide ? `<form method="post" action="/portal/candidates/${encodeURIComponent(c.submittal_id)}/decision"><input type="hidden" name="decision" value="interview"><input type="hidden" name="tz" class="tzf" value="America/New_York">
<h3 style="margin:0">Request an interview</h3><p class="s" style="margin-top:4px">Offer up to three times that work. Your recruiter confirms with the candidate and sends the invite.</p>
${[1, 2, 3].map((i) => `<label for="slot${i}">Option ${i}${i > 1 ? ' (optional)' : ''}</label><input id="slot${i}" name="slot" type="datetime-local" step="900">`).join('')}
<div class="s tzl" style="margin-top:4px">Times are in Eastern Time.</div>
${bookingUrl ? `<p class="s" style="margin-top:10px">Rather talk it through first? <a href="${esc(bookingUrl)}" target="_blank" rel="noopener">Pick a time on your recruiter's calendar</a>.</p>` : ''}
<label for="dn">Note (optional)</label><textarea id="dn" name="note" maxlength="2000" style="min-height:70px" placeholder="Who's interviewing, phone or on-site, anything to prep"></textarea>
<div style="margin-top:12px"><button class="btn" type="submit">Request interview</button></div></form>
<form method="post" action="/portal/candidates/${encodeURIComponent(c.submittal_id)}/decision" style="border-top:1px solid var(--line);margin-top:22px;padding-top:16px"><input type="hidden" name="decision" value="pass">
<h3 style="margin:0">Not a fit?</h3><label for="rs">Main reason</label><select id="rs" name="reason" required><option value="">Choose a reason</option>${PASS_REASONS.map((r) => `<option>${esc(r)}</option>`).join('')}</select>
<label for="pn">Anything else? (optional)</label><textarea id="pn" name="note" maxlength="2000" style="min-height:60px" placeholder="Helps us tighten the search"></textarea>
<div style="margin-top:12px"><button class="btn quiet" type="submit">Pass on this candidate</button></div></form>
<script>(function(){try{var z=Intl.DateTimeFormat().resolvedOptions().timeZone;if(!z)return;document.querySelectorAll('.tzf').forEach(function(e){e.value=z});var n=new Date().toLocaleTimeString('en-US',{timeZoneName:'short'}).split(' ').pop();document.querySelectorAll('.tzl').forEach(function(e){e.textContent='Times are in your time zone ('+n+').'})}catch(e){}})();</script>`
      : `<p>${st.label === 'Interview requested' ? "You asked to interview this candidate. Your recruiter will reach out to confirm." : st.label === 'Passed' ? 'You passed on this candidate.' : `Status: <strong>${esc(st.label)}</strong>. Your recruiter will keep this updated.`}</p>
${decided && decided.times && decided.times.length ? `<div class="s">Times you offered:</div><ul style="margin:4px 0 0;padding-left:20px">${decided.times.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}${decided && decided.reason ? `<div class="s">Reason: ${esc(decided.reason)}</div>` : ''}`}</div></div></div>`,
  });
}

export function requestPage({ client, email, error, values = {} }) {
  const v = (k) => esc(values[k] || '');
  return page({
    title: 'Request a new role', client, email,
    body: `<div class="crumb"><a href="/portal">← All roles</a></div><div class="card" style="max-width:720px"><h1>Request a new role</h1>
<p class="s">Tell us about the opening. Your recruiter will follow up, usually the same business day, and first candidates typically arrive within 2–3 business days of kickoff.</p>
${error ? `<div class="err">${esc(error)}</div>` : ''}
<form method="post" action="/portal/request"><label for="title">Job title</label><input id="title" name="title" required maxlength="160" value="${v('title')}">
<div class="two-col"><div><label for="location">Location</label><input id="location" name="location" maxlength="160" value="${v('location')}" placeholder="City, State"></div>
<div><label for="workplace">Work setting</label><select id="workplace" name="workplace">${['On-site', 'Hybrid', 'Remote'].map((o) => `<option${values.workplace === o ? ' selected' : ''}>${o}</option>`).join('')}</select></div>
<div><label for="salary">Pay range</label><input id="salary" name="salary" maxlength="80" value="${v('salary')}" placeholder="e.g. $85,000 – $100,000"></div>
<div><label for="start">Ideal start</label><input id="start" name="start" maxlength="80" value="${v('start')}" placeholder="e.g. ASAP, February"></div></div>
<label for="manager">Hiring manager</label><input id="manager" name="manager" maxlength="160" value="${v('manager')}" placeholder="Name and best contact">
<label for="desc">About the role</label><textarea id="desc" name="description" maxlength="8000" required placeholder="Responsibilities, must-have experience, systems (ERP, Procore…), anything that would rule someone out">${v('description')}</textarea>
<div style="margin-top:16px"><button class="btn" type="submit">Send request</button></div></form></div>`,
  });
}

export function accountPage({ client, email, hasPassword, welcome, flash, error }) {
  return page({
    title: 'Account', client, email,
    body: `<div class="login" style="margin-top:30px"><div class="card">
<h1>${welcome ? "You're signed in" : 'Your account'}</h1>
${flash ? `<div class="note">${esc(flash)}</div>` : ''}${error ? `<div class="err">${esc(error)}</div>` : ''}
<p class="s">${welcome ? "Set a password so next time you can sign in with your email and password, without waiting for an email. You'll stay signed in on this device for 30 days." : hasPassword ? 'You sign in with your email and password. Changing it signs you out on other devices.' : 'Set a password to sign in without waiting for an email.'}</p>
<form method="post" action="/portal/account"><input type="hidden" name="welcome" value="${welcome ? '1' : ''}">
<input type="email" name="username" value="${esc(email)}" autocomplete="username" hidden>
<label for="password">${hasPassword ? 'New password' : 'Password'}</label><input id="password" name="password" type="password" autocomplete="new-password" minlength="10" required>
<div class="s" style="margin-top:4px">At least 10 characters.</div>
<label for="confirm">Confirm password</label><input id="confirm" name="confirm" type="password" autocomplete="new-password" minlength="10" required>
<div style="margin-top:16px"><button class="btn" type="submit" style="width:100%">Save password</button></div></form>
<p class="s" style="text-align:center;margin-top:12px"><a href="/portal">${welcome ? 'Skip for now' : 'Back to the portal'}</a></p></div></div>`,
  });
}

export function comparePage({ client, email, job, cands, all }) {
  const order = { 'Awaiting your review': 0, 'Interview requested': 1, Interviewing: 2, 'Offer stage': 3, Hired: 4, Passed: 9 };
  const passed = cands.filter((c) => clientStatus(c).label === 'Passed').length;
  const list = cands.filter((c) => all || clientStatus(c).label !== 'Passed').sort((a, b) => (order[clientStatus(a).label] ?? 5) - (order[clientStatus(b).label] ?? 5));
  const href = (c) => `/portal/candidates/${encodeURIComponent(c.submittal_id)}`;
  const row = (label, f) => `<tr><th scope="row">${label}</th>${list.map((c) => `<td>${f(c)}</td>`).join('')}</tr>`;
  const clip = (t) => (t ? `<div class="clip pre">${esc(t)}</div>` : '<span class="s">None</span>');
  return page({
    title: 'Compare · ' + job.title, client, email,
    body: `<style>.cmp{overflow-x:auto;-webkit-overflow-scrolling:touch}.cmp table{border-collapse:separate;border-spacing:0;min-width:100%}.cmp th,.cmp td{vertical-align:top;text-align:left;padding:12px 14px;border-top:1px solid var(--line);font-size:14px;min-width:230px;max-width:300px}
.cmp th[scope=row]{position:sticky;left:0;background:#fff;min-width:110px;max-width:130px;color:var(--mute);font-weight:600;z-index:1}.cmp thead td{border-top:0}.cmp .clip{max-height:11em;overflow:auto}</style>
<div class="crumb"><a href="/portal/jobs/${encodeURIComponent(job.id)}">← ${esc(job.title)}</a></div>
<div class="card"><div class="row"><h1 style="margin:0">Compare candidates</h1>${passed ? `<a href="?all=${all ? '0' : '1'}" style="margin-left:auto" class="s">${all ? 'Hide' : 'Show'} ${passed} passed</a>` : ''}</div>
<div class="s" style="margin-top:4px">${esc(job.title)}${job.location ? ' · ' + esc(job.location) : ''}</div>
${list.length ? `<div class="cmp" style="margin-top:14px"><table><thead><tr><th scope="row"></th>${list.map((c) => `<td><a href="${href(c)}" style="font-weight:700;font-size:16px">${esc(c.name)}</a><div style="margin-top:6px">${pill(clientStatus(c))}</div></td>`).join('')}</tr></thead><tbody>
${row('Current role', (c) => esc([c.title, c.employer].filter(Boolean).join(' at ')) || '<span class="s">Not listed</span>')}
${row('Location', (c) => esc(c.location || '') || '<span class="s">Not listed</span>')}
${row('Target pay', (c) => (c.desired_comp ? esc(money(c.desired_comp)) : '<span class="s">Not listed</span>'))}
${row('Submitted', (c) => (c.submitted_on ? esc(fmtDate(c.submitted_on)) : ''))}
${row('Summary', (c) => clip(c.summary))}
${row('Highlights', (c) => clip(c.highlights))}
${row('Resume', (c) => (c.has_resume ? `<a href="${href(c)}/resume">Download</a>` : '<span class="s">Not yet</span>'))}
${row('', (c) => `<a class="btn quiet" href="${href(c)}" style="padding:7px 14px;font-size:14px">Open profile</a>`)}
</tbody></table></div>` : '<div class="empty" style="margin-top:12px">No candidates to compare.</div>'}</div>`,
  });
}
