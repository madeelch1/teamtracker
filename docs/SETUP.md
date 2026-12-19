# Setup and build guide

For anyone who wants to run or rebuild the project. Steps marked *(not built yet)* describe the plan and will be filled in as each part is finished.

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

## Secrets

| Name | Where | What |
|---|---|---|
| `DATABASE_URL` | Vercel, local `.env` | TiDB connection string |
| `ADMIN_PASSWORD` | Vercel, local `.env` | Password for `/admin` |
| `SESSION_SECRET` | Vercel, local `.env` | Long random text that signs the admin session |

Each person enters their own. Never commit them, put them in the ledger or paste them into an AI chat.

## Database *(not built yet)*

1. In TiDB Cloud, choose **Create Resource**, then **Starter**. The page starts on a paid plan, so check that the summary says **$0.00 maximum/month**. Use MySQL Compatible, AWS, Singapore, and a spending limit of $0. (Done for this project: `teamtracker`.)
2. Copy its connection string into `DATABASE_URL`.
3. Run the table creation script.

## Website *(not built yet)*

1. In Vercel, import this repo with the root directory set to `web`.
2. Add the three secrets.
3. Deploy.

## Android app *(not built yet)*

1. In GitHub, open **Actions**, choose **Build APK** and click **Run workflow**.
2. Download the APK from **Releases** and install it on the phone.

## Build budget

Vercel and GitHub build minutes are limited, so:

- All tests must pass on your computer before any build.
- The APK workflow runs only when someone starts it by hand, never on a push.
- Vercel deploys only from `main`, and only when files in `web/` change.
- Group changes into one build. Do not use a build to find errors that a test could find.
- Log every APK build and production deploy in the ledger with its reason.
