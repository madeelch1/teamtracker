# Architecture

Live site: https://teamtracker-eosin.vercel.app

## Diagrams

Drawn in Excalidraw. [Open them in Excalidraw](https://excalidraw.com/#url=https://raw.githubusercontent.com/madeelch1/teamtracker/main/docs/diagrams/team-tracker.excalidraw) to make changes, then save the file over [team-tracker.excalidraw](diagrams/team-tracker.excalidraw) and export new pictures.

### How the parts work together

![High-level component diagram](diagrams/1-components.png)

### From the phone to the map, also offline

![How a GPS point reaches the map, with and without internet](diagrams/2-journey-of-a-point.png)

### Who can use the API

![What each caller needs and what it can reach](diagrams/3-api-access.png)

### The same parts in Mermaid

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

    APP -- "HTTPS: join, send points ~15 s moving, ~60 s parked" --> API
    API -- "HTTPS: SQL, TiDB driver" --> DB
    VIEW -- "opens" --> WEB
    WEB -- "refresh ~15 s" --> API
    VIEW -- "map tiles" --> MAP
    REL -- "install" --> APP
    GOOG["Google<br/>sign-in"]
    VIEW -- "owner signs in" --> GOOG
    API -- "checks the signature" --> GOOG
```

## How the parts talk

| From | To | What |
|---|---|---|
| App | `POST /api/join` | Team code and rider code. Returns the phone's token. |
| App | `POST /api/sync` | Batch of points and duty start/end times, with the token. From app 1.2.1 also what the phone felt at each point, and its counter since it was switched on, which shows a wrong clock. From 1.2.2 it is packed with gzip and carries logs of how the app ran. From 1.2.3 duty times carry the counter too, and the phone says when it was switched on by the server's clock, so a wrong clock is corrected. Returns the IDs saved, the newest app version, the rider's duty hours, the names of the team and the rider, the server's time, and whether somebody is watching: the owner, or a viewer of a shared link. |
| App | `POST /api/history` | From app 1.3.0: distance, riding time, average and top speed of up to five of the rider's own days |
| Website | `/api/session`, `/api/team`, `/api/teams/*`, `/api/riders/*`, `/api/summary` | Google sign-in, then the owner's own teams |
| Android | App | From 1.2.2: the rider began to drive, the phone restarted, or the app was updated. Our Kotlin recorder then goes on without the app being opened, and keeps each position until the app has saved it. |
| Website | `/api/share/:token` | One rider's live location, for 4 hours |
| Website | `/api/demo/*` | Made-up rides for the demo, nothing of a real team |

The full list is in [EXTERNAL_SERVICES.md](EXTERNAL_SERVICES.md).

## Repo layout

```
web/      Next.js website and API
mobile/   Expo Android app
            each has a core/ folder: plain logic with tests beside it
docs/     PRD, workflows, architecture
memory/   What agents need to remember
```

## Building the APK

Built by GitHub Actions only. Nothing is installed on anyone's computer, and no Expo account is needed.

1. Someone starts the **Build APK** workflow by hand.
2. GitHub's Linux machine runs `npx expo prebuild --platform android`, then `gradlew assembleRelease`.
3. The workflow uploads the APK to GitHub Releases. `/get-app` links to the main download, not to test builds.

- Expo SDK 58 defaults to Android 7 or newer.
- Expo's template signs with a shared debug key. That is fine for a hackathon, not for production.
- Builds are limited. See the build budget in [SETUP.md](SETUP.md).

## Accounts and access

| Service | Needed for | Who sets it up |
|---|---|---|
| GitHub (`madeelch1`) | Code and APK file | Done |
| Vercel | Website and API | Done, connected to this repo |
| TiDB Cloud | Database | Done, free Starter instance |
| OpenFreeMap | Map | Nothing, no account or key |
| Google Cloud | Owner sign-in | Project Team Tracker, done |
| Expo | | Not needed |

Secrets are `DATABASE_URL` and `SESSION_SECRET`. Adeel enters them in Vercel and in a local `.env` file. They never go in this repo or in chat. The Google client ID is public.

Every technology and version is in [TECHNOLOGY.md](TECHNOLOGY.md).
