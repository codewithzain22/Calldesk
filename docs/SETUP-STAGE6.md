# Stage 6 setup (do this once)

## A. Supabase (about 5 minutes)
1. Open your project at supabase.com, then **SQL Editor**, then **New query**.
2. Open `supabase/setup.sql` from this folder, copy everything, paste it, click **Run**.
   It should say "Success". It is safe to run twice.
3. Go to **Authentication**, then **Users**, then **Add user**, then **Create new user**.
   - Email: zain7560zain@gmail.com
   - Password: a strong one you do not use anywhere else
   - Tick **Auto Confirm User**
4. Go to **Authentication**, then **Sign In / Providers** (or Settings) and turn **OFF**
   "Allow new users to sign up". This stops strangers making accounts.
5. Check: **Table Editor**, then **profiles**. Your email should be there with role **admin**.

## B. The app
1. Replace your project files with this folder (keep your `node_modules`).
2. Run `npm install` once (new package: Supabase).
3. Run `npm run dev` and open the address it prints.
4. Sign in with the email and password from step A3.

The `.env` file already has your project URL and publishable key. Never put the
secret / service_role key anywhere in this project.
