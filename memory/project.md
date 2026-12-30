# Project

Team Tracker was created in the hackathon of Pak Angels, Cohort 12. Owners in Pakistan and other developing countries see where their drivers and riders are, using only an Android phone. This page is the situation on 2026-12-20. History and reasons are in LEDGER.md.

## Deliverables

| Item | Status |
|---|---|
| PRD: problem, solution, technology stack | Version 1.4, docs/PRD.md and docs/Team-Tracker-PRD.pdf. Adeel is reviewing it. The PDF is made by scripts/make-prd-pdf.py: rebuild it with every change to the PRD. Adeel wants the PRD brief: versions, options compared and sources go in docs/TECHNOLOGY.md. |
| Architecture diagrams | Done, docs/ARCHITECTURE.md and docs/diagrams |
| Presentation | Google Slides, 20 slides, public to view: https://docs.google.com/presentation/d/1n6j4DJhwJovlftOhXhJnEzvP7H568BJLFSypxWoDTPA/edit?usp=sharing |
| Live application | https://teamtracker-eosin.vercel.app |
| Repo | https://github.com/madeelch1/teamtracker |

## What is live

- **Website:** Google sign-in, up to 10 private teams per owner, live map, each rider's day, summary with fuel estimate and CSV download, share links for 4 hours, public demo.
- **Rider app:** version 1.0.2, APK from GitHub Releases.
- **Database:** TiDB Cloud Starter `teamtracker`, AWS Singapore, $0 spending limit, seven tables.
- **Public demo:** `/demo` shows made-up rides with replay, without speeds. Real trips are off it, and stay in the database. Decided by Adeel on 30 December 2026. It has no end date. The website stays in beta until Adeel launches it.
- Taiwo, Daniyal and Ali will ride in it under code names.

## Not proven yet

- **The full ride test.** A real ride of 9 km on 2026-12-20 was recorded without gaps, with one stop. Still to prove: the phone locked all the time, a break, and time offline. Steps are in docs/SETUP.md.
- **In the code, not in an APK yet:** the new logo, and the fix for joining another team under the same code name.

## Decisions that still apply
- No personal data of users ever goes into the repo, the ledger or the docs: no sign-up emails, owner or rider details, or real locations. The only exception is the four team members' names, emails and LinkedIn links in the README and team.md, which stay as they are. Decided by Adeel on 22 December 2026.

- Riders join with a team code and a rider code. Owners can always see both.
- A rider works with one vendor (team) at a time. Changing team sends everything to the old team first, then stops. The new vendor never gets old rides. The only way back is to change team again with the old codes. Decided by Adeel on 28 December 2026.
- Removing a rider is a soft delete: it only marks the rider in the database. No ride is ever deleted by a button. Decided by Adeel on 28 December 2026.
- Every owner sees their riders' battery level, no internet, location off and weak GPS, as icons without counts. Floors, air pressure and braking felt by the phone are shown to nobody. Decided by Adeel on 29 December 2026, instead of showing them to the owners in `TEST_OWNERS`.
- Hard braking, sharp turns and sudden speed-ups come from the speed and direction only, never from how the phone tilts. Built in app 1.3.0. Only owners in `TEST_OWNERS` see them until real rides show that the limits are right. Few app versions: collect changes into one. Decided by Adeel on 29 December 2026.
- Decided by Adeel on 30 December 2026 for app 1.4.0: duty starts also when location is off, with a loud warning at once, after 2 minutes and after 5 minutes. The app helps the rider with the settings for battery and Autostart. After End duty nothing is recorded, and only the rider's tap starts duty again that day, without a pause.
- App 1.4.0 is the app for everyone since 31 December 2026, by Adeel's decision, before it was tried on a real phone. Adeel tests the warning sound, the setup and automatic start. The battery test is still to do.
- A new ride starts after 10 minutes without moving or without data, after a break, and after End duty. Decided by Adeel on 30 December 2026.
- Speeds have three colours: under 15, 15 to 59, 60 km/h and over. The replay always runs at 120 times. With all rides shown the map stays clean, without start and end. Decided by Adeel on 29 December 2026.
- Tracking runs only between Start duty and End duty, not on breaks. Sync is about every 30 seconds, or later when offline.
- The rider app stays very simple: team name and code at the top, one main button.
- Look: green and white, logo idea A. Show Adeel mock screens before changing the UI.
- Riders of one owner are in one region. Judges may be in the USA, so times follow the viewer's time zone.
- Future scope: join Team Tracker with a portal and an order management system. Not now.
- License: Apache 2.0. Anyone may use the code, and must credit the repo by keeping the NOTICE file.
- Branch rule "Protect main" on GitHub: no deleting or force-pushing `main`, normal pushes still work. Active since 2026-12-20, for everyone including the owner.
- Use only free resources. Keep to the build budget in docs/SETUP.md.
- Build the APK on GitHub only. Install nothing on Adeel's PC, and keep everything in the project folder.
- Tests first. Push to GitHub as each part is finished.
- Team leads will evaluate the repo, so keep docs/EXTERNAL_SERVICES.md complete.
- The site stays on its Vercel address, and there are no login emails.
- The API is only for our own app and website. There are no API keys for others.

## Good to know

- Secrets are in Vercel and in `.env` on Adeel's PC, made by scripts/make-secrets.ps1. The Google client ID is public and there is no client secret. Google Cloud project: team-tracker-518306.
- The Android package name in mobile/app.config.js must not change, or phones would install a second app instead of an update.
- TiDB Cloud can fail on complex joins that pass on the test TiDB. Keep queries simple, and try new ones on the live database before a deploy.

The roadmap is in docs/PRD.md section 13, details in BACKLOG.md.
