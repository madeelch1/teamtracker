# Setup and build guide

For anyone who wants to run or rebuild the project. The live site is https://teamtracker-eosin.vercel.app.

## What you need

- Node.js 24 or newer
- Accounts: GitHub, Vercel and TiDB Cloud. The map needs no account.
- An Android phone (Android 7 or newer) for the rider app

No Android tools are needed on your computer. GitHub builds the APK.

## Run the tests

The core logic uses Node's built-in test runner, so there is nothing to install.

```bash
node --test "web/core/*.test.ts" "mobile/core/*.test.ts"
```

## Try the website without a database

```bash
cd web
npm ci
npm run dev
```

Open `http://localhost:3000`. With no `DATABASE_URL` set, it shows made-up riders in Karachi. The admin password for this preview is `preview`. The preview data never runs in production.

## Secrets

| Name | Where | What |
|---|---|---|
| `DATABASE_URL` | Vercel, local `.env` | TiDB connection string |
| `ADMIN_PASSWORD` | Vercel, local `.env` | Password for `/admin` |
| `SESSION_SECRET` | Vercel, local `.env` | Random text of 32 characters or more. It signs the admin session and scrambles codes, so changing it makes every rider join again. |

Each person enters their own. Never commit them, put them in the ledger or paste them into an AI chat.

## Database *(done for this project)*

1. In TiDB Cloud, choose **Create Resource**, then **Starter**. The page starts on a paid plan, so check that the summary says **$0.00 maximum/month**. Use MySQL Compatible, AWS, Singapore, and a spending limit of $0. (Done for this project: `teamtracker`.)
2. Open **SQL Editor** and run `CREATE DATABASE teamtracker;` then `USE teamtracker;`, followed by everything in [schema.sql](../web/db/schema.sql). **Shift + Ctrl + Enter** runs it all.
3. Add your team, with your own 6-character code: `INSERT INTO teams (id, name, code) VALUES (1, 'Your team name', 'YOURCODE');` Use letters and digits, without I, O, 0 and 1.
4. Click **Connect**, choose the `teamtracker` database and generate a password. `DATABASE_URL` looks like `mysql://USER:PASSWORD@HOST/teamtracker`.

## Website

1. In Vercel, import this repo with the root directory set to `web`. [vercel.json](../web/vercel.json) sets the Singapore region and skips builds when nothing in `web/` changed.
2. Add the three secrets. On Windows, copy the `mysql://` connection string from TiDB and run `powershell -ExecutionPolicy Bypass -File scripts/make-secrets.ps1`. It copies all three, ready to paste into the first **Key** box, and saves them in `.env`, which git ignores.
3. Deploy.

## Android app

Check it on your computer first. This uses no build minutes:

```bash
cd mobile
npm ci
npm test
npm run typecheck
npm run bundle
```

Then build the APK:

1. In GitHub, open **Actions**, choose **Build APK** and click **Run workflow**.
2. Enter your website address and the reason for the build.
3. The APK appears in **Releases**, and `/get-app` always links to the newest one. If you use your own copy of this repo, change the link in `web/app/get-app/page.tsx`.

Every APK is signed with the same template key, so a new version installs over the old one and keeps the rider joined.

## Ride test

1. On `/admin`, add a rider and send yourself the message.
2. Install the app, enter the codes and tap **Start duty**.
3. Lock the phone and travel for 30 minutes, with one stop of more than 5 minutes. Turn mobile data off for part of the way.
4. Tap **End duty** and compare `/demo` with what really happened.

## Build budget

Vercel and GitHub build minutes are limited, so:

- All tests must pass on your computer before any build.
- The APK workflow runs only when someone starts it by hand, never on a push.
- Vercel deploys only from `main`, and only when files in `web/` change.
- Group changes into one build. Do not use a build to find errors that a test could find.
- Log every APK build and production deploy in the ledger with its reason.
