# Build your own copy

Follow these steps in order to get your own website, database and Android app. Everything runs on free plans. For the rules of this project's own live site, see [docs/SETUP.md](docs/SETUP.md).

| Step | Result |
|---|---|
| [1. Get the code](#1-get-the-code) | The tests pass on your computer |
| [2. Run the website locally](#2-run-the-website-locally) | The site works with made-up riders |
| [3. Create the database](#3-create-the-database) | Seven empty tables |
| [4. Put the website online](#4-put-the-website-online) | Your own web address |
| [5. Turn on Google sign-in](#5-turn-on-google-sign-in) | You can sign in and have a team |
| [6. Build the Android app](#6-build-the-android-app) | An APK to install |
| [7. Check that it all works](#7-check-that-it-all-works) | A rider appears on your map |

## What you need

- [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 24 or newer
- Free accounts on GitHub, Vercel, TiDB Cloud and Google Cloud
- An Android phone with Android 7 or newer

You do not need Android Studio or Java. GitHub builds the app. The map needs no account or key.

## 1. Get the code

Fork this repo on GitHub, so that you can deploy and build from your own copy. Keep the branch name `main`, because the website is only built from that branch. Then:

```bash
git clone https://github.com/YOUR-NAME/teamtracker.git
cd teamtracker
node --test "web/core/*.test.ts" "mobile/core/*.test.ts"
```

The last lines should say `fail 0`. The tests need nothing installed except Node.js.

## 2. Run the website locally

```bash
cd web
npm ci
npm run dev
```

Open http://localhost:3000 and choose **Sign in to the preview**. You see made-up riders, because no database is connected. Open http://localhost:3000/demo for the public demo. Press **Ctrl + C** to stop.

Before you put a change online, check it:

```bash
npm test
npm run typecheck
npm run build
```

## 3. Create the database

1. In [TiDB Cloud](https://tidbcloud.com), choose **Create Resource**, then **Starter**. Set the spending limit to $0 and check that the summary says **$0.00 maximum/month**.
2. Choose the region closest to your riders. This project uses AWS Singapore. If you choose another, change `sin1` in [web/vercel.json](web/vercel.json) to the [Vercel region](https://vercel.com/docs/regions) nearest to it.
3. Open **SQL Editor** and run:

   ```sql
   CREATE DATABASE teamtracker;
   USE teamtracker;
   ```

4. Paste everything from [web/db/schema.sql](web/db/schema.sql) and run it all with **Shift + Ctrl + Enter**.
5. Choose **Connect**, pick the `teamtracker` database and generate a password. Copy the connection string that starts with `mysql://`.

Leave the files in `web/db/upgrades` alone. They are only for databases made with an older version.

## 4. Put the website online

You need two secrets:

| Name | Value |
|---|---|
| `DATABASE_URL` | `mysql://USER:PASSWORD@HOST/teamtracker` |
| `SESSION_SECRET` | Random text of 32 characters or more |

On Windows, copy the TiDB connection string and run this in the project folder. It makes both, copies them and saves them in `.env`, which git ignores:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/make-secrets.ps1
```

On Mac or Linux, write `DATABASE_URL` yourself, leaving out the port number, and make the second with `openssl rand -hex 32`.

Never commit these secrets or paste them into a chat. Keep `SESSION_SECRET` the same afterwards, or every rider must join again.

Then, in [Vercel](https://vercel.com):

1. Choose **Add New**, then **Project**, and import your fork.
2. Set the root directory to `web`.
3. Under **Environment Variables**, paste both secrets into the first **Key** box.
4. Choose **Deploy**, and note your address, such as `https://your-project.vercel.app`.

The site opens now, but sign-in fails until the next step.

## 5. Turn on Google sign-in

1. In [Google Cloud](https://console.cloud.google.com), create a project and set up the **Google Auth Platform** with the audience **External**.
2. Create a client of type **Web application**. Under **Authorised JavaScript origins**, add your Vercel address, without a slash at the end.
3. Copy the client ID. In Vercel, add it as `GOOGLE_CLIENT_ID`. It is not a secret, and you do not need the client secret.
4. In Vercel, open **Deployments** and redeploy the newest one, so that it uses the new setting.
5. In Google, add your home page and your `/privacy` page under **Branding**. Then choose **Publish app** under **Audience**, or only test users can sign in.

Open your site and sign in. Your first sign-in makes a team for you.

## 6. Build the Android app

Change these in your copy first:

| File | Change |
|---|---|
| [mobile/app.config.js](mobile/app.config.js) | `package`, to a name of your own such as `com.yourname.teamtracker`. Do this before anyone installs the app, and do not change it later, or phones will treat it as a different app. |
| [NOTICE](NOTICE) | Nothing. Keep this file, because the license asks you to credit the original repo. You can add your own lines below it. |
| [web/app/get-app/page.tsx](web/app/get-app/page.tsx) | `REPO`, to your fork, so that your site offers your own APK |
| [web/app/privacy/page.tsx](web/app/privacy/page.tsx) | The link to the project page, to your fork. Read the rest, and change what is not true for you. |

Check the app on your computer. This uses no build minutes:

```bash
cd mobile
npm ci
npm test
npm run typecheck
npm run bundle
```

Commit and push your changes. Then:

1. In your fork on GitHub, open **Actions** and allow workflows if it asks.
2. Choose **Build APK**, then **Run workflow**.
3. Enter **your own website address**. The app sends its data there, so the default address is wrong for your copy.
4. Tick **Make it the main download**. Without it, the build is a test build with its own link, and `/get-app` does not show it.
5. Enter a reason and start it. A build takes about 7 minutes.
6. The APK appears under **Releases**, and on the `/get-app` page of your site within about 5 minutes.

The APK is signed with a template key that everyone using Expo shares. That is fine for a test or hackathon. Use your own key before a real release.

## 7. Check that it all works

1. On your site, open **Riders**, add a rider and choose **Send codes**.
2. On the phone, open `/get-app`, install the app and enter both codes.
3. Tap **Start duty** and allow precise location.
4. Within about a minute, the rider should appear on your map.
5. Lock the phone and travel for a few minutes. Then end duty and compare the route with the one you took.

## If something goes wrong

| What you see | What to do |
|---|---|
| A test fails with a syntax error | Run `node --version`. It must be 24 or newer. |
| **The server had a problem** | Check both secrets in Vercel and redeploy. The database name at the end of `DATABASE_URL` must be `teamtracker`. The exact error is in Vercel under **Logs**. |
| The Google button does not appear, or Google says the origin is not allowed | The address under **Authorised JavaScript origins** must match your site exactly. A change can take a few minutes. |
| **Google sign-in did not work** | `GOOGLE_CLIENT_ID` in Vercel must be the ID of your own client. Redeploy after changing it. |
| Vercel says the build was cancelled | This is normal when nothing in `web/` changed, or when the branch is not `main`. |
| The app says the codes are wrong | The APK may have been built with another website address. Build it again with yours. |
| The rider shows **No signal** | On the phone, open **Settings**, **Apps**, **Team Tracker**, **Battery** and choose **Unrestricted**. Check that location is on. |

More detail: [architecture](docs/ARCHITECTURE.md), [database](docs/DATABASE.md), [outside services and API](docs/EXTERNAL_SERVICES.md).
