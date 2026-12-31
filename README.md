<img src="docs/brand/logo.svg" width="72" alt="Team Tracker logo">

# Team Tracker

### Pak Angels, Cohort 12 Hackathon

**[Download the PRD as a PDF](https://github.com/madeelch1/teamtracker/raw/main/docs/Team-Tracker-PRD.pdf)** (version 1.4)

**[See the presentation](https://docs.google.com/presentation/d/1n6j4DJhwJovlftOhXhJnEzvP7H568BJLFSypxWoDTPA/edit?usp=sharing)** (Google Slides)

**[Watch the video on YouTube](https://youtu.be/dvGVETnLs3Q)**

See where your drivers and riders are, the path they took and how long it took, using only their Android phone.

This project was created in the hackathon of **Pak Angels, Cohort 12**.

## Team

| Name | Role | LinkedIn | Email |
|---|---|---|---|
| **Muhammad Adeel Chaudhry** | Team Lead | [LinkedIn profile](https://linkedin.com/in/muhammadadeelchaudhry) | [madeelch1@gmail.com](mailto:madeelch1@gmail.com) |
| **Daniyal Hassan** | Team member | [LinkedIn profile](https://www.linkedin.com/in/syed-daniyal-hassan/) | [daniyal.hass@gmail.com](mailto:daniyal.hass@gmail.com) |
| **Taiwo Sesede Zannu** | Team member | [LinkedIn profile](https://www.linkedin.com/in/sejoro-mauton-zannu-047181203/) | [zannutaiwo73@gmail.com](mailto:zannutaiwo73@gmail.com) |
| **Mohammad Ali** | Team member | [LinkedIn profile](https://www.linkedin.com/in/mohammedali-dev) | [mohammedali5072008@gmail.com](mailto:mohammedali5072008@gmail.com) |

## Try it

**Live site:** https://teamtracker-eosin.vercel.app

**Public demo, no sign-in:** https://teamtracker-eosin.vercel.app/demo (made-up riders and rides, never a real team)

**Android app:** https://teamtracker-eosin.vercel.app/get-app

**Status:** version 2 is live. A first real ride worked, and the full ride test is next. See the progress table below.

## How it works

1. The owner adds a rider on the website and sends them the app and two codes.
2. The rider enters the codes once, then taps **Start duty** and **End duty** each day.
3. The phone records the journey, even offline, and syncs it to the server.
4. The dashboard shows live positions, paths, trips, stops and estimated distance.

## Technology

Next.js, React and TypeScript on Vercel, Vercel Web Analytics, React Native with Expo, TiDB Cloud, MapLibre with OpenFreeMap, and Google sign-in. The full list with versions is in the [technology page](docs/TECHNOLOGY.md).

## Progress

| Part | Status |
|---|---|
| Server logic: trips, stops, distance, codes, sync checks | Done, tested |
| Phone logic: offline storage rules and sync | Done, tested |
| Mock screens and design rules | Approved |
| Database | Live in TiDB. SQL tested on a real TiDB, documented with SchemaSpy. |
| API logic: join, sync, status, journeys, teams, sharing | Done, tested |
| Website version 2: Google sign-in, several private teams, summary with fuel estimate and CSV download, share links, public demo with rides by rider or day, a day split into rides at long stops, breaks and End duty, speed colours, average and top speed, replay of a ride or a day, and problems of the rider's phone for the owner | Live |
| Android app: background tracking, breaks, hours | [1.4.0](docs/RELEASE-1.4.0.md) is the app for everyone, with a loud warning when location is off, a setup with one button for each step, a reminder when duty hours begin, **Change team**, a **History** of past days, average and top speed for the rider, driving judged by the speed only, and our own Kotlin recorder: a position every 2 to 4 seconds while moving, wrong and fake positions skipped, wrong clocks corrected, one upload a minute. Two real 11 and 13 hour shifts were recorded. Breaks and time offline still need a test on the road. The battery use is not measured yet, and the warning and setup of 1.4.0 still need a test on a real phone. |
| APK build on GitHub | Newest version in [Releases](https://github.com/madeelch1/teamtracker/releases) |

## Architecture

![High-level component diagram](docs/diagrams/1-components.png)

## Documents

| Document | What it covers |
|---|---|
| [PRD](docs/PRD.md), also as a [PDF](docs/Team-Tracker-PRD.pdf) | Problem, solution, use cases, scope, architecture, risks, progress, roadmap |
| [Workflows](docs/WORKFLOWS.md) | Screens, steps and rules |
| [Mock screens](docs/mockups/v2.html) and the [demo page mock](docs/mockups/demo.html) | Every screen and workflow. Download the file and open it in a browser. |
| [Technology](docs/TECHNOLOGY.md) | Every technology with its version, purpose and license, and the options compared |
| [Design rules](DESIGN.md) | Colours, type, layout, wording |
| [Architecture](docs/ARCHITECTURE.md) | Three diagrams, components, how they communicate, APK build, accounts |
| [Database](docs/DATABASE.md) | The eight tables, what is stored and what is not, SchemaSpy |
| [External services and API](docs/EXTERNAL_SERVICES.md) | Every outside API and URL, our own API and who can use it |
| [Build instructions](BUILD.md) | Step by step: make your own copy of everything |
| [Setup](docs/SETUP.md) | How to test, deploy and build, secrets and build budget |
| [QA plan](docs/QA.md) | What is tested before and after every release |
| [Website versions](docs/WEBSITE-VERSIONS.md) | What changed on the website in each version |
| [App 1.4.0](docs/RELEASE-1.4.0.md) | Download, what is new, how to test it |
| [Backlog](BACKLOG.md) | What comes next, what is for later |
| [Ledger](LEDGER.md) | What was asked, done and why |
| [CLAUDE.md](CLAUDE.md) | Rules for AI agents working here |

## Want to build it yourself?

Follow [BUILD.md](BUILD.md). It goes step by step from an empty folder to a working website and Android app. If you use an AI agent, point it at `CLAUDE.md` first. Use your own Vercel project, TiDB database and secrets.

## What is in this repo

| Path | Contents |
|---|---|
| `web/app/` | Website pages and API routes |
| `web/core/` | Server logic and its tests |
| `web/db/` | Tables, SQL and database tests |
| `.github/workflows/` | Jobs started by hand on GitHub |
| `mobile/src/` | Rider app screens and tracking |
| `mobile/core/` | Phone logic and its tests |
| `mobile/modules/ride-sense/` | Our own Kotlin module: the recorder, automatic start, what the phone feels, and updates |
| `scripts/` | Helpers for the Vercel secrets and the PRD as a PDF |
| `docs/` | PRD, workflows, architecture, setup |
| `memory/` | Decisions and team, for people and agents |
| `LEDGER.md` | Append-only log |
| `CLAUDE.md` | Rules for AI agents |

## License

Free to use, change and share, also commercially, under the [Apache License 2.0](LICENSE). **You must credit this repo:** keep the [NOTICE](NOTICE) file, which links to https://github.com/madeelch1/teamtracker, with any copy or version you share, and say which files you changed.

Example credit:

> Based on [Team Tracker](https://github.com/madeelch1/teamtracker), created in the hackathon of Pak Angels, Cohort 12.

Libraries, fonts, map data and the generated pages in `docs/schemaspy` keep their own licenses.
