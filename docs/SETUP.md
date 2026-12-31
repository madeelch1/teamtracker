# Setup and build guide

Reference for this project's own setup. To build your own copy from the start, follow [BUILD.md](../BUILD.md). The live site is https://teamtracker-eosin.vercel.app.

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

To open every page in a real Chrome, with made-up riders, run `npm run check-pages` in `web`. The [QA plan](QA.md) lists all tests before and after a release.

## Try the website without a database

```bash
cd web
npm ci
npm run dev
```

Open `http://localhost:3000`. With no `DATABASE_URL` set, **Sign in to the preview** shows made-up riders. The preview never runs in production.

## Secrets

| Name | Where | What |
|---|---|---|
| `DATABASE_URL` | Vercel, local `.env` | TiDB connection string |
| `SESSION_SECRET` | Vercel, local `.env` | Random text of 32 characters or more. It signs owners' sessions and encrypts rider codes, so changing it makes every rider join again. |

`TEST_OWNERS` is a setting on Vercel: the emails of owners who see what is still being tested, with commas between them. They now see hard braking, sharp turns and sudden speed-ups from app 1.3.0. Deploy again after changing it.

`GOOGLE_CLIENT_ID` is a setting, not a secret. Set it when you use your own Google project.

Each person enters their own secrets. Never commit them, put them in the ledger or paste them into an AI chat.

## Database *(done for this project)*

1. In TiDB Cloud, choose **Create Resource**, then **Starter**. The page starts on a paid plan, so check that the summary says **$0.00 maximum/month**. Use MySQL Compatible, AWS, Singapore, and a spending limit of $0. (Done for this project: `teamtracker`.)
2. Open **SQL Editor** and run `CREATE DATABASE teamtracker;` then `USE teamtracker;`, followed by everything in [schema.sql](../web/db/schema.sql). **Shift + Ctrl + Enter** runs it all.
3. Click **Connect**, choose the `teamtracker` database and generate a password. `DATABASE_URL` looks like `mysql://USER:PASSWORD@HOST/teamtracker`.

## Google sign-in

1. In Google Cloud, create a project and set up the **Google Auth Platform** with audience **External**.
2. Create a client of type **Web application**. Add your website address under **Authorised JavaScript origins**.
3. Put the client ID in `GOOGLE_CLIENT_ID` in Vercel. It is public, and no client secret is needed.
4. On the **Branding** page, add your home page and `/privacy`. Then choose **Publish app** on the **Audience** page, or only test users can sign in.

To give an existing team to someone, set `claim_email` in the `teams` table. They get the team when they first sign in.

## Website

1. In Vercel, import this repo with the root directory set to `web`. Switch on Web Analytics in the project's Analytics tab, so the visit counter in [VisitCounter.tsx](../web/app/ui/VisitCounter.tsx) has somewhere to send visits. [vercel.json](../web/vercel.json) sets the Singapore region and skips builds when nothing in `web/` changed, using [skip-build.sh](../web/scripts/skip-build.sh).
2. Add the two secrets. On Windows, copy the `mysql://` connection string from TiDB and run `powershell -ExecutionPolicy Bypass -File scripts/make-secrets.ps1`. It copies both, ready to paste into the first **Key** box, and saves them in `.env`, which git ignores.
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
3. The APK appears in **Releases** as a pre-release with its own link, for testing. `/get-app` keeps giving everyone the last tested app. To give it to everyone at once, tick **Make it the main download** and skip step 4.
4. After the test, make it the main download: `gh release edit v1.4.0 --prerelease=false --latest`. `/get-app` then links to it. If you use your own copy of this repo, change the link in `web/app/get-app/page.tsx`.

Before a build, set the new version in [app.config.js](../mobile/app.config.js). It is shown in the app and in the file name, such as `teamtracker-1.4.0.apk`, and the workflow stops if that version is already released. App 1.3.0 needs `POST /api/history`, so deploy the website before you share it. Once a version is the main download, set it in [appVersion.ts](../web/core/appVersion.ts), so phones with an older app are told. Every APK is signed with the same template key, so a new version installs over the old one and keeps the rider joined.

## Ride test

1. Sign in, add a rider on the **Riders** page, and choose **Send codes**.
2. Install the app, enter the codes and tap **Start duty**.
3. Lock the phone and travel for 30 minutes, with one stop of more than 5 minutes and one break. Turn mobile data off for part of the way.
4. Tap **End duty** and compare the dashboard with what really happened.

To test **Change team**, add a rider in a second team. With mobile data off, end a short duty and try to change: the app must refuse. Turn data on and change. The old team must show the whole ride, and the new team none of it. Change back with the old codes, and the hours return.

## Build budget

Vercel and GitHub build minutes are limited, so:

- All tests must pass on your computer before any build.
- Every push that changes code runs [Checks](../.github/workflows/checks.yml) on GitHub: all tests, types, the website build, the SQL on a real TiDB, and a search for emails and keys. Merge to `main` only when they pass.
- A deploy is finished when Vercel's status says "Deployment has completed". "Canceled by Ignored Build Step" is also reported as a success, but nothing was deployed.
- A push that changes the Kotlin code in `mobile/modules` also runs [Kotlin](../.github/workflows/kotlin.yml), which compiles and tests it without building an APK. No Android tools are needed on your computer.
- Every test release also needs `LATEST_TEST_APP` in [appVersion.ts](../web/core/appVersion.ts), so phones with 1.2.2 or later can update from inside the app. Leave it for a build that only the team tries first.
- Every website update gets a new version in [webVersion.ts](../web/core/webVersion.ts), shown in the footer, and an entry in [WEBSITE-VERSIONS.md](WEBSITE-VERSIONS.md).
- For Google Play, remove `REQUEST_INSTALL_PACKAGES` and the update inside the app, and declare the use of location in the background.
- From 1.2.3 there is one app for everyone, with our Kotlin module. The `app-1.1` branch, the same app without it, is no longer built.
- When the database changes, run the new script from [web/db/upgrades](../web/db/upgrades) before the deploy. Website 2.1.0 needs [2026-12-31-phone-news.sql](../web/db/upgrades/2026-12-31-phone-news.sql).
- When the rules for stops or distance change, clear the stored totals after the deploy, so they are added up again: `UPDATE shifts SET distance_m = NULL, riding_ms = NULL, stop_ms = NULL, stops = NULL`.
- Before merging, use the review agents in [.claude/agents](../.claude/agents).
- The APK workflow runs only when someone starts it by hand, never on a push.
- Vercel deploys only from `main`, and only when files in `web/` change.
- Group changes into one build. Do not use a build to find errors that a test could find.
- Log every APK build and production deploy in the ledger with its reason.

## PRD as a PDF

[Team-Tracker-PRD.pdf](Team-Tracker-PRD.pdf) is made from [PRD.md](PRD.md). After changing the PRD, change its document version, the version next to the download link in the README, and run:

```bash
python scripts/make-prd-pdf.py
```

It needs Python, the GitHub CLI, and Chrome or Edge. Commit the PRD and the PDF together.
