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
  if (c.stage === 'Declined' || ((review || c.stage === 'Interviewing') && c.client_decision === 'pass')) return { label: 'Passed', tone: 'mute' };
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
footer{font-size:13px;color:var(--mute);text-align:center;padding:24px 0}
header .wrap{max-width:1320px}
.shell{display:grid;grid-template-columns:230px minmax(0,1fr);gap:24px;max-width:1320px;margin:0 auto;padding:0 20px}.shell main{padding-top:24px;min-width:0}.shell .wrap{max-width:none;padding:0}
.side{position:sticky;top:0;align-self:start;padding:24px 0}.side nav{background:#fff;border:1px solid var(--line);border-radius:12px;padding:8px}
.side a{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:8px;text-decoration:none;color:var(--ink);font-size:15px;font-weight:500}
.side a:hover{background:var(--tint)}.side a.on{background:#e2f5ea;color:var(--green-d);font-weight:600}.side svg{flex:none;width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.side .badge{margin-left:auto;background:#fff4d6;color:#7a5600;font-size:12px;font-weight:700;border-radius:99px;padding:1px 8px}.side hr{border:0;border-top:1px solid var(--line);margin:6px 4px}
@media(max-width:860px){.shell{grid-template-columns:minmax(0,1fr);gap:0}.side{position:static;padding:12px 0 0}.side nav{display:flex;overflow-x:auto;gap:4px;padding:6px;-webkit-overflow-scrolling:touch}.side a{white-space:nowrap;padding:8px 12px;font-size:14px}.side hr{display:none}}
.stars{display:inline-flex;gap:1px;color:#e0a100;font-size:15px;letter-spacing:0;line-height:1}.stars .off{color:#d4dad6}
.rate{display:inline-flex;flex-direction:row-reverse;gap:2px}.rate button{background:none;border:0;padding:2px;font-size:26px;line-height:1;color:#d4dad6;cursor:pointer}.rate button.on{color:#e0a100}
.rate button:hover,.rate button:hover~button{color:#f0b400}
.board{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(185px,1fr);gap:12px;overflow-x:auto;padding-bottom:8px;-webkit-overflow-scrolling:touch}
.col{background:#eef2ef;border:2px dashed transparent;border-radius:12px;padding:10px;min-height:260px;transition:background .15s,border-color .15s}.col h3{font-size:14px;font-weight:700;margin:2px 4px 10px;display:flex;gap:8px;align-items:center}.col h3 .s{font-weight:500}
.col.can{border-color:#9ccfb0;background:#e8f5ed}.col.over{border-color:var(--green);background:#dff1e6}.col.no{opacity:.45}
.kc{background:#fff;border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:8px;font-size:14px}.kc[draggable=true]{cursor:grab}.kc.moved{border:2px solid var(--green);box-shadow:0 4px 14px rgba(12,156,76,.18)}
.kc a.n{font-weight:700;text-decoration:none;color:var(--ink);font-size:15px}.kc select{margin-top:8px;padding:6px 8px;font-size:13px}
.tray{position:sticky;bottom:0;background:#fff;border:2px solid var(--green);border-radius:12px;padding:14px 16px;margin-top:14px;box-shadow:0 -6px 20px rgba(0,0,0,.06)}
.tray li{margin:6px 0}.tray select{width:auto;padding:5px 8px;font-size:13px;margin-left:6px}
.cal-day{border-top:1px solid var(--line);padding:12px 0}.cal-day:first-child{border-top:0}.ev{display:flex;gap:14px;align-items:flex-start;padding:8px 0}.ev .tm{width:92px;flex:none;font-weight:600;font-size:14px}.ev .k{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em}
.seg{display:inline-flex;border:1px solid var(--line);border-radius:8px;overflow:hidden}.seg a{padding:7px 14px;font-size:14px;color:var(--muted);text-decoration:none;background:#fff}.seg a+a{border-left:1px solid var(--line)}.seg a.on{background:var(--ink);color:#fff}.calbar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:12px}.calbar .ttl{font-weight:700;font-size:17px;margin:0 6px}.calnav{display:inline-flex;gap:4px}.calnav a{border:1px solid var(--line);border-radius:8px;padding:5px 11px;text-decoration:none;color:var(--ink);background:#fff;font-size:14px}.mgrid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border:1px solid var(--line);border-radius:10px;overflow:hidden}.mgrid .dh{background:#f4f7f5;font-size:12px;font-weight:700;color:var(--muted);padding:6px;text-align:center;border-bottom:1px solid var(--line)}.mcell{min-height:96px;padding:4px;border-right:1px solid var(--line);border-bottom:1px solid var(--line);min-width:0}.mcell:nth-child(7n){border-right:0}.mcell.out{background:#fafbfa;color:#a3aea8}.mcell .dn{font-size:12px;font-weight:600;margin:2px 4px 4px}.mcell.today .dn{display:inline-block;background:var(--green);color:#fff;border-radius:10px;padding:1px 7px}.chip{display:block;font-size:12px;line-height:1.3;padding:3px 6px;border-radius:5px;margin-bottom:3px;text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.chip.iv{background:#e6ecf5;color:var(--navy)}.chip.mt{background:#e3f4ea;color:var(--green-d)}.wgrid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px}.wcol{border:1px solid var(--line);border-radius:10px;padding:8px;min-height:160px;min-width:0;background:#fff}.wcol.today{border-color:var(--green);box-shadow:0 0 0 1px var(--green)}.wcol .wh{font-size:12px;font-weight:700;color:var(--muted);margin-bottom:6px}.wcol .chip{white-space:normal}.legend{display:flex;gap:14px;font-size:13px;color:var(--muted);margin-top:10px}.legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}@media(max-width:760px){.wgrid{grid-template-columns:1fr}.wcol{min-height:0}.mcell{min-height:64px;padding:2px}.chip{font-size:0;padding:0;height:6px;margin:2px}.mgrid .dh{font-size:11px;padding:4px 0}}
.doc{display:flex;gap:12px;align-items:center;padding:12px 4px;border-top:1px solid var(--line)}.doc:first-of-type{border-top:0}.doc .ic{width:38px;height:38px;border-radius:8px;background:#e2f5ea;color:var(--green-d);display:grid;place-items:center;font-size:11px;font-weight:700;flex:none}`;

export function page({ title, body, client, email, active }) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · ExigentHR Client Portal</title><meta name="robots" content="noindex,nofollow">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Albert+Sans:wght@300..700&display=swap" rel="stylesheet">
<style>${CSS}</style></head><body>
${client ? `<header><div class="wrap"><a href="/portal"><img src="/assets/exigenthr-logo.webp" alt="ExigentHR" width="136" height="44"></a>
<div class="who"><strong>${esc(client.name)}</strong>${esc(email)} · <a href="/portal/account">Account</a> · <form method="post" action="/portal/logout"><button class="linkbtn" type="submit">Sign out</button></form></div></div></header>` : ''}
${client ? `<div class="shell">${sideNav(client, active)}<main><div class="wrap">${body}</div></main></div>` : `<main><div class="wrap">${body}</div></main>`}
<footer>ExigentHR Recruiting · Questions? Call 727.634.7377 or email <a href="mailto:coles@exigenthr.com">coles@exigenthr.com</a></footer>
</body></html>`;
}

const ICONS = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  jobs: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/>',
  pipeline: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>',
  docs: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  request: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  account: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
};
function sideNav(client, active) {
  const n = client.nav || {};
  const item = (key, href, label, badge) => `<a href="${href}" class="${active === key ? 'on' : ''}"${active === key ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[key]}</svg>${label}${badge ? `<span class="badge">${badge}</span>` : ''}</a>`;
  return `<aside class="side"><nav aria-label="Portal">${item('home', '/portal', 'Overview')}${item('jobs', '/portal/jobs', 'Open Jobs')}${item('pipeline', '/portal/pipeline', 'Candidate Pipeline', n.review)}${item('docs', '/portal/documents', 'Document Center')}${item('calendar', '/portal/calendar', 'My Calendar', n.upcoming)}<hr>${item('request', '/portal/request', 'Request a role')}${item('account', '/portal/account', 'Account')}</nav></aside>`;
}

export function stars(r) {
  const v = Math.max(0, Math.min(5, Number(r) || 0));
  if (!v) return '';
  return `<span class="stars" title="${v} out of 5" aria-label="Rated ${v} out of 5">${[1, 2, 3, 4, 5].map((i) => `<span class="${i <= v ? '' : 'off'}">★</span>`).join('')}</span>`;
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
    title: 'Overview', client, email, active: 'home',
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
${stars(c.client_rating)}<span class="s">${c.submitted_on ? 'Submitted ' + esc(fmtDate(c.submitted_on)) : ''}</span>${pill(clientStatus(c))}</a></li>`;
}

export function jobPage({ client, email, job, cands }) {
  const order = { 'Awaiting your review': 0, 'Interview requested': 1, Interviewing: 2, 'Offer stage': 3, Hired: 4, Passed: 9 };
  const sorted = [...cands].sort((a, b) => (order[clientStatus(a).label] ?? 5) - (order[clientStatus(b).label] ?? 5));
  return page({
    title: job.title, client, email, active: 'jobs',
    body: `<div class="crumb"><a href="/portal">← All roles</a></div>
<div class="card"><div class="row"><h1 style="margin:0">${esc(job.title)}</h1>${job.status !== 'Open' ? pill({ label: job.status === 'Requested' ? 'Request received' : job.status, tone: 'mute' }) : ''}</div>
<div class="s" style="margin-top:6px">${esc([job.location, job.workplace, range(job.salary_min, job.salary_max)].filter(Boolean).join(' · '))}${job.opened_on ? ' · Opened ' + esc(fmtDate(job.opened_on)) : ''}</div>
${job.description ? `<details style="margin-top:12px"><summary style="cursor:pointer">Role details</summary><div class="pre" style="margin-top:8px">${esc(job.description)}</div></details>` : ''}</div>
<div class="card"><div class="row"><h2 style="margin:0">Candidates</h2>${cands.length >= 2 ? `<a class="btn quiet" href="/portal/jobs/${encodeURIComponent(job.id)}/compare" style="margin-left:auto;padding:7px 14px;font-size:14px">Compare side by side</a>` : ''}</div><div style="margin-top:10px"></div>${sorted.length ? `<ul class="list">${sorted.map((c) => candRow(c)).join('')}</ul>` : `<div class="empty">No candidates submitted yet. You'll get an email as soon as we send someone over.</div>`}</div>`,
  });
}

export function candidatePage({ client, email, job, c, comments, flash, error, hasResume, decided, bookingUrl, interviews = [] }) {
  const st = clientStatus(c);
  const canDecide = ['Submitted', 'Client review'].includes(c.stage) && !c.client_decision;
  const canNext = c.stage === 'Interviewing' && !['next_round', 'pass'].includes(c.client_decision);
  const nextRound = (c.rounds || 1) + 1;
  return page({
    title: c.name, client, email, active: 'pipeline',
    body: `<div class="crumb"><a href="/portal">All roles</a> / ${job ? `<a href="/portal/jobs/${encodeURIComponent(job.id)}">${esc(job.title)}</a>` : ''}</div>
${flash ? `<div class="note">${esc(flash)}</div>` : ''}${error ? `<div class="err">${esc(error)}</div>` : ''}
<div class="grid two"><div>
<div class="card"><div class="row"><h1 style="margin:0">${esc(c.name)}</h1>${pill(st)}${c.pending_stage ? pill({ label: `Waiting on recruiter: ${c.pending_stage === 'Placed' ? 'Hired' : c.pending_stage}`, tone: 'info' }) : ''}</div>
<div class="s" style="margin-top:4px">${esc([c.title, c.employer].filter(Boolean).join(' at '))}</div>
<form method="post" action="/portal/candidates/${encodeURIComponent(c.submittal_id)}/rating" class="row" style="margin-top:8px;gap:8px"><span class="s">Your rating</span><span class="rate">${[5, 4, 3, 2, 1].map((i) => `<button type="submit" name="rating" value="${i}" class="${i <= (c.client_rating || 0) ? 'on' : ''}" title="${i} star${i > 1 ? 's' : ''}" aria-label="Rate ${i} out of 5">★</button>`).join('')}</span>${c.client_rating ? `<button type="submit" name="rating" value="0" class="linkbtn s">Clear</button>` : ''}</form>
<div class="s">${esc([c.location, c.desired_comp ? 'Target pay ' + money(c.desired_comp) : '', c.submitted_on ? 'Submitted ' + fmtDate(c.submitted_on) : ''].filter(Boolean).join(' · '))}</div>
${c.summary ? `<h3 style="margin-top:18px">Recruiter summary</h3><div class="pre">${esc(c.summary)}</div>` : ''}
${c.highlights ? `<h3 style="margin-top:18px">Highlights</h3><div class="pre">${esc(c.highlights)}</div>` : ''}
${hasResume ? `<div style="margin-top:18px"><a class="btn ghost" href="/portal/candidates/${encodeURIComponent(c.submittal_id)}/resume">Download resume${c.resume_name ? ' (' + esc(c.resume_name) + ')' : ''}</a></div>` : ''}</div>
<div class="card"><h2>Comments</h2>${comments.length ? comments.map((m) => `<div class="comment"><div class="s">${esc(m.by_email)} · ${esc(fmtDate(m.created_at))}</div><div class="pre">${esc(m.text)}</div></div>`).join('') : '<div class="empty">No comments yet.</div>'}
<form method="post" action="/portal/candidates/${encodeURIComponent(c.submittal_id)}/comment"><label for="cm">Add a comment for your recruiter</label><textarea id="cm" name="text" required maxlength="4000" placeholder="Questions, interview feedback, availability…"></textarea>
<div style="margin-top:10px"><button class="btn quiet" type="submit">Send comment</button></div></form></div></div>
<div>${interviews.length ? `<div class="card" style="border-left:4px solid var(--green)"><h2>Interview scheduled</h2>${interviews.map((e) => `<div style="margin-bottom:10px"><div style="font-weight:600">${esc(fmtSlot(e.start_at, e.tz))}</div><div class="s">${esc([e.title, e.with_text].filter(Boolean).join(' · '))}</div><a class="s" href="/portal/calendar/${encodeURIComponent(e.id)}.ics">Add to my calendar</a></div>`).join('')}<p class="s" style="margin:0">The Outlook invite is in your inbox. Need a different time? Leave a comment and your recruiter will move it.</p></div>` : ''}<div class="card"><h2>${canNext ? 'After the interview' : 'Your decision'}</h2>${canDecide || canNext ? `<form method="post" action="/portal/candidates/${encodeURIComponent(c.submittal_id)}/decision" id="next-round"><input type="hidden" name="decision" value="${canNext ? 'next_round' : 'interview'}"><input type="hidden" name="tz" class="tzf" value="America/New_York">
<h3 style="margin:0">${canNext ? `Move to round ${nextRound}` : 'Request an interview'}</h3><p class="s" style="margin-top:4px">${canNext ? `Want to see ${esc(c.name)} again? Offer up to three times for the next round. Your recruiter confirms with the candidate and sends the invite.` : 'Offer up to three times that work. Your recruiter confirms with the candidate and sends the invite.'}</p>
${[1, 2, 3].map((i) => `<label for="slot${i}">Option ${i}${i > 1 ? ' (optional)' : ''}</label><input id="slot${i}" name="slot" type="datetime-local" step="900">`).join('')}
<div class="s tzl" style="margin-top:4px">Times are in Eastern Time.</div>
${bookingUrl ? `<p class="s" style="margin-top:10px">Rather talk it through first? <a href="${esc(bookingUrl)}" target="_blank" rel="noopener">Pick a time on your recruiter's calendar</a>.</p>` : ''}
<label for="dn">Note (optional)</label><textarea id="dn" name="note" maxlength="2000" style="min-height:70px" placeholder="Who's interviewing, phone or on-site, anything to prep"></textarea>
<div style="margin-top:12px"><button class="btn" type="submit">${canNext ? `Request round ${nextRound}` : 'Request interview'}</button></div></form>
<form method="post" action="/portal/candidates/${encodeURIComponent(c.submittal_id)}/decision" style="border-top:1px solid var(--line);margin-top:22px;padding-top:16px"><input type="hidden" name="decision" value="pass">
<h3 style="margin:0">${canNext ? 'Not moving forward?' : 'Not a fit?'}</h3><label for="rs">Main reason</label><select id="rs" name="reason" required><option value="">Choose a reason</option>${PASS_REASONS.map((r) => `<option>${esc(r)}</option>`).join('')}</select>
<label for="pn">Anything else? (optional)</label><textarea id="pn" name="note" maxlength="2000" style="min-height:60px" placeholder="Helps us tighten the search"></textarea>
<div style="margin-top:12px"><button class="btn quiet" type="submit">Pass on this candidate</button></div></form>
<script>(function(){try{var z=Intl.DateTimeFormat().resolvedOptions().timeZone;if(!z)return;document.querySelectorAll('.tzf').forEach(function(e){e.value=z});var n=new Date().toLocaleTimeString('en-US',{timeZoneName:'short'}).split(' ').pop();document.querySelectorAll('.tzl').forEach(function(e){e.textContent='Times are in your time zone ('+n+').'})}catch(e){}})();</script>`
      : `<p>${c.client_decision === 'next_round' && c.stage === 'Interviewing' ? `You asked for interview round ${nextRound}. Your recruiter is setting it up and will send the invite.` : st.label === 'Interview requested' ? "You asked to interview this candidate. Your recruiter will reach out to confirm." : st.label === 'Passed' ? 'You passed on this candidate.' : `Status: <strong>${esc(st.label)}</strong>. Your recruiter will keep this updated.`}</p>
${decided && decided.times && decided.times.length ? `<div class="s">Times you offered:</div><ul style="margin:4px 0 0;padding-left:20px">${decided.times.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}${decided && decided.reason ? `<div class="s">Reason: ${esc(decided.reason)}</div>` : ''}`}</div></div></div>`,
  });
}

export function requestPage({ client, email, error, values = {} }) {
  const v = (k) => esc(values[k] || '');
  return page({
    title: 'Request a new role', client, email, active: 'request',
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
    title: 'Account', client, email, active: 'account',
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
    title: 'Compare · ' + job.title, client, email, active: 'jobs',
    body: `<style>.cmp{overflow-x:auto;-webkit-overflow-scrolling:touch}.cmp table{border-collapse:separate;border-spacing:0;min-width:100%}.cmp th,.cmp td{vertical-align:top;text-align:left;padding:12px 14px;border-top:1px solid var(--line);font-size:14px;min-width:230px;max-width:300px}
.cmp th[scope=row]{position:sticky;left:0;background:#fff;min-width:110px;max-width:130px;color:var(--mute);font-weight:600;z-index:1}.cmp thead td{border-top:0}.cmp .clip{max-height:11em;overflow:auto}</style>
<div class="crumb"><a href="/portal/jobs/${encodeURIComponent(job.id)}">← ${esc(job.title)}</a></div>
<div class="card"><div class="row"><h1 style="margin:0">Compare candidates</h1>${passed ? `<a href="?all=${all ? '0' : '1'}" style="margin-left:auto" class="s">${all ? 'Hide' : 'Show'} ${passed} passed</a>` : ''}</div>
<div class="s" style="margin-top:4px">${esc(job.title)}${job.location ? ' · ' + esc(job.location) : ''}</div>
${list.length ? `<div class="cmp" style="margin-top:14px"><table><thead><tr><th scope="row"></th>${list.map((c) => `<td><a href="${href(c)}" style="font-weight:700;font-size:16px">${esc(c.name)}</a><div style="margin-top:6px">${pill(clientStatus(c))}</div>${c.client_rating ? `<div style="margin-top:6px">${stars(c.client_rating)}</div>` : ''}</td>`).join('')}</tr></thead><tbody>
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

// ---- Open Jobs
export function jobsListPage({ client, email, jobs, cands }) {
  const isOpen = (j) => ['Open', 'On hold', 'Requested'].includes(j.status);
  const byJob = new Map();
  for (const c of cands) { if (!byJob.has(c.job_id)) byJob.set(c.job_id, []); byJob.get(c.job_id).push(c); }
  const card = (j) => {
    const cs = byJob.get(j.id) || [];
    const cnt = (l) => cs.filter((c) => clientStatus(c).label === l).length;
    const review = cnt('Awaiting your review');
    const inter = cs.filter((c) => ['Interview requested', 'Interviewing'].includes(clientStatus(c).label)).length;
    return `<li><a class="item" href="/portal/jobs/${encodeURIComponent(j.id)}"><span class="grow"><span class="t">${esc(j.title)}</span><br><span class="s">${esc([j.location, j.workplace, range(j.salary_min, j.salary_max)].filter(Boolean).join(' · '))}${j.opened_on ? ' · Opened ' + esc(fmtDate(j.opened_on)) : ''}</span></span>
<span class="s">${cs.length} submitted${inter ? ` · ${inter} interviewing` : ''}</span>${review ? pill({ label: `${review} to review`, tone: 'warn' }) : ''}${j.status === 'Requested' ? pill({ label: 'Request received', tone: 'info' }) : j.status !== 'Open' ? pill({ label: j.status, tone: 'mute' }) : ''}</a></li>`;
  };
  const open = jobs.filter(isOpen), closed = jobs.filter((j) => !isOpen(j));
  return page({
    title: 'Open Jobs', client, email, active: 'jobs',
    body: `<div class="row" style="margin-bottom:18px"><h1 style="margin:0">Open Jobs</h1><span class="spacer"></span><a class="btn" href="/portal/request">Request a new role</a></div>
<div class="card">${open.length ? `<ul class="list">${open.map(card).join('')}</ul>` : `<div class="empty">No open roles right now. <a href="/portal/request">Request a new role</a> and we'll get started.</div>`}</div>
${closed.length ? `<div class="card"><h2>Past roles</h2><ul class="list">${closed.map(card).join('')}</ul></div>` : ''}`,
  });
}

// ---- Candidate Pipeline
export const PIPE_COLS = [
  { key: 'review', label: 'To review' },
  { key: 'interviewing', label: 'Interviewing' },
  { key: 'offer', label: 'Offer' },
  { key: 'hired', label: 'Hired' },
  { key: 'passed', label: 'Passed' },
];
// Which moves a client may propose from each column.
export const PIPE_MOVES = { review: ['interviewing', 'passed'], interviewing: ['offer', 'passed'], offer: ['hired', 'passed'], hired: [], passed: [] };
const PENDING_COL = { Interviewing: 'interviewing', Offer: 'offer', Placed: 'hired', Declined: 'passed' };
export function pipeCol(c) {
  if (c.pending_stage && PENDING_COL[c.pending_stage]) return PENDING_COL[c.pending_stage];
  const l = clientStatus(c).label;
  return l === 'Awaiting your review' ? 'review' : l === 'Interview requested' || l === 'Interviewing' ? 'interviewing' : l === 'Offer stage' ? 'offer' : l === 'Hired' ? 'hired' : l === 'Passed' ? 'passed' : 'review';
}
export function pipelinePage({ client, email, jobs, cands, jobId, flash, error }) {
  const jobMap = new Map(jobs.map((j) => [j.id, j]));
  const list = cands.filter((c) => !jobId || c.job_id === jobId);
  const cols = PIPE_COLS.map((col) => ({ ...col, items: list.filter((c) => pipeCol(c) === col.key) }));
  const label = Object.fromEntries(PIPE_COLS.map((c) => [c.key, c.label]));
  const card = (c, col) => {
    const moves = PIPE_MOVES[col] || [];
    const j = jobMap.get(c.job_id);
    const st = clientStatus(c);
    const note = c.pending_stage ? pill({ label: 'Waiting on recruiter', tone: 'info' }) : st.label === 'Interview requested' ? pill({ label: 'Requested', tone: 'info' }) : c.stage === 'Interviewing' && c.client_decision === 'next_round' ? pill({ label: `Round ${(c.rounds || 1) + 1} requested`, tone: 'info' }) : '';
    return `<div class="kc" data-id="${esc(c.submittal_id)}" data-col="${col}" data-name="${esc(c.name)}"${moves.length && !c.pending_stage ? ' draggable="true"' : ''}>
<a class="n" href="/portal/candidates/${encodeURIComponent(c.submittal_id)}">${esc(c.name)}</a>${c.client_rating ? ` <span style="margin-left:4px">${stars(c.client_rating)}</span>` : ''}
<div class="s">${esc(c.title || '')}${!jobId && j ? `<br>${esc(j.title)}` : ''}</div>${note ? `<div style="margin-top:6px">${note}</div>` : ''}
${c.stage === 'Interviewing' && !c.pending_stage && !['next_round', 'pass'].includes(c.client_decision) ? `${c.rounds ? `<div class="s" style="margin-top:6px">Round ${c.rounds} interview</div>` : ''}<a class="btn quiet" style="margin-top:6px;display:inline-block;padding:6px 10px;font-size:13px" href="/portal/candidates/${encodeURIComponent(c.submittal_id)}#next-round">Move to round ${(c.rounds || 1) + 1} →</a>` : ''}
${moves.length && !c.pending_stage ? `<select class="mv" aria-label="Move ${esc(c.name)}"><option value="">Move to…</option>${moves.map((m) => `<option value="${m}">${label[m]}</option>`).join('')}</select>` : ''}</div>`;
  };
  return page({
    title: 'Candidate Pipeline', client, email, active: 'pipeline',
    body: `${flash ? `<div class="note">${esc(flash)}</div>` : ''}${error ? `<div class="err">${esc(error)}</div>` : ''}
<div class="row" style="margin-bottom:6px"><h1 style="margin:0">Candidate Pipeline</h1><span class="spacer"></span>
<form method="get" action="/portal/pipeline" class="row" style="gap:8px"><label for="jf" class="s" style="margin:0;font-weight:500">Role</label><select id="jf" name="job" onchange="this.form.submit()" style="width:auto">
<option value="">All open roles</option>${jobs.map((j) => `<option value="${esc(j.id)}"${j.id === jobId ? ' selected' : ''}>${esc(j.title)}</option>`).join('')}</select><noscript><button class="btn quiet" type="submit">Show</button></noscript></form></div>
<p class="s" style="margin-top:0">Drag a candidate to a new stage, or use "Move to…". Nothing changes until you review and confirm. Offers and hires are finalized with your recruiter. For another interview round, click "Move to round" on the candidate and pick times.</p>
<div class="board" id="board">${cols.map((col) => `<div class="col" data-col="${col.key}"><h3>${col.label} <span class="s">${col.items.length}</span></h3>${col.items.map((c) => card(c, col.key)).join('') || '<div class="s" style="padding:4px 6px">None</div>'}</div>`).join('')}</div>
<form method="post" action="/portal/pipeline" id="tray" class="tray" hidden><input type="hidden" name="job" value="${esc(jobId || '')}">
<strong id="trayTitle">Review your changes</strong><ul id="trayList" style="padding-left:18px;margin:8px 0"></ul>
<div class="row"><button class="btn" type="submit">Confirm changes</button><button class="btn quiet" type="button" id="trayCancel">Discard</button><span class="s">Your recruiter is notified when you confirm.</span></div></form>
<script>(function(){
var MOVES=${JSON.stringify(PIPE_MOVES)},LABEL=${JSON.stringify(label)},REASONS=${JSON.stringify(PASS_REASONS)};
var board=document.getElementById('board'),tray=document.getElementById('tray'),list=document.getElementById('trayList');var pend={};var drag=null;
function col(k){return board.querySelector('.col[data-col="'+k+'"]')}
function render(){var ids=Object.keys(pend);tray.hidden=!ids.length;list.innerHTML='';
 ids.forEach(function(id){var p=pend[id];var li=document.createElement('li');li.textContent=p.name+': '+LABEL[p.from]+' → '+LABEL[p.to];
  var h=document.createElement('input');h.type='hidden';h.name='move';h.value=id+'|'+p.to;li.appendChild(h);
  if(p.to==='passed'){var sel=document.createElement('select');sel.name='reason_'+id;sel.required=true;sel.innerHTML='<option value="">Reason…</option>'+REASONS.map(function(r){return '<option'+(p.reason===r?' selected':'')+'>'+r+'</option>'}).join('');sel.onchange=function(){p.reason=sel.value};li.appendChild(sel)}
  var x=document.createElement('button');x.type='button';x.className='linkbtn s';x.style.marginLeft='8px';x.textContent='Undo';x.onclick=function(){undo(id)};li.appendChild(x);list.appendChild(li)});
 document.getElementById('trayTitle').textContent=ids.length===1?'Review your change':'Review your '+ids.length+' changes'}
function move(el,to){var id=el.dataset.id;var from=pend[id]?pend[id].from:el.dataset.col;if(to===from){undo(id);return}
 if((MOVES[from]||[]).indexOf(to)<0)return;pend[id]={from:from,to:to,name:el.dataset.name,el:el};el.classList.add('moved');col(to).appendChild(el);var s=el.querySelector('select.mv');if(s)s.value='';render()}
function undo(id){var p=pend[id];if(!p)return;p.el.classList.remove('moved');col(p.from).appendChild(p.el);delete pend[id];render()}
board.addEventListener('change',function(e){if(e.target.classList.contains('mv')&&e.target.value)move(e.target.closest('.kc'),e.target.value)});
board.addEventListener('dragstart',function(e){var k=e.target.closest&&e.target.closest('.kc');if(!k)return;drag=k;try{e.dataTransfer.setData('text/plain',k.dataset.id)}catch(_){}var from=pend[k.dataset.id]?pend[k.dataset.id].from:k.dataset.col;
 board.querySelectorAll('.col').forEach(function(c){var ok=(MOVES[from]||[]).indexOf(c.dataset.col)>=0||c.dataset.col===from;c.classList.add(ok?'can':'no')})});
board.addEventListener('dragend',function(){drag=null;board.querySelectorAll('.col').forEach(function(c){c.classList.remove('can','no','over')})});
board.addEventListener('dragover',function(e){var c=e.target.closest&&e.target.closest('.col');if(!c||!drag||!c.classList.contains('can'))return;e.preventDefault();board.querySelectorAll('.col.over').forEach(function(x){x!==c&&x.classList.remove('over')});c.classList.add('over')});
board.addEventListener('drop',function(e){var c=e.target.closest&&e.target.closest('.col');if(!c||!drag)return;e.preventDefault();var k=drag;drag=null;move(k,c.dataset.col);board.querySelectorAll('.col').forEach(function(x){x.classList.remove('can','no','over')})});
document.getElementById('trayCancel').onclick=function(){Object.keys(pend).forEach(undo)};
window.addEventListener('beforeunload',function(e){if(Object.keys(pend).length&&!tray.dataset.sending){e.preventDefault();e.returnValue=''}});
tray.addEventListener('submit',function(){tray.dataset.sending='1'});
})();</script>`,
  });
}

// ---- Document Center
const DOC_ORDER = [['Fee agreement', 'Your signed fee agreement'], ['Invoice', 'Invoices'], ['Guarantee terms', 'Guarantee terms'], ['Other', 'Other documents']];
const kb = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
export function documentsPage({ client, email, docs }) {
  const ext = (d) => (String(d.name || '').split('.').pop() || 'file').slice(0, 4).toUpperCase();
  const row = (d) => `<div class="doc"><span class="ic">${esc(ext(d))}</span><span class="grow" style="flex:1"><a href="/portal/documents/${encodeURIComponent(d.id)}" style="font-weight:600;text-decoration:none">${esc(d.label || d.name)}</a><br><span class="s">${d.label ? esc(d.name) + ' · ' : ''}${esc(kb(d.size || 0))} · Added ${esc(fmtDate(d.created_at))}</span></span><a class="btn quiet" href="/portal/documents/${encodeURIComponent(d.id)}" style="padding:7px 14px;font-size:14px">Download</a></div>`;
  return page({
    title: 'Document Center', client, email, active: 'docs',
    body: `<h1>Document Center</h1><p class="s" style="margin-top:0">Your agreement, invoices and guarantee terms with ExigentHR, in one place.</p>
${DOC_ORDER.map(([cat, title]) => { const ds = docs.filter((d) => d.category === cat); if (!ds.length && cat === 'Other') return ''; return `<div class="card"><h2>${title}</h2>${ds.length ? ds.map(row).join('') : `<div class="empty">${cat === 'Invoice' ? 'No invoices yet.' : 'Nothing here yet. Ask your recruiter if you need a copy.'}</div>`}</div>`; }).join('')}`,
  });
}

// ---- My Calendar
function ymd(d) { return d.toISOString().slice(0, 10); }
function addD(s, n) { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return ymd(d); }
// Visible range for a calendar view: week runs Sunday to Saturday; month shows the full weeks around it.
export function calRange(view, anchor) {
  const a = new Date(anchor + 'T12:00:00Z');
  if (view === 'week') { const s = addD(anchor, -a.getUTCDay()); return { start: s, end: addD(s, 7) }; }
  const first = anchor.slice(0, 8) + '01';
  const f = new Date(first + 'T12:00:00Z');
  const s = addD(first, -f.getUTCDay());
  const next = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, 1, 12));
  const last = addD(ymd(next), -1);
  const e = addD(last, 7 - new Date(last + 'T12:00:00Z').getUTCDay());
  return { start: s, end: e, first, last };
}
export function calendarPage({ client, email, events, requests, bookingUrl, flash, error, today, view = 'list', anchor }) {
  anchor = anchor || today;
  const days = new Map();
  for (const e of events) { const d = e.start_at.slice(0, 10); if (!days.has(d)) days.set(d, []); days.get(d).push(e); }
  const dayLabel = (d) => { const dt = new Date(d + 'T12:00:00Z'); const t = new Date(today + 'T12:00:00Z'); const diff = Math.round((dt - t) / 86400000); const base = dt.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' }); return diff === 0 ? 'Today · ' + base : diff === 1 ? 'Tomorrow · ' + base : base; };
  const time = (v) => new Date(v + ':00Z').toLocaleTimeString('en-US', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' });
  const tzA = (tz) => TZ_ABBR[tz] || tz || 'ET';
  const ev = (e) => `<div class="ev"><div class="tm">${esc(time(e.start_at))}${e.end_at ? `<div class="s" style="font-weight:400">to ${esc(time(e.end_at))}</div>` : ''}<div class="s" style="font-weight:400">${esc(tzA(e.tz))}</div></div>
<div style="flex:1"><div class="k" style="color:${e.kind === 'interview' ? 'var(--navy)' : 'var(--green-d)'}">${e.kind === 'interview' ? 'Interview' : 'Meeting with ExigentHR'}</div><div style="font-weight:600">${esc(e.title || '')}</div>
<div class="s">${esc([e.with_text, e.location].filter(Boolean).join(' · '))}</div>
<div style="margin-top:4px">${e.submittal_id ? `<a href="/portal/candidates/${encodeURIComponent(e.submittal_id)}" class="s">Candidate profile</a> · ` : ''}<a href="/portal/calendar/${encodeURIComponent(e.id)}.ics" class="s">Add to my calendar</a></div></div></div>`;
  return page({
    title: 'My Calendar', client, email, active: 'calendar',
    body: `${flash ? `<div class="note">${esc(flash)}</div>` : ''}${error ? `<div class="err">${esc(error)}</div>` : ''}<h1>My Calendar</h1>
${calViewSwitch(view, anchor, today)}${view === 'list' ? '' : `<div class="card" style="padding:14px">${calGrid(view, anchor, today, events, time, tzA)}</div>`}
<div class="grid two"><div>
${view === 'list' ? `<div class="card"><h2>Coming up</h2>${days.size ? [...days.entries()].map(([d, es]) => `<div class="cal-day"><div class="s" style="font-weight:700;color:var(--ink)">${esc(dayLabel(d))}</div>${es.map(ev).join('')}</div>`).join('') : '<div class="empty">Nothing scheduled yet. Interviews your recruiter sets up and meetings with ExigentHR show up here.</div>'}</div>` : ''}
${requests.length ? `<div class="card"><h2>Interviews being scheduled</h2><p class="s" style="margin-top:0">You asked to interview these candidates. Your recruiter is confirming times.</p><ul class="list">${requests.map((r) => `<li><a class="item" href="/portal/candidates/${encodeURIComponent(r.submittal_id)}"><span class="grow"><span class="t">${esc(r.name)}</span><br><span class="s">${r.times && r.times.length ? 'You offered: ' + esc(r.times.join('; ')) : 'No times offered yet'}</span></span></a></li>`).join('')}</ul></div>` : ''}
</div><div>
<div class="card"><h2>Meet with ExigentHR</h2><p class="s" style="margin-top:0">Kickoff a new search, talk through candidates or review an offer.</p>
${bookingUrl ? `<a class="btn" href="${esc(bookingUrl)}" target="_blank" rel="noopener" style="width:100%;text-align:center">Book a time</a><p class="s" style="text-align:center;margin:10px 0 0">Or suggest times below.</p>` : ''}
<form method="post" action="/portal/calendar/request"><input type="hidden" name="tz" class="tzf" value="America/New_York">
<label for="topic">What would you like to discuss?</label><input id="topic" name="topic" maxlength="200" required placeholder="e.g. Kickoff for a Purchasing Manager search">
${[1, 2].map((i) => `<label for="ms${i}">Time option ${i}${i > 1 ? ' (optional)' : ''}</label><input id="ms${i}" name="slot" type="datetime-local" step="900"${i === 1 ? ' required' : ''}>`).join('')}
<div class="s tzl" style="margin-top:4px">Times are in Eastern Time.</div>
<div style="margin-top:12px"><button class="btn ${bookingUrl ? 'quiet' : ''}" type="submit">Request a meeting</button></div></form></div>
<div class="card"><h2 style="font-size:17px">Good to know</h2><p class="s" style="margin:0">Times show in the time zone they were scheduled in. Use "Add to my calendar" to save any event to Outlook or Google Calendar.</p></div>
</div></div>
<script>(function(){try{var z=Intl.DateTimeFormat().resolvedOptions().timeZone;if(!z)return;document.querySelectorAll('.tzf').forEach(function(e){e.value=z});var n=new Date().toLocaleTimeString('en-US',{timeZoneName:'short'}).split(' ').pop();document.querySelectorAll('.tzl').forEach(function(e){e.textContent='Times are in your time zone ('+n+').'})}catch(e){}})();</script>`,
  });
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function calViewSwitch(view, anchor, today) {
  const href = (v, a) => `/portal/calendar?view=${v}${a && a !== today ? '&d=' + a : ''}`;
  const seg = `<div class="seg" role="group" aria-label="Calendar view">${[['list', 'List'], ['week', 'Week'], ['month', 'Month']].map(([k, l]) => `<a href="${href(k, k === 'list' ? '' : anchor)}" class="${view === k ? 'on' : ''}"${view === k ? ' aria-current="true"' : ''}>${l}</a>`).join('')}</div>`;
  if (view === 'list') return `<div class="calbar">${seg}</div>`;
  const r = calRange(view, anchor);
  let prev, next, title;
  if (view === 'week') {
    prev = addD(r.start, -7); next = addD(r.start, 7);
    const s = new Date(r.start + 'T12:00:00Z'), e = new Date(addD(r.end, -1) + 'T12:00:00Z');
    title = `${MONTHS[s.getUTCMonth()].slice(0, 3)} ${s.getUTCDate()} – ${s.getUTCMonth() === e.getUTCMonth() ? '' : MONTHS[e.getUTCMonth()].slice(0, 3) + ' '}${e.getUTCDate()}, ${e.getUTCFullYear()}`;
  } else {
    const f = new Date(r.first + 'T12:00:00Z');
    prev = ymd(new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() - 1, 1, 12)));
    next = ymd(new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, 1, 12)));
    title = `${MONTHS[f.getUTCMonth()]} ${f.getUTCFullYear()}`;
  }
  return `<div class="calbar">${seg}<span class="calnav"><a href="${href(view, prev)}" aria-label="Previous ${view}">‹</a><a href="${href(view, today)}">Today</a><a href="${href(view, next)}" aria-label="Next ${view}">›</a></span><span class="ttl">${esc(title)}</span></div>`;
}
function calGrid(view, anchor, today, events, time, tzA) {
  const r = calRange(view, anchor);
  const byDay = new Map();
  for (const e of events) { const d = e.start_at.slice(0, 10); if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(e); }
  const chip = (e) => { const href = e.submittal_id ? `/portal/candidates/${encodeURIComponent(e.submittal_id)}` : `/portal/calendar/${encodeURIComponent(e.id)}.ics`;
    const tip = `${time(e.start_at)} ${tzA(e.tz)} · ${e.kind === 'interview' ? 'Interview' : 'Meeting with ExigentHR'} · ${e.title || ''}${e.with_text ? ' · ' + e.with_text : ''}`;
    return `<a class="chip ${e.kind === 'interview' ? 'iv' : 'mt'}" href="${href}" title="${esc(tip)}"><strong>${esc(time(e.start_at).replace(':00', '').replace(' ', '').toLowerCase())}</strong> ${esc(e.title || '')}</a>`; };
  const days = []; for (let d = r.start; d < r.end; d = addD(d, 1)) days.push(d);
  const legend = '<div class="legend"><span><i style="background:#e6ecf5;border:1px solid var(--navy)"></i>Interview</span><span><i style="background:#e3f4ea;border:1px solid var(--green-d)"></i>Meeting with ExigentHR</span></div>';
  const empty = events.length ? '' : `<div class="s" style="margin-top:8px">Nothing scheduled this ${view}.</div>`;
  if (view === 'week') {
    return `<div class="wgrid">${days.map((d) => { const dt = new Date(d + 'T12:00:00Z'); const es = byDay.get(d) || [];
      return `<div class="wcol${d === today ? ' today' : ''}"><div class="wh">${dt.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short' })} ${dt.getUTCMonth() + 1}/${dt.getUTCDate()}</div>${es.map((e) => `${chip(e)}<div class="s" style="margin:-1px 0 6px 6px;font-size:12px">${esc([tzA(e.tz), e.with_text].filter(Boolean).join(' · '))}</div>`).join('') || '<div class="s" style="font-size:12px">—</div>'}</div>`; }).join('')}</div>${legend}${empty}`;
  }
  const mon = anchor.slice(0, 7);
  return `<div class="mgrid">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((x) => `<div class="dh">${x}</div>`).join('')}${days.map((d) => { const es = byDay.get(d) || [];
    return `<div class="mcell${d.slice(0, 7) !== mon ? ' out' : ''}${d === today ? ' today' : ''}"><div class="dn">${+d.slice(8)}</div>${es.slice(0, 3).map(chip).join('')}${es.length > 3 ? `<a class="s" style="font-size:11px;margin-left:4px" href="/portal/calendar?view=week&d=${d}">+${es.length - 3} more</a>` : ''}</div>`; }).join('')}</div>${legend}${empty}`;
}
