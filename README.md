# Westcoast Automobile, stage 1

## Setup (works from a phone using GitHub Codespaces)
1. Create an empty GitHub repo, open a Codespace, upload the zip and run `unzip westcoast-ai.zip && mv wc/* wc/.[!.]* . && rmdir wc`.
2. In Firebase: create a project and web app, enable Email/Password sign-in, create Firestore (production mode).
3. Paste `firestore.rules` into Firestore > Rules and publish. For photos, enable Storage and publish `storage.rules`.
4. Add yourself under Authentication, then create Firestore document `users/<your UID>` with `role` = `owner` (others: `sales`, `marketing`).
5. Copy `.env.example` to `.env` and fill it from the web app config. `VITE_WHATSAPP` is your number like 233XXXXXXXXX (blank hides the button).
6. Run `npm install && npm run build`, then commit (include package-lock.json).
7. In Vercel, import the repo, add the same variables, deploy. Add the domain under Settings > Domains and in Firebase Authorized domains.

`VITE_` values are visible to visitors. Never put AI, Meta or WhatsApp secrets in them.

## Stage 2
Republish `firestore.rules`. For AI drafting add `ANTHROPIC_API_KEY` (and optionally `AI_MODEL`) in Vercel only, never with a `VITE_` prefix. It runs on the deployed site, not `npm run dev`.

## Possible costs
Firebase Storage requires the pay-as-you-go Blaze plan. Vercel's free Hobby plan is for non-commercial use, so a business needs a paid plan. Domain, AI API usage and WhatsApp messages are also paid.

## Backup
Export CSV regularly as the owner. Full scheduled Firestore backups require Blaze.

## Test checklist
- Signed out: only Available vehicles show.
- Sales cannot change a price or mark Sold.
- Marketing sees no leads.
- The same phone number cannot be added twice.

## Stage 3
Republish `firestore.rules`. After deploying, add the site in Google Search Console and Bing Webmaster Tools, verify the domain and submit `/sitemap.xml`. Indexing and ranking are not guaranteed.

## Not built yet
WhatsApp inbox, social publishing, the other AI agents, automatic follow-up sending, campaigns, charts, video, photo removal, pagination.
