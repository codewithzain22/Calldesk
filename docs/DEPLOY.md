# Putting CallDesk online (free) so your team can open it

Result: a link like `https://calldesk.pages.dev` that works on any phone or PC, with HTTPS.
You need no domain and no paid hosting. A custom domain can be added later.

## Which free host?
Use **Cloudflare Pages**. Its free plan allows business use and has unlimited bandwidth.
**Do not use Vercel's free (Hobby) plan.** Vercel only allows personal, non-commercial use on it,
and CallDesk is a tool for your business. Netlify's free plan also allows business use if you prefer it.
(Plan rules change. Check the host's pricing page before you start.)

## Step 1. Put the code on GitHub, privately
Easiest way, inside VS Code:
1. Install Git from git-scm.com (default options), then restart VS Code.
2. Create a free account at github.com.
3. In VS Code open the **Source Control** icon (left bar), then **Initialize Repository**.
4. Type a message such as `CallDesk 1.0`, click **Commit**.
5. Click **Publish Branch** (or **Publish to GitHub**), choose **Private repository**, name it `calldesk`.

Check on github.com that the repository shows a lock and "Private".
Your `.env` file is not uploaded. It is listed in `.gitignore` on purpose.

## Step 2. Create the site on Cloudflare Pages
1. Make a free account at dash.cloudflare.com.
2. Open **Workers & Pages**, then **Create**, then the **Pages** tab, then **Connect to Git**.
3. Allow GitHub access and pick the `calldesk` repository (private repositories work).
4. Build settings:
   - Framework preset: **Vite** (or None)
   - Build command: `npm run build`
   - Build output directory: `dist`
5. Open **Environment variables** and add these (Production):
   - `VITE_SUPABASE_URL` = your Supabase project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = your publishable key (starts with `sb_publishable_`)
   - `NODE_VERSION` = `20`
6. Click **Save and Deploy**. Wait 1 to 3 minutes. You get a link ending in `.pages.dev`.

Never add the secret or service_role key here. The app does not need it.

## Step 3. Tell Supabase the address
Supabase, **Authentication**, **URL Configuration**:
- Site URL = your `.pages.dev` link
- Add the same link under Redirect URLs, then Save.

## Step 4. Check it
1. Open the link on your PC. Sign in as admin.
2. Settings, then **Run security check**. Everything must say Pass.
3. Open the link on your phone and sign in.

## Step 5. Install it like an app
- **Windows, Chrome or Edge:** open the link, click the install icon at the right of the address bar, then Install.
- **Android, Chrome:** open the link, tap the three dots, then **Install app** (or **Add to Home screen**).
- Open it once with internet first. After that it also opens offline.

## Step 6. Give your team access
Team page, **Add member**, then send their login on WhatsApp together with the link.

## Updating the app later
Change the code, then in VS Code Source Control: Commit, then Sync/Push.
Cloudflare rebuilds by itself. People get the new version the next time they open the app.

## Optional extra protection
Cloudflare Access (free for small teams) can ask for an email code before the login page even loads.
Zero Trust, then Access, then Applications.

## Keep Supabase awake and backed up
- A free Supabase project is paused after about a week with no activity. Daily use keeps it awake.
  If it is ever paused, open the Supabase dashboard and click **Restore project**. Your data is kept.
- The free plan has no automatic backups. Use **Settings, Back up now** at least once a week.
