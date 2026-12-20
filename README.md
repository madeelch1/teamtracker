<img src="docs/brand/logo.svg" width="72" alt="Team Tracker logo">

# Team Tracker

See where your drivers and riders are, the path they took and how long it took, using only their Android phone. A hackathon project.

**Live site:** https://teamtracker-eosin.vercel.app

**Status:** version 2 is live. The full ride test is next. See the progress table below.

## How it works

1. The owner adds a rider on the website and sends them the app and two codes.
2. The rider enters the codes once, then taps **Start duty** and **End duty** each day.
3. The phone records the journey, even offline, and syncs it to the server.
4. The dashboard shows live positions, paths, trips, stops and estimated distance.

## Progress

| Part | Status |
|---|---|
| Server logic: trips, stops, distance, codes, sync checks | Done, tested |
| Phone logic: offline storage rules and sync | Done, tested |
| Mock screens and design rules | Approved |
| Database | Live in TiDB. SQL tested on a real TiDB, documented with SchemaSpy. |
| API logic: join, sync, status, journeys, admin | Done, tested |
| Website version 2: Google sign-in, several private teams, summary, share links, public demo of all rides | Live |
| Android app: background tracking, breaks, hours | Version 1 sent real data from a phone. Version 2 needs its ride test. |
| APK build on GitHub | Newest version in [Releases](https://github.com/madeelch1/teamtracker/releases) |
| Demo video | Not started |

## Documents

| Document | What it covers |
|---|---|
| [PRD](docs/PRD.md) | Problem, solution, exact scope, stack, risks, build order |
| [Workflows](docs/WORKFLOWS.md) | Screens, steps and rules |
| [Mock screens](docs/mockups/v2.html) and the [demo page mock](docs/mockups/demo.html) | Every screen and workflow. Download the file and open it in a browser. |
| [Design rules](DESIGN.md) | Colours, type, layout, wording |
| [Architecture](docs/ARCHITECTURE.md) | Components, how they communicate, APK build, accounts |
| [Database](docs/DATABASE.md) | The five tables, what is stored and what is not, SchemaSpy |
| [External services](docs/EXTERNAL_SERVICES.md) | Every outside API and URL, its cost, and who calls it |
| [Setup](docs/SETUP.md) | How to test, deploy and build, secrets and build budget |
| [Backlog](BACKLOG.md) | What comes next, what is for later |
| [Ledger](LEDGER.md) | What was asked, done and why |
| [CLAUDE.md](CLAUDE.md) | Rules for AI agents working here |

## Want to build it yourself?

Read the PRD, Workflows, Architecture, then Setup. If you use an AI agent, point it at `CLAUDE.md` first. Use your own Vercel project, TiDB database and secrets.

## What is in this repo

| Path | Contents |
|---|---|
| `web/app/` | Website pages and API routes |
| `web/core/` | Server logic and its tests |
| `web/db/` | Tables, SQL and database tests |
| `.github/workflows/` | Jobs started by hand on GitHub |
| `mobile/src/` | Rider app screens and tracking |
| `mobile/core/` | Phone logic and its tests |
| `scripts/` | Helper for the Vercel secrets |
| `docs/` | PRD, workflows, architecture, setup |
| `memory/` | Decisions and team, for people and agents |
| `LEDGER.md` | Append-only log |
| `CLAUDE.md` | Rules for AI agents |

## Team

See [memory/team.md](memory/team.md).
