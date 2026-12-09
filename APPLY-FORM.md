# Careers form (branch `apply-form`)

Replaces the mailto resume form on `/exigent-recruiting/` with a real form.

Flow: form -> `/api/apply` (Worker in `src/worker.js`) -> Turnstile check -> notification email with the
resume attached and the subject "Resume submission from exigenthr.com" -> the Recruiting Desk reads that
email from Outlook and files the applicant (the desk's Email button opens it, attachment included).
If the email cannot be sent, the applicant sees an error and is asked to try again or call.

## Setup before merging to main
1. **Turnstile**: Cloudflare > Turnstile > Add widget for `exigenthr.com`. Put the **site key** in
   `public/exigent-recruiting/index.html` (replace `1x00000000000000000000AA`, the always-pass test key).
2. **Resend**: create an account, add the domain `send.exigenthr.com` (a subdomain, so the main domain's
   SPF/DMARC records stay untouched), add the DNS records Resend shows (DNS only), create an API key.
3. **Worker settings** (Workers & Pages > exigenthr-site > Settings > Variables and Secrets):
   - Secret `RESEND_API_KEY`: the Resend key
   - Secret `TURNSTILE_SECRET`: the Turnstile secret key
   - Variable `NOTIFY_EMAIL`: the inbox that receives submissions
   - Variable `FROM_EMAIL` is set in `wrangler.jsonc`; change it if you use a different sending address.
4. Merge the branch, submit a real test, and confirm the email arrives and the desk shows the applicant.

Allowed files: PDF, DOC, DOCX, up to 5 MB. No storage (R2) is needed.
