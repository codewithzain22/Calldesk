# CallDesk

An offline-first CRM for cold calling, leads, projects, payments, invoices and a small team.
Works in Chrome, Edge and other Chromium browsers, on PC and phone. Installable as an app.

## Run it on your PC
Needs Node.js 20 or newer (nodejs.org, the LTS version).
```
npm install
npm run dev        # work on it, opens at http://localhost:5173
npm run build      # make the real version
npm run preview    # try the real version, offline mode works here
npm test           # automatic tests
```
The `.env` file holds your Supabase URL and publishable key. Copy `.env.example` to make one.

## What is in it
| Area | What it does |
|---|---|
| Leads and calls | Business and customer details, call log, outcomes, follow-ups |
| Reminders | Pop-ups while the app is open, optional notifications, meetings, WhatsApp messages |
| Projects and payments | Price, 20% advance, final payment, delivery locked until fully paid |
| Invoices | PDF with all payments received, one-click send on WhatsApp |
| Login and roles | Admin, Manager, Member. One device at a time. Rules enforced on the server |
| Sync | Works offline, queues changes, sends them when online, no duplicates, conflict review |
| Team | Add members, assign work, Verified/Unverified, monthly pay, payments made |
| Member dashboard | Each member sees only their own work and pay |
| Backup | One-file backup and restore |
| Import and export | Leads from CSV, export leads, calls, projects and payments to CSV |
| Security check | Asks the live server what each login can reach |

## Folders
```
src/            the app (pages, components, sync, auth, team, lib)
supabase/       setup.sql, stage7.sql, functions/admin-users
tests/          automatic tests (npm test)
docs/           DEPLOY.md, TESTING.md, setup guides for Stages 6 and 7
public/         icons, hosting config (_redirects, _headers), sw-extra.js
vercel.json     hosting config (only used by Vercel)
```

## Guides
- docs/DEPLOY.md: put it online for free, install on phones
- docs/TESTING.md: how to test every part
- docs/SETUP-STAGE6.md and SETUP-STAGE7.md: Supabase setup (already done once)

## Known limitations
- **Team pages need internet.** Adding members, assigning work, verifying work and recording team pay talk to the server directly. A member can read their last loaded work offline, but cannot mark it submitted offline.
- **No alerts when the app is fully closed.** Reminders appear while CallDesk is open or in the background. Closed-app alerts need a push service.
- **WhatsApp:** invoices attach through the phone's share sheet when the browser allows it. Otherwise the PDF downloads and WhatsApp opens with the message ready. Fully automatic sending needs WhatsApp's paid business API.
- **Invoice numbers** are counted per device. Two devices creating invoices at the same time while offline could use the same number. Rare, because accounts use one device by default.
- **Device clocks** decide which edit is "newest" in a conflict. A device with a wrong clock can win by mistake. Payments, projects and invoices are never decided by the clock: you choose.
- **CSV only.** Excel files must be saved as CSV first. PDFs and CSV use basic English letters. Urdu text may not show in PDFs.
- **Currency:** USD and PKR on leads, projects and invoices. Team pay is PKR only.
- **Single-device sign-out** is noticed within about 30 seconds on the old device. The server blocks its data access immediately.
- **Backups:** team login accounts are not in the backup file. Supabase keeps those. The free Supabase plan makes no automatic backups, so back up weekly.
- **Free Supabase** pauses after about a week with no activity. Daily use prevents it.
- **No Content Security Policy** header yet. Basic security headers are set.
- Not tested on a live Supabase by the author of this code. Run docs/TESTING.md, sections 2 to 4, after you deploy.

## Ideas for later
- Push notifications when the app is closed, and WhatsApp business API for automatic messages
- Offline queue for team actions (submit work, assign work)
- Excel (.xlsx) import
- Charts and monthly reports (calls made, conversion, income)
- Activity log (who changed what)
- Two-step login for the admin
- Content Security Policy and automatic daily backups to cloud storage
- Urdu language and right-to-left layout 
