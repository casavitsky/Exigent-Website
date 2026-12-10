# Client portal (branch `client-portal`)

Adds **exigenthr.com/portal**, a sign-in area where recruiting clients:

- see their open roles and every candidate submitted to them
- read your write-up and download the resume
- **Request interview** or **Pass** with one click (with an optional note)
- leave comments on candidates
- **Request a new role** with a short form

Clients sign in with an emailed one-time link. There are no passwords. Only email addresses you turn on in the
Recruiting Desk can sign in, and each client sees only its own roles and candidates. Every client action emails
`NOTIFY_EMAIL` right away and is pulled into the Recruiting Desk as a note plus a follow-up.

Code: `src/portal/` (`index.js` routes and sign-in, `views.js` pages, `mcp.js` the desk connector, `db.js` storage).
Storage is Cloudflare D1. Tables are created automatically on first use.

## One-time setup

1. **Create the database**: Cloudflare dashboard > Storage & Databases > D1 > Create > name it `exigenthr-portal`.
   Its ID goes in `wrangler.jsonc` (done: 2989613d-61f5-4dae-bb68-7363655dab66).
2. **Sync secret**: Workers & Pages > exigent-website > Settings > Variables and Secrets > add a **Secret** named
   `PORTAL_SYNC_SECRET` holding a long random string of at least 32 characters. Treat it like a password: anyone
   with the connector URL can change portal data.
3. **Email**: the portal sends from `portal@send.exigenthr.com` with the same `RESEND_API_KEY` as the careers form,
   so nothing new is needed if `send.exigenthr.com` is already verified in Resend. To use another address, add a
   variable `PORTAL_FROM_EMAIL`.
4. **Merge** this branch into `main`. Cloudflare rebuilds the site.
5. **Connect the desk**: claude.ai > Settings > Connectors > Add custom connector
   - Name: `ExigentHR Portal` (exactly this; the desk looks for this name)
   - URL: `https://exigenthr.com/portal/mcp/<PORTAL_SYNC_SECRET>`
6. In the Recruiting Desk, open a client > **Client portal** > **Set up portal access**, tick who can sign in,
   then **Sync now**. Allow the connector when claude.ai asks.

## Day to day

- **Sync needs two clicks**: the first click shows what will be sent and arms the button for 10 seconds. Click
  **Confirm sync** to send. Turning a client off also needs a second click. Nothing is sent to clients automatically.
- Candidates missing a write-up or resume are listed on the client's portal panel before you sync.
- **Website resumes**: `/api/apply` also keeps a copy of the resume (up to about 1.9 MB) for 90 days and adds a
  `Resume ID` line to the notification email. When you convert that applicant in the desk, the resume is attached
  to the candidate automatically through the connector's `get_web_resume` tool.

- **Sync now** on a client page publishes that client's job orders and every submittal at **Submitted** or later,
  with the candidate's resume (up to about 1.9 MB). **Shortlisted** never leaves the desk.
- What the client reads for a candidate is the **Client portal write-up** on the submittal, or the candidate's
  summary if that's empty. The internal job order description is **not** shared.
- The desk checks for client activity every 5 minutes while it's open, and the **Check client activity** button
  checks right away. Interview requests move the submittal to Interviewing, passes move it to Declined, and new role
  requests become job orders. Each one also adds a follow-up and marks the client as needing a sync.
- **Turn off** on the client page signs out all of that client's contacts and hides the client.

## Linking from PrismHR

PrismHR admin: Back Office > System Parameters > Actions > SSO Services. Add an **Outbound / External** service
pointing at `https://exigenthr.com/portal`. Clients still sign in with their emailed link on the first visit.
After that, the sign-in lasts 30 days on that browser.

## Local testing

Create a `.dev.vars` file holding `PORTAL_SYNC_SECRET=<anything 24+ chars>` and `PORTAL_DEV_LOG_LINKS=yes`, then
run `npx wrangler dev --local`. Sign-in links are printed to the console instead of emailed, on localhost only.

## Passwords

A client's first sign-in is always the emailed link. Right after it, the portal asks them to set a password (they can skip). From then on they sign in with email and password on /portal and stay signed in on that device for 30 days. "Email me a sign-in link" stays on the sign-in page for first-timers and forgotten passwords. Passwords are stored as salted PBKDF2 hashes in D1 (`passwords` table). Changing a password signs out other devices. Turning a client's access off blocks password sign-in too. Password attempts are limited to 6 per email and 20 per IP every 15 minutes.

The Recruiting Desk checks for client actions every minute while it is open.

## New-candidate emails, interview times, pass reasons, comparison

- **New-candidate emails**: after a confirmed sync, the desk calls `send_candidate_alerts` with the candidates that sync added. Each active contact gets one email per sync listing the new candidates by role (current title and location, no names), with a button to the role. A candidate is only announced once (`alerts` table). Turn it off per client with the checkbox on the client's portal panel.
- **Interview requests** offer up to three times (in the client's own time zone) plus your booking link, which the desk sends from your outreach settings.
- **Passing** requires a reason (compensation, experience, industry, location, fit, role filled, other). The desk records it on the submittal.
- **Compare side by side** on each role with two or more candidates.

## Side menu: Overview, Open Jobs, Candidate Pipeline, Document Center, My Calendar

- **Candidate Pipeline** (/portal/pipeline): columns To review, Interviewing, Offer, Hired, Passed. Clients drag cards (or use "Move to…"); nothing saves until they press **Confirm changes**. Allowed moves: To review → Interviewing or Passed; Interviewing → Offer or Passed; Offer → Hired or Passed. Passing needs a reason. Interview and pass requests apply in the desk automatically. Moves to Offer and Hired show "Waiting on recruiter" and create a desk follow-up; they only take effect when you change the stage in the desk and sync.
- **Document Center** (/portal/documents): fee agreement, invoices, guarantee terms, other. Upload from the client's portal panel in the desk (two clicks). Up to 1.9 MB per file.
- **My Calendar** (/portal/calendar): scheduled interviews from the desk (Scheduled, today or later) and Outlook meetings that include the client's contacts (next 60 days), refreshed on every sync. "Add to my calendar" downloads an .ics. Clients can book with your booking link or request a meeting (comes in as a desk follow-up).
- **Ratings**: clients rate candidates 1–5 stars on the profile; it shows on the pipeline, job lists and compare, and is saved on the submittal in the desk.
