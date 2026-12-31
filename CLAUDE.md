# Team Tracker: instructions for agents

Team Tracker is a hackathon project to track a team on the road using mobile GPS.
These rules apply to every agent and person working in this repo.

## At the start of a session
1. Read `memory/MEMORY.md` and the files it links that matter to the task.
2. Read `DESIGN.md`, `docs/PRD.md`, `docs/WORKFLOWS.md` and `docs/ARCHITECTURE.md` before planning or building.
3. Read the latest entries in `LEDGER.md`.

## Ledger
- `LEDGER.md` is the append-only log of what happened, when and why.
- Log every request anyone makes of an agent in this repo, with what was done.
- Add new entries at the bottom, using the format at the top of the file.
- Never edit, reorder or delete an entry. To correct one, append a new entry that refers to it.

## Memory
- Anything worth remembering goes in `memory/`, one topic per file, indexed in `memory/MEMORY.md`.
- Update the existing file when a fact changes, and log the change in the ledger.
- Record decisions only once the team has made them. List anything unsettled as open.

## Privacy and security
- This repo is public. Never commit API keys, passwords, tokens or real location data.
- The team's names, LinkedIn profiles and emails in `README.md` are public at Adeel's request. All other contact details go in `memory/private/`, which git ignores.
- The same applies to ledger entries: leave out secrets and personal details.

## Building
- Test-driven development: write a failing test, run it and see it fail, then write the code to pass it.
- A store or service used in a test must behave like the real one. Rules both must follow go in `web/db/store.contract.ts`.
- Never change a time or place the phone recorded when saving it. Clean the data when showing it, so the original stays.
- Work on a branch. Before merging to `main`, wait for the Checks workflow on GitHub, and use the agents in `.claude/agents`:
  `data-reviewer` for changes to recording, sending or storing, `test-reviewer` for the tests, `release-checker` last.
- Follow `docs/QA.md` before and after every release. A new page, button or outside service gets its step in `web/scripts/check-pages.mjs`.
- Never start an APK build or a Vercel deploy to look for errors. Follow the build budget in `docs/SETUP.md`.
- The APK is built by GitHub Actions only. On Adeel's PC, install no programs and keep libraries and caches inside the project folder.
- When you add or remove an outside service, API or URL, update `docs/EXTERNAL_SERVICES.md` in the same commit.
- When you build or change something, update `docs/SETUP.md` and `README.md` in the same commit.

## Git
- Use the `madeelch1` GitHub account when working on Adeel's machine.
- Commit or push only when asked.

## Scope
- Build for the hackathon MVP. Do not add features the team has not agreed.
- Put later work in `BACKLOG.md`. Do not start a backlog item until Adeel says so.
