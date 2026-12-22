# ExigentHR website (Cloudflare build)

Static site, no build step. Pages live in `public/`. Config is `wrangler.jsonc`.
Images and video live in `public/assets/` (logo, explainer video, video poster). Nothing loads from GoDaddy.

## Notes
- The contact forms (homepage and recruiting page) post to `/api/contact` (`src/contact.js`), which emails info@exigenthr.com. Recruiting inquiries also go to `NOTIFY_EMAIL`. They use the same Resend and Turnstile secrets as the careers form (see APPLY-FORM.md).

## Deploy
Cloudflare dashboard > Workers & Pages > Import a repository (GitHub). Every push to the main branch rebuilds the site.

## Cutover to exigenthr.com (nameservers move to Cloudflare)
1. Cloudflare > Add a domain > exigenthr.com > Free plan. Check the imported records against the list below.
2. GoDaddy > Nameservers > "I'll use my own nameservers" > enter the two Cloudflare nameservers. (DNSSEC is off at GoDaddy, so nothing to undo first.)
3. Once the zone is Active: Workers & Pages project > Custom domains > add `exigenthr.com` and `www.exigenthr.com`.
4. Test the site and send email both ways (Outlook to Gmail and back), then cancel the GoDaddy Website Builder plan. Keep Microsoft 365 and Proofpoint email security at GoDaddy.

### DNS records to keep (all DNS only / grey cloud)
| Name | Type | Value |
|---|---|---|
| @ | MX | mx1-usg2.ppe-hosted.com (priority 0) |
| @ | MX | mx2-usg2.ppe-hosted.com (priority 0) |
| @ | MX | mx3-usg2.ppe-hosted.com (priority 0) |
| @ | TXT | `v=spf1 include:_spf-usg2.ppe-hosted.com include:secureserver.net ~all` (must be exact: DMARC is p=reject) |
| @ | TXT | `NETORGFT20070252.onmicrosoft.com` |
| @ | TXT | `protonmail-verification=85d7671a5aadc852ae2dfa32f1bbcd356443fdfd` |
| _dmarc | TXT | `v=DMARC1; p=reject; adkim=r; aspf=r; rua=mailto:dmarc_rua@onsecureserver.net;` |
| autodiscover | CNAME | autodiscover.outlook.com |
| msoid | CNAME | clientconfig.microsoftonline-p.net |
| email | CNAME | emaildot.godaddy.com |
| lyncdiscover | CNAME | webdir.online.lync.com |
| sip | CNAME | sipdir.online.lync.com |
| _sip._tls | SRV | 100 1 443 sipdir.online.lync.com |
| _sipfederationtls._tcp | SRV | 100 1 5061 sipfed.online.lync.com |

Do not copy: the `@` A record ("WebsiteBuilder Site"), `www` CNAME (Cloudflare creates these with the custom domain), `_acme-challenge`, `_domainconnect`, NS, SOA.

`public/_redirects` already 301s the old `/payroll-&-benefits` URL.
