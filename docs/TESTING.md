# Testing CallDesk

## 1. Automatic tests (run any time you change code)
```
npm test
```
It checks 67 things: sync and retry without duplicates, offline queue, conflicts, pay maths,
backup and restore, CSV import and export, and the admin function's permission rules.
All files must say "passed".

## 2. Live security check (proves the server rules)
Settings, **Run security check**. Do it twice:
1. signed in as admin: every line must say Pass.
2. signed in as a team member (private window): every line must say Pass.
   This proves a member cannot read leads, payments, other people's work or pay, and cannot write business data.

## 3. Sign-in and accounts
- Wrong password shows "Wrong email or password".
- Turn a member's account off (Team, open member). They are signed out and cannot sign in.
- Sign in on a second device. The first device is signed out (within about 30 seconds).
- Settings, tick "Allow my account on 2 devices". Now both devices stay in.

## 4. Offline behaviour
1. Open the built app (`npm run build`, `npm run preview`) or the live link. Sign in once with internet.
2. DevTools, Network, set **Offline**. The badge turns amber.
3. Refresh. The app still opens.
4. Add a lead, log a call, record a payment, create an invoice PDF. All work.
5. Set the network back to **No throttling**. The badge says Syncing, then Online. The Settings page shows 0 waiting.
6. Open the app on another device. The changes are there.

## 5. Conflicts
1. On two devices (with 2 devices allowed) go offline.
2. Edit the same lead on both. Go online one by one. The newest edit stays and the older one is saved under Settings, Conflicts.
3. Edit the same payment on both. It waits for your decision.

## 6. Failures and recovery
- Switch the internet off during a sync. Nothing is lost, and it finishes when the internet returns.
- Back up now, delete a test lead, then Restore from file. The lead returns.
- Sign out while changes are waiting. The app warns you, and keeps the changes.

## 7. Team workflow
Add member, assign work, member marks it submitted, you mark it Verified.
Their "This month earned" and "Due to me now" go up. Record a payment and "Due" goes down.
Mark the work Unverified. Their earnings drop again.
