# Project

- **Name:** Team Tracker
- **Context:** hackathon project for a cohort
- **Scope:** MVP / hackathon

## Submission sections

| Section | Status |
|---|---|
| Project name / problem statement | Done, in docs/PRD.md |
| Problem solution | Done, in docs/PRD.md |
| Technology stack used | Done, in docs/PRD.md section 5 |
| High-level diagram | Done, in docs/ARCHITECTURE.md |
| Demo video | Not started |

Adeel will export the PRD as a PDF at the end.

## Problem (from Adeel)

In Pakistan and other developing countries, people hire private drivers or teams of
bike riders and usually do not know where they are during the job. Trackers in cars
are not commonly used.

What this costs the owner today:

- **Constant phone calls** to ask where the driver or rider is
- **Wasted time** during work hours
- **Fuel misuse**

## Users

- **Owner:** hires the drivers or riders and wants to know where they are.
- **Driver / rider:** installs the app and uses it on the job, as a requirement of the work.

## Agreed MVP scope

1. Android app for drivers and riders, since Android is the common phone.
2. The app runs in the background and syncs location to the application server at a set interval.
3. The owner can see where each driver or rider is.
4. The owner can see the journey path on a map.
5. The owner can see how long the trip from point A to point B took.
6. The owner can see how much time was spent at each place.
7. The owner can see the estimated distance of each trip.

## Assumptions

- The driver or rider installs the app and keeps it running in the background.

## Decisions

- The owner uses a website. The Android app is only for riders and drivers.
- One app, with no separate owner login inside it. The owner shares it as an APK file.
- Website hosted on Vercel, with TiDB as the database.
- TiDB Starter instance `teamtracker` created on 2026-12-20: AWS Singapore, $0 spending limit. Database `teamtracker` has all seven tables and the team Karachi Riders. The team code is in the `teams` table, not in this repo. Put Vercel functions in Singapore too.
- Live site: https://teamtracker-eosin.vercel.app. Vercel project `teamtracker`, root directory `web`.
- Secrets were made by scripts/make-secrets.ps1. Adeel's copy is in `.env` on Adeel's PC.
- First phone test on 2026-12-20 with version 1: about 28 minutes tracked in one place. Two later short rides on another rider's phone recorded only 2 points each, cause unknown. A moving ride with a locked screen, a break and time offline is still to be done. Steps in docs/SETUP.md.
- Riders join with two codes: one team code and a unique code per rider. The owner sees all riders on one dashboard.
- Journey data is stored in TiDB.
- Adeel's domain maloomat.pk is available. DNS is on Cloudflare; its live website and Hostinger email must not be disturbed.
- Tracking runs only between Start duty and End duty, tapped by the rider.
- Location is synced about every 30 seconds.
- With no internet, the phone stores everything and syncs when the connection returns, even the next day.
- The dashboard is public at /demo with no login, showing live riders under code names. This is for the hackathon only and must be removed before any production version.
- The rider app always shows the team name and team code, with one small Start duty / End duty button. Minimal and sleek.
- The dashboard lists every stop of the day, with the day's total distance in km and miles.
- Team leads will evaluate the repo, so keep docs/EXTERNAL_SERVICES.md complete.
- Rides will be in Karachi, and judges may test from the USA. Days and times follow the viewer's time zone.
- Use only free resources.
- Document the database with SchemaSpy, in docs/schemaspy.
- Adeel has an Android phone for testing.
- Push to GitHub as each part is finished, so the team can follow.
- The rider app must be very simple and not annoying to use.
- About 12 to 18 hours in total. Everything is built with AI, in Adeel's session.
- Deliverables: PRD, architecture diagram, repo link, recorded demo video, live working application.
- Start on Vercel's own address. Use maloomat.pk later.
- Build the APK on GitHub Actions only. Do not install programs on Adeel's PC. Work, libraries and caches stay inside the project folder.
- Test-driven development: failing test first, then code.
- Vercel and GitHub build credits are limited. Follow the build budget in docs/SETUP.md.
- UI look: clean and light, approved with the mock screens.
- Owners sign in with Google, so there is no admin password and Resend is not needed.
- Version 2 went live on 2026-12-20: Google sign-in with a team per owner, breaks, hours, lasting visible codes, 4-hour share links, app version numbers, green and white design.
- An owner can have up to 10 teams, with a picker at the top left. The Summary page shows hours, distance, stops and breaks for today, this week or this month.
- Logo: idea A, a T of three riders joined by one road, chosen by Adeel on 2026-12-20.
- Beta until 18 January 2027. During it, /demo shows all rides of teams whose owner opted in, by rider or by day, one ride at a time. New teams are private by default.
- Team members Taiwo, Daniyal and Ali will ride in Adeel's team, which is public.
- Adeel's Gmail gets the Karachi Riders team at the first sign-in. That team is also the public demo.
- TiDB Cloud can fail on complex joins that pass on the test TiDB. Keep queries simple, and check new ones on the live database before a deploy.
- Google Cloud project: team-tracker-518306. No client secret is needed.
- Each owner's riders stay in one region.
- Design references: voltagent/awesome-design-md and nextlevelbuilder/ui-ux-pro-max-skill.
- Adeel said to start the work on 2026-12-20, after seeing the scope and workflows.

Open questions are in docs/PRD.md.
