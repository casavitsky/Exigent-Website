# Careers form (branch `apply-form`)

Replaces the mailto resume form on `/exigent-recruiting/` with a real form.

Flow: form -> `/api/apply` (Worker in `src/worker.js`) -> Turnstile check -> resume saved to R2
-> notification email with subject "Resume submission from exigenthr.com" -> the Recruiting Desk
reads that email from Outlook and files the applicant. Every submission is also saved as JSON in R2
(`applications/`), so nothing is lost if email sending fails.

## Setup before merging to main
The Worker will not deploy until the R2 bucket exists, so do these first.

1. **R2 bucket**: Cloudflare > R2 > Create bucket named `exigenthr-resumes`.
2. **Turnstile**: Cloudflare > Turnstile > Add widget for `exigenthr.com`. Put the **site key** in
   `public/exigent-recruiting/index.html` (replace `1x00000000000000000000AA`, the always-pass test key).
3. **Resend**: create an account, add the domain `send.exigenthr.com` (a subdomain, so the main domain's
   SPF/DMARC records stay untouched), add the DNS records Resend shows (DNS only), create an API key.
4. **Worker settings** (Workers & Pages > exigenthr-site > Settings > Variables and Secrets):
   - Secret `RESEND_API_KEY`: the Resend key
   - Secret `TURNSTILE_SECRET`: the Turnstile secret key (test value `1x0000000000000000000000000000000AA`)
   - Secret `LINK_SECRET`: any long random string (signs resume download links)
   - Variable `NOTIFY_EMAIL`: the inbox that receives submissions
   - Variable `FROM_EMAIL` is set in `wrangler.jsonc`; change it if you use a different sending address.
5. Merge the branch. Test with a real submission and confirm the email arrives and the Recruiting Desk
   shows the applicant after "Check email now".

## Notes
- Resume links in the email are signed and need no login; anyone holding the link can download that one file.
- Allowed files: PDF, DOC, DOCX, up to 5 MB.
- The old mailto form for company inquiries is unchanged.
