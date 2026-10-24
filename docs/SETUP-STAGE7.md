# Stage 7 setup (do this once, after Stage 6 works)

## 1. Database (2 minutes)
Supabase, SQL Editor, New query. Paste everything from `supabase/stage7.sql` and click Run.
It should say "Success". It is safe to run twice.

## 2. The app
Replace your project files with this folder (keep `node_modules`). No new packages, so no
`npm install` is needed. Run `npm run dev`.

## 3. Admin function (lets you add members and reset passwords from the app)
1. Supabase, **Edge Functions**, **Deploy a new function**, **Via Editor**.
2. Name it exactly: `admin-users`
3. Delete the sample code. Paste everything from `supabase/functions/admin-users/index.ts`. Click **Deploy**.
4. Open the function's settings and turn **OFF** "Verify JWT". The function checks the admin itself.
5. If adding a member says "The server key is missing":
   Supabase, Project Settings, API Keys, copy the **secret** key. Then Edge Functions, **Secrets**,
   add a secret named `ADMIN_SECRET_KEY` and paste the key there. Never paste it anywhere else.

No function? You can still add members by hand: Supabase, Authentication, Users, Add user
(tick Auto Confirm User). They appear in the Team page as members. Open them to set their name,
WhatsApp number and joining date.

## 4. Try it
1. Team, **Add member**. Send them the login on WhatsApp.
2. Open the member, **Assign work** with a pay amount.
3. Sign in as the member in a private window. They see only their work and pay.
4. Member taps **Mark as submitted**. You tap **Verified**. Their pay goes up.
5. Record a payment to them. Their "Owed now" goes down.
6. Settings, **Back up now**.
