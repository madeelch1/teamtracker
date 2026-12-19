# Architecture

Status: for approval.

```mermaid
flowchart LR
    subgraph Phone["Rider's Android phone"]
        APP["Rider app<br/>Expo / React Native"]
        GPS["Android location service"]
        SQL[("SQLite<br/>unsent points")]
        GPS --> APP
        APP <--> SQL
    end
    subgraph Vercel
        API["API<br/>Next.js"]
        WEB["Website<br/>Next.js"]
    end
    DB[("TiDB Cloud Starter")]
    MAP["OpenFreeMap<br/>map tiles"]
    REL["GitHub Releases<br/>APK file"]
    VIEW(["Owner, judges, public<br/>browser"])

    APP -- "HTTPS: join, send points ~30 s" --> API
    API -- "HTTPS: Drizzle, TiDB driver" --> DB
    VIEW -- "opens" --> WEB
    WEB -- "refresh ~15 s" --> API
    VIEW -- "map tiles" --> MAP
    REL -- "install" --> APP
```

## How the parts talk

| From | To | What |
|---|---|---|
| App | `POST /api/join` | Team code and rider code. Returns the phone's token. |
| App | `POST /api/sync` | Batch of points and duty start/end times, with the token. Returns the IDs saved. |
| Website | `GET /api/riders` | Code names, status, last position |
| Website | `GET /api/riders/:id/journey?date=` | Path, trips, stops, distance |
| Website | `/api/admin/*` | Add rider, new code, remove. Needs the admin password. |

## Repo layout (planned)

```
web/      Next.js website and API
mobile/   Expo Android app
docs/     PRD, workflows, architecture
memory/   What agents need to remember
```

## Building the APK

Built on Adeel's Windows machine, without Expo's cloud service or an Expo account.

1. Install a JDK (17) and the Android command-line tools on drive D:. Drive C: had only 1 GB free on 2026-12-20, so the SDK, Gradle cache and temporary files must also go on D:.
2. `npx expo prebuild --platform android` creates the Android project.
3. `gradlew assembleRelease` creates the APK.
4. Upload the APK to GitHub Releases, which `/get-app` links to.

- Expo SDK 58 defaults to Android 7 or newer, compile SDK 37, build tools 37.0.0 and NDK 27.1.12297006.
- Expo's template signs with a shared debug key. That is fine for a hackathon, not for production.
- The first build downloads several packages, so it needs internet.
- **Backup:** build on GitHub Actions if the local build fails.

## Accounts and access

| Service | Needed for | Who sets it up |
|---|---|---|
| GitHub (`madeelch1`) | Code and APK file | Done |
| Vercel | Website and API | Adeel signs in and connects this repo |
| TiDB Cloud | Database | Adeel signs up and creates a free Starter instance |
| OpenFreeMap | Map | Nothing, no account or key |
| Cloudflare | maloomat.pk | Later, Adeel adds the record |
| Resend, Expo, Google | | Not needed |

Secrets are `DATABASE_URL`, `ADMIN_PASSWORD` and `SESSION_SECRET`. Adeel enters them in Vercel and in a local `.env` file. They never go in this repo or in chat.
