# Team Tracker

See where your drivers and riders are, the path they took and how long it took, using only their Android phone. A hackathon project.

**Status:** planning. Nothing is built yet.

## How it works

1. The owner adds a rider on the website and sends them the app and two codes.
2. The rider enters the codes once, then taps **Start duty** and **End duty** each day.
3. The phone records the journey, even offline, and syncs it to the server.
4. The dashboard shows live positions, paths, trips, stops and estimated distance.

## Documents

| Document | What it covers |
|---|---|
| [PRD](docs/PRD.md) | Problem, solution, exact scope, stack, risks, build order |
| [Workflows](docs/WORKFLOWS.md) | Screens, steps and rules |
| [Architecture](docs/ARCHITECTURE.md) | Components, how they communicate, APK build, accounts |
| [Ledger](LEDGER.md) | What was asked, done and why |
| [CLAUDE.md](CLAUDE.md) | Rules for AI agents working here |

## Want to build it yourself?

Read the PRD, then Workflows, then Architecture. If you use an AI agent, point it at `CLAUDE.md` first. Use your own Vercel project, TiDB database and secrets.

## Team

See [memory/team.md](memory/team.md).
