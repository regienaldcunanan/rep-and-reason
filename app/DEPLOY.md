# Deploy to Vercel (HTTPS, installable on a phone)

Vercel only serves the app files. Your workouts, meals and settings stay in the
browser on each device and are never uploaded.

## Option A: command line (recommended)

1. Open a terminal in this `app/` folder and check the build works:
   ```
   npm install
   npm run build
   ```
2. Install the Vercel CLI and log in (a browser window opens):
   ```
   npm i -g vercel
   vercel login
   ```
3. Deploy a preview, answering the prompts:
   - Set up and deploy? **Y**
   - Link to existing project? **N**
   - Project name: anything, e.g. `fitness-tracker`
   - Directory: **./**
   - Override settings? **N** (Vercel detects Vite: build `npm run build`, output `dist`)
   ```
   vercel
   ```
4. When the preview looks right, publish it to production:
   ```
   vercel --prod
   ```
5. Vercel prints the HTTPS address, e.g. `https://fitness-tracker.vercel.app`.

## Option B: dashboard (no CLI)

1. Put the `app/` folder in a GitHub repository (do not commit `node_modules` or `dist`; `.gitignore` already skips them).
2. On vercel.com choose **Add New > Project** and import the repository.
3. Framework preset: **Vite**. Root directory: the folder holding `package.json`. Build command `npm run build`, output `dist`.
4. Click **Deploy**.

## Install on the phone

1. Open the Vercel address on the phone. Stay online until the page has loaded once, so it can cache for offline use.
2. **iPhone (Safari):** Share > **Add to Home Screen**.
   **Android (Chrome):** menu > **Install app**.
3. Open it from the home-screen icon.

## Things to know

- **Public link:** anyone with the address can open the app, but they only see their own empty data.
  To restrict it, turn on Vercel's Deployment Protection (Project > Settings), though a protected link won't install cleanly on the phone.
- **Your data is per device and per address.** The installed app, the browser tab and `localhost` each hold separate data.
  Move data between them with Profile > Your data > Export backup, then Restore.
- **Updates:** run `vercel --prod` again. The installed app picks up the new version the next time it opens online (it may need to be opened twice).
- **Back up before switching address or phone.** Clearing browser data erases everything.
