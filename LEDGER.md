# Ledger

Append-only. Add new entries at the bottom and never change old ones.

Format:

    ## YYYY-MM-DD HH:MM +ZZZZ | Who asked
    - **Request:** what was asked
    - **Action:** what was done
    - **Why:** the reason

---

## 2026-12-20 02:41 +0500 | Adeel
- **Request:** Clone the teamtracker repo and use it as the project repo, with the madeelch1 account only.
- **Action:** Cloned into the local working folder and confirmed admin rights. Logged after the fact, when this ledger was created.
- **Why:** This is the repo for the hackathon project.

## 2026-12-20 02:41 +0500 | Adeel
- **Request:** Set up the repo with agent instructions, memory files and an append-only ledger, and remember the team.
- **Action:** Created CLAUDE.md, memory/, LEDGER.md, .gitignore and .gitattributes. Kept email addresses in a local file that git ignores.
- **Why:** Shared context and a record of what happened, when and why. The repo is public, so emails stay out of it.

## 2026-12-20 02:41 +0500 | Adeel
- **Request:** Work through the submission one question at a time, starting with the problem statement and solution. Technology stack and diagram come later.
- **Action:** Started the problem statement discussion.
- **Why:** To agree the MVP scope before building.

## 2026-12-20 02:58 +0500 | Adeel
- **Request:** Gave the problem statement, the solution idea and the complete scope for now, and asked for more questions.
- **Action:** Recorded the problem, users, MVP scope, assumption and open questions in memory/project.md.
- **Why:** To fix the MVP scope before writing the submission text and choosing technology.

## 2026-12-20 03:01 +0500 | Adeel
- **Request:** Named the main problems for owners: constant phone calls, wasted time and fuel misuse.
- **Action:** Added them to the problem section in memory/project.md and closed that open question.
- **Why:** The problem statement needs to say what the lack of visibility costs the owner.

## 2026-12-20 03:09 +0500 | Adeel
- **Request:** Chose a website for the owner and an APK for riders, on Vercel and TiDB, with Resend if login is built. Asked for ideas on rider registration, stack and map API, and for a PRD. No implementation yet.
- **Action:** Researched the options and wrote docs/PRD.md as a draft. Recorded the decisions in memory/project.md. No app code written.
- **Why:** To finalise scope, tools and workflows before any building starts.

## 2026-12-20 03:19 +0500 | Adeel
- **Request:** Confirm that a React app can track in the background, keep the rider app very simple, use the maloomat.pk domain, and register riders with a team code plus a unique rider code. Journey data goes to TiDB.
- **Action:** Checked the Android and Expo documentation and the domain's public DNS. Updated docs/PRD.md and memory/project.md. Changed nothing on the domain.
- **Why:** Background tracking is the main technical risk, and the registration method is now decided.

## 2026-12-20 03:22 +0500 | Adeel
- **Request:** Use a Start duty / End duty button to control tracking.
- **Action:** Marked it as agreed in docs/PRD.md and memory/project.md.
- **Why:** It is simple for riders and keeps their location private when they are off duty.

## 2026-12-20 03:23 +0500 | Adeel
- **Request:** Sync about every 30 seconds. With no internet, the phone must keep everything locally and sync when the connection returns, even the next day.
- **Action:** Marked both as agreed in docs/PRD.md, added an offline behaviour section, and updated memory/project.md.
- **Why:** Riders lose signal on the road, and the journey record must not be lost.

## 2026-12-20 03:28 +0500 | Adeel
- **Request:** Drop email login for judges. Suggested an open page such as maloomat.pk/judges that shows the dashboard, and asked for thoughts.
- **Action:** Added the open page to docs/PRD.md as agreed. Added read-only access, made-up data and the /demo address as proposals.
- **Why:** The judges' emails are not known. The page is public, so it must not show real riders.

## 2026-12-20 03:35 +0500 | Adeel
- **Request:** Make the dashboard fully public at /demo for the hackathon, showing riders' live locations under code names.
- **Action:** Marked it as agreed in docs/PRD.md and memory/project.md. This replaces the made-up data proposal in the previous entry. Added a consent and home address risk.
- **Why:** The project is a throwaway for the hackathon. Public access will be removed if it becomes a production app.

## 2026-12-20 03:38 +0500 | Adeel
- **Request:** Protect rider management with one admin password for the hackathon. In production, each person would set up their own team, but leave that for now.
- **Action:** Updated docs/PRD.md and memory/project.md. Moved owner accounts and Resend to production.
- **Why:** It is the quickest safe option for a single team.

## 2026-12-20 03:43 +0500 | Adeel
- **Request:** Show the distance travelled for each trip.
- **Action:** Marked it as agreed in docs/PRD.md and added it to the scope in memory/project.md.
- **Why:** Owners can compare distance with fuel claims.

## 2026-12-20 03:50 +0500 | Adeel
- **Request:** Show the exact scope and workflows before building, explain access needs and how the APK will be made, and update the repo so the whole team has the same files. Gave 12 to 18 hours and the list of deliverables. UI look comes next.
- **Action:** Added docs/WORKFLOWS.md and docs/ARCHITECTURE.md, rewrote README.md, updated the PRD, memory and CLAUDE.md, then committed and pushed to main. Checked the build machine. No app code written and nothing installed.
- **Why:** Everyone, including anyone who wants to build it themselves, needs the same scope.

## 2026-12-20 03:58 +0500 | Adeel
- **Request:** Start the work. Build the app on GitHub only, install nothing on the PC, write tests before code, and use Vercel and the APK pipeline sparingly. Put complete instructions in the repo.
- **Action:** Added docs/SETUP.md with a build budget, and updated README.md, CLAUDE.md, the architecture, PRD and memory. Started with the core logic. Took the clean and light look as a working choice.
- **Why:** Build credits are limited and the PC is short of space. Tests catch errors without spending a build.

## 2026-12-20 04:00 +0500 | Adeel
- **Request:** Start the work, with tests written before the code.
- **Action:** Wrote the tests, saw them fail, then wrote the server logic (web/core) and phone logic (mobile/core). All 49 tests pass. No APK build, no Vercel deploy and nothing installed.
- **Why:** Trips, stops, codes and offline sync are the parts most likely to go wrong, and they can be proven without using build credits.

## 2026-12-20 04:05 +0500 | Adeel
- **Request:** Work only inside the project folder, and show the mock screens and workflows before building more.
- **Action:** Added DESIGN.md and docs/mockups with every screen and the four workflows, using the UI UX Pro Max skill as the starting point. No builds used.
- **Why:** To agree the look before writing the screens.

## 2026-12-20 04:14 +0500 | Adeel
- **Request:** Make the app screens minimal and sleek, with the team name and code always shown and a small duty button. Show a full morning-to-evening day with every stop and the day's total distance. Explain New code. Confirm the map works for Karachi.
- **Action:** Redesigned docs/mockups and updated the PRD, workflows and DESIGN.md. Checked the map data for five Karachi areas: all have named roads.
- **Why:** Adeel's feedback on the first mock screens.

## 2026-12-20 04:14 +0500 | Adeel
- **Request:** Record every outside API and URL in the repo, because the team leads will evaluate it.
- **Action:** Added docs/EXTERNAL_SERVICES.md, linked it from README.md, and added a rule to CLAUDE.md to keep it current.
- **Why:** Reviewers need to see what the project depends on.

## 2026-12-20 04:14 +0500 | Adeel
- **Request:** Asked how several riders appear on the map.
- **Action:** Added the rule to docs/WORKFLOWS.md: all on-duty riders are markers, and only the rider clicked has a path drawn.
- **Why:** Paths for everyone at once would make the map unreadable.

## 2026-12-20 04:14 +0500 | Adeel
- **Request:** Asked whether Vercel and the other services are being set up, with the browser signed in.
- **Action:** Created the free TiDB Starter instance teamtracker in Singapore with a $0 spending limit. Vercel project not created yet.
- **Why:** The database is needed next. Vercel waits until there is a website, so no build is wasted.

## 2026-12-20 04:19 +0500 | Adeel
- **Request:** Go ahead with building, using free resources only. Show what is stored in the database and in which tables, and document it with SchemaSpy. Keep GitHub updated.
- **Action:** Built and tested the API logic, tables and SQL layer (87 tests pass locally). Added docs/DATABASE.md and a hand-started GitHub job for the TiDB tests and SchemaSpy, and started it once. Used plain SQL instead of Drizzle.
- **Why:** The SQL must be proven on a real TiDB before the website depends on it. The job is free because the repo is public.

## 2026-12-20 04:24 +0500 | Agent, for Adeel's build request
- **Request:** Continue building.
- **Action:** Built the website pages and API routes, and they compile locally. The first database check on GitHub failed: TiDB does not allow a subquery in a join condition. Rewrote that query and started the check again.
- **Why:** The rider list depends on it. Testing on a real TiDB caught it before any Vercel deploy.

## 2026-12-20 04:27 +0500 | Adeel
- **Request:** Continue building, show how offline riders appear, and document the database with SchemaSpy.
- **Action:** The second database check passed: all 12 SQL tests on a real TiDB. Added the SchemaSpy pages in docs/schemaspy. Created the tables and the team Karachi Riders in TiDB. Checked the website locally: map, full day, no signal, admin, joining by code, sync and phone layout. 92 local tests pass. GitHub jobs run so far: 2 database checks. Vercel builds: 0. APK builds: 0.
- **Why:** Everything is proven before the first Vercel deploy.

## 2026-12-20 04:37 +0500 | Adeel
- **Request:** Asked the agent to do the Vercel steps, including the secrets.
- **Action:** Prepared the Vercel import page (repo, web folder, Next.js). Added scripts/make-secrets.ps1, which builds the three secrets on the PC for Adeel to paste. The agent does not enter or see them.
- **Why:** Agents must not handle passwords or keys, and one paste is quicker and less error-prone than three.

## 2026-12-20 04:41 +0500 | Adeel
- **Request:** Deploy the website on Vercel.
- **Action:** Adeel entered the secrets and clicked Deploy. Vercel cancelled it, because the build-skipping rule compared only the last commit, which had no website change. Changed the rule to always build when nothing has been deployed yet. Production deploy 1 started by this push.
- **Why:** First time the website goes online.

## 2026-12-20 04:45 +0500 | Adeel
- **Request:** Continue: test the live website and build the Android app.
- **Action:** The website is live at https://teamtracker-eosin.vercel.app and reads the TiDB database. All pages load, and requests without valid codes are refused. Built the Android app: joining, duty button, background tracking and offline storage, with tests first (29 phone tests pass). It compiles and bundles locally. Started APK build 1.
- **Why:** APK build 1 is needed for the ride test on a real phone. Everything that can be checked without a build has been.

## 2026-12-20 04:55 +0500 | Adeel
- **Request:** Say when the APK is ready. Make the dashboard work when one rider is in the USA and another in Karachi, and make the rider list clearer to click.
- **Action:** APK build 1 succeeded (36 MB, Android 7 or newer) and is linked from /get-app. The map now opens on a rider instead of always Karachi, and moves to whoever is clicked. Days and times follow the viewer's time zone. The list has a heading, a hint and outlined riders. Checked locally with riders in New York and Karachi. Production deploy 2 started by this push.
- **Why:** Judges may test from the USA. Totals so far: 2 Vercel builds, 1 APK build, 2 database checks.

## 2026-12-20 04:55 +0500 | Adeel
- **Request:** Assume each owner's riders are always in one region. Add Google (Gmail) sign-in so there can be several owners.
- **Action:** Recorded both in docs/PRD.md and memory/project.md. Not built yet. Suggested doing the ride test first.
- **Why:** Several owners need separate teams and easy sign-in. It needs a Google sign-in key that Adeel must create.

## 2026-12-20 04:56 +0500 | Adeel
- **Request:** Test end to end first, discuss Google sign-in afterwards, and create a backlog file.
- **Action:** Created BACKLOG.md with Google sign-in as item 1, and linked it from README.md, CLAUDE.md and memory.
- **Why:** The core tracking must be proven on a real phone before new features.

## 2026-12-20 11:50 +0500 | Adeel
- **Request:** After trying version 1: add Break and Resume, total logged hours, Google sign-in for anyone, codes that stay visible and valid, version numbers on the app, a modern look, and a live location link that ends after 4 hours. Approved the mock screens, green and white. Asked what happens when GPS is off.
- **Action:** Built version 2 on the branch google-sign-in, tests first. 142 tests pass locally, and 33 database tests pass on a real TiDB, including an upgrade from version 1. Created the Google Cloud project and public client ID. Adeel accepted Google's policy. Not live yet: TiDB signed out, so the live database is not upgraded.
- **Why:** Adeel's feedback. GitHub database checks so far: 5. Vercel builds: 2. APK builds: 1.

## 2026-12-20 11:54 +0500 | Adeel
- **Request:** Signed in to TiDB so version 2 can go live.
- **Action:** Upgraded the live database. Both riders, 2 duty sessions and 35 GPS points from Adeel's phone test were kept. Merged version 2 into main, which starts production deploy 3.
- **Why:** Version 2 was approved and tested, including the upgrade, on a test TiDB.

## 2026-12-20 11:56 +0500 | Agent, for Adeel's go-live request
- **Request:** Put version 2 live.
- **Action:** Deploy 3 went live, but the rider list failed: TiDB Cloud's planner rejected one combined query that had passed on the test TiDB. Split it into three simple queries, checked them on the live database, and added a test. Production deploy 4 started by this push.
- **Why:** The dashboard and demo need the rider list. The phone app kept working throughout.

## 2026-12-20 12:05 +0500 | Adeel
- **Request:** Open Google sign-in to anyone and release the new app.
- **Action:** Deploy 4 is live and passes every check. Published the Google sign-in app for any Google account, with a home page and privacy page. APK build 2 succeeded: version 1.0.2, signed with the same key as version 1. 35 TiDB tests pass. Nobody has signed in with Google yet, and version 1.0.2 has not been tried on a phone.
- **Why:** Version 2 was approved. Totals so far: 4 Vercel builds, 2 APK builds, 6 database checks.

## 2026-12-20 12:11 +0500 | Adeel
- **Request:** Put sign-in on the right and the map picture on the left, and make the Google sign-in prominent.
- **Action:** Swapped the sides and gave sign-in its own green panel with a large solid blue Google button. Checked at desktop and phone sizes. Production deploy 5 started by this push.
- **Why:** The old button was too subtle.

## 2026-12-20 12:23 +0500 | Adeel
- **Request:** Let a signed-in person have more than one team, and add a page with a summary of the riders' stats. Said the sign-in page looks good.
- **Action:** Added a team picker (up to 10 teams) and a Summary page: hours, distance, stops and breaks for the team and each rider, today, this week or this month, with a chart of hours per day. 152 local tests and 39 TiDB tests pass. Upgraded the live database, with all data kept, and tried the new queries on it first. Production deploy 6 started by this push. The phone app did not change.
- **Why:** Owners may run several teams, and want totals without opening each rider's day.

## 2026-12-20 12:44 +0500 | Adeel
- **Request:** Put a link to download the Android app on the main page.
- **Action:** Added "Are you a rider? Download the Android app" to the sign-in page, and an Android app link to the top bar for owners and the demo. Production deploy 7 started by this push.
- **Why:** The download page existed but nothing on the site linked to it.

## 2026-12-20 13:50 +0500 | Adeel
- **Request:** Create a logo and favicon. Chose idea A, a T made of three riders joined by one road.
- **Action:** Put the logo on every web page, made the favicon and home screen icon, and prepared the app's icon files for its next build.
- **Why:** The project needed its own look.

## 2026-12-20 13:50 +0500 | Adeel
- **Request:** Show all rides on /demo, with more users. Team members Taiwo, Daniyal and Ali may be shown. Say that some rides are public on /demo for the next 30 days, as the application is in beta.
- **Action:** /demo opens on all rides of every public team, newest 60, with a list and a map. Owners turn their team on or off. New teams stay private, because people who signed up were told so. Added a beta notice on the sign-in, demo and privacy pages. The demo stops by itself after 18 January 2027. Production deploy 8 started by this push.
- **Why:** Judges should see real use. Publishing every owner's rides without their choice would break what they were told.

## 2026-12-20 16:07 +0500 | Adeel
- **Request:** The list on /demo repeats the same riders and would scroll without end with many rides. Show a mock first, with many riders and rides, sorted properly by date and time, and wait for approval.
- **Action:** Added a clickable mock, docs/mockups/demo.html, with 24 made-up riders and 232 rides. One row per rider or per day, periods, search and pages. The site has not changed. Waiting for approval.
- **Why:** The demo must stay readable as riders are added.

## 2026-12-20 16:15 +0500 | Adeel
- **Request:** In the mock, 7 days and All drew every route at once and looked like a mesh. Show individual rides instead, as a mock first.
- **Action:** Reworked docs/mockups/demo.html. The map first shows where each rider last was. After choosing a rider or a day, it draws one ride at a time, with arrows to step through and a small picture of each route in the list. The site has not changed. Waiting for approval.
- **Why:** Overlapping routes cannot be read.

## 2026-12-20 16:29 +0500 | Adeel
- **Request:** Approved the demo page mock: build it.
- **Action:** Rebuilt /demo: one row per rider or per day, periods, search, pages, small route pictures, and one ride at a time on the map with arrows. It now has every past ride, not only the newest 60. The list loads without routes, and each route is loaded when it is shown. The SQL did not change. Production deploy 9 started by this push.
- **Why:** The old list repeated riders and drew all routes over each other.

## 2026-12-20 17:16 +0500 | Adeel
- **Request:** Update all documents in the repo, and list every technology used in the PRD. Adeel will export the PRD as a PDF at the end.
- **Action:** Rewrote the PRD from a draft to the built version, with the full technology stack, exact versions and licences, current scope, progress and open questions. Corrected outdated lines in the README, architecture, workflows, setup, external services, backlog and memory. No code changed, so no build or deploy.
- **Why:** The documents still described early plans, and the PRD is a deliverable.

## 2026-12-20 17:31 +0500 | Adeel
- **Request:** Draw the component diagram in Excalidraw and add 1 or 2 more, keep the stack and architecture in the repo, explain whether others can use the API and how sign-in works, check the code for AI slop and fix it, run the tests, remove the own-domain and login-email plans from the references, and make the memory file match the real situation.
- **Action:** Added three Excalidraw diagrams to the architecture document and the PRD. Documented API access. Reviewed all code. Fixed: the demo ride list always showed 4 rides, a malformed Origin header or team ID made the API fail with a server error, and a rider joining another team under the same code name kept the old team's unsent points. Removed repeated and unused code. 169 tests pass. Rewrote memory/project.md. The old plans stay in earlier ledger entries, because the ledger is append-only. Production deploy 10 started by this push. No APK build: the rider app fix waits for the next one.
- **Why:** The repo is evaluated by the team leads.

## 2026-12-20 17:36 +0500 | Adeel
- **Request:** Add another build instructions file to the repo.
- **Action:** Added BUILD.md, a step by step guide from an empty folder to an own website, database and Android app. Its local commands were run in a fresh clone and all passed. The steps on TiDB, Vercel, Google and GitHub were not repeated with new accounts. Linked it from the README, and removed a step from docs/SETUP.md that is no longer needed, because the first sign-in makes a team. No build or deploy.
- **Why:** So anyone can rebuild the project without asking.

## 2026-12-20 19:23 +0500 | Adeel
- **Request:** Show the team with LinkedIn profiles and emails in the public repo, say that the project was created in the hackathon of Pak Aspire, Cohort 12, and turn the open questions in the PRD into a future roadmap.
- **Action:** Added both to the top of the README and the PRD, and to memory/team.md. Updated the privacy rule in CLAUDE.md to allow the team's emails. Replaced PRD section 12 with a roadmap in five stages, made from the backlog. Recorded that a real 9 km ride was tracked without gaps. No build or deploy.
- **Why:** The repo is public, and people should see who made the project.

## 2026-12-20 15:55 +0500 | MohammadAli-14
- **Request:** Add a Fuel & Idle-Time Audit and Payroll CSV Export on `/summary` on branch `feat/summary-fuel-csv-export`.
- **Action:** Added `web/core/summaryExport.ts` and `web/core/summaryExport.test.ts` (`fuelCost`, `idlePercent`, `summaryToCsv` with UTF-8 BOM, RFC 4180 escaping, and formula-injection neutralization, plus `summaryFilename`), updated `web/app/ui/Summary.tsx` and `web/app/globals.css` with per-team `localStorage` fuel settings, `Idle %` and `Est. fuel` display, and a `Download CSV` button.
- **Why:** Gives owners quick idle-time visibility, distance-based fuel cost estimates without database changes, and a clean CSV export for payroll.

## 2026-12-20 19:28 +0500 | Adeel
- **Request:** Review pull request 1 from MohammadAli-14 (fuel estimate, stopped share and CSV download on the Summary page), add test cases, and merge it if it is good and breaks nothing.
- **Action:** Reviewed and merged. Fixed before merging: team names in Urdu and other scripts were lost from the file name. Renamed "Idle %" to "Stopped %", because the project says stopped everywhere and a stop can be part of the job. Removed a second copy of the status words and an unused setting. Added 8 test cases, one of which sends real API results through the export. 187 tests pass. Moved the contributor's entry above to the end of this ledger, where new entries belong. Production deploy 11 started by this push.
- **Why:** Fuel misuse is one of the problems in the PRD, and owners can use the file to pay riders.

## 2026-12-20 19:30 +0500 | Adeel
- **Request:** Protect the branch in the GitHub settings, and add a license: free to use, but credit to this repo is required.
- **Action:** Added the Apache License 2.0 with a NOTICE file that links to the repo, which anyone sharing the code must keep. Explained it in the README, and linked it from the PRD and BUILD.md. Filled in a GitHub rule, Protect main, that stops deleting and force-pushing main. It is not created yet: GitHub asks Adeel to confirm their identity first. No build or deploy.
- **Why:** People may reuse the code, and the team should get credit.

## 2026-12-20 19:33 +0500 | Adeel
- **Request:** Confirmed access on GitHub, so that the branch rule could be created.
- **Action:** The rule Protect main is active. Nobody can delete or force-push main, and normal pushes still work. This completes the entry above. No build or deploy.
- **Why:** The history of the project cannot be lost by mistake.

## 2026-12-20 19:37 +0500 | Adeel
- **Request:** Make the PRD a PDF with the logo, team members and document version, downloadable from the main GitHub page, and make Cohort 12 visible. Show it, so that changes can be named.
- **Action:** Added docs/Team-Tracker-PRD.pdf, version 1.0, with a cover page, and scripts/make-prd-pdf.py, which makes it from PRD.md. Put Pak Aspire, Cohort 12 and the download link at the top of the README, and added the cohort to the description of the repo. Waiting for Adeel's changes. No build or deploy.
- **Why:** The PRD is a deliverable, and anyone should be able to download it.

## 2026-12-20 19:39 +0500 | Adeel
- **Request:** Take the alternatives out of the PRD PDF and keep them on GitHub only. Write all technologies in the PRD, and show the main component diagrams.
- **Action:** PRD version 1.1. The compared alternatives stay in PRD.md between "GitHub only" marks, and the PDF leaves them out. Moved the three diagrams up to section 4, and started section 5 with one list of every technology. Sections 4, 6, 7 and 8 have new numbers. No build or deploy.
- **Why:** The PDF should show what was built, not what was considered.

## 2026-12-20 19:41 +0500 | Adeel
- **Request:** The cohort is Pak Angels, Cohort 12. Write the names as Mohammad Ali and Taiwo Sesede Zannu. Take the phone that recorded few points and the demo video out of the PRD.
- **Action:** Corrected the cohort and both names in the README, PRD, PDF, NOTICE, memory and the description of the repo. This corrects the entries above that say Pak Aspire, which stay as they were. PRD version 1.2 no longer mentions the two items, and the README no longer lists the video. The check of that phone stays in BACKLOG.md as work to do. No build or deploy.
- **Why:** The names must be right in a public document.

## 2026-12-20 19:48 +0500 | Adeel
- **Request:** Take two items out of the backlog, remove the sources from the PRD, keep the technology and versions short, keep diagrams 1 and 2, and describe business use cases or workflows near the start.
- **Action:** PRD version 1.3, 10 pages instead of 14. Added section 3 with use cases and main workflows. The technology section is one short table. Full versions, the options compared and the sources moved to the new docs/TECHNOLOGY.md. Diagram 3 stays in ARCHITECTURE.md only. Removed the two items from the backlog and the project memory. No build or deploy.
- **Why:** The PRD had too much detail for its readers.

## 2026-12-20 20:08 +0500 | Adeel
- **Request:** A slide deck in Google Slides with a public link: problem, technology in brief, impact, team roles, pictures of the website and the app, how to add a driver, and 2 to 3 workflows. White background, colours of the logo. Make the routes of the sample riders look real.
- **Action:** Made 12 slides and imported them into Adeel's Google Slides. Anyone with the link can view. Linked them from the README. The pictures show the real screens with made-up riders. The sample routes now follow real streets, on the branch preview-roads, which waits for the next website change. No build or deploy.
- **Why:** The presentation is needed for the hackathon.

## 2026-12-20 20:11 +0500 | Adeel
- **Request:** Add to the slides: the SchemaSpy picture, why TiDB, the free plan of Vercel, how the APK is made, and the live testing.
- **Action:** Added three slides after the technology slide, in the same Google Slides file, so the link is unchanged. It now has 15 slides. No build or deploy.
- **Why:** The presentation should show how the project was built and tested.

## 2026-12-20 20:32 +0500 | Adeel
- **Request:** Show the real rides of Daniyal and Taiwo in the slides, and mark made-up screens with a small note. Explain the problem and the solution in detail first: private riders deliver orders in Pakistan without any application or tracking, and a late order means phone calls. Order management with a portal is future scope.
- **Action:** The Google Slides file has 20 slides at the same link: the problem in three slides, the solution in two, then the screens, workflows, real rides, impact, technology, future scope and team. Screens with made-up riders say Synthetic data. The map of Nigeria is zoomed out for privacy. PRD version 1.4 and the backlog have order management as future scope. No build or deploy.
- **Why:** Adeel wants to spend the demo on the problem and the solution.

## 2026-12-20 21:41 +0500 | Adeel
- **Request:** Make a 2-minute video without voice for the hackathon, in three mini videos, one for each workflow, with the branding used so far.
- **Action:** Made three videos of 36, 46 and 38 seconds and one joined video of 2 minutes, from the real screens with synthetic riders. No live data was read or changed. They are on Adeel's PC and not in the repo. No build or deploy.
- **Why:** The hackathon asks for a demo video.

## 2026-12-20 22:15 +0500 | Adeel
- **Request:** Change the layout of the login page: show the mobile app instead of the drawn map on the left. Show a prototype first.
- **Action:** Added a clickable prototype, docs/mockups/login.html, with two versions: the website with the app in front, or the app only. The site has not changed. Waiting for Adeel's choice.
- **Why:** Visitors should see the real product before they sign in.

## 2026-12-20 22:17 +0500 | Adeel
- **Request:** Build version A of the new login page.
- **Action:** The login page shows the real website with the rider's app in front, in place of the drawn map, with sample data and the map credit. The sign-in side is unchanged. Also merged the made-up riders that follow real streets, for the local preview. All tests pass. Production deploy 12 started by this push.
- **Why:** Adeel chose version A. Visitors see the real product before they sign in.

## 2026-12-20 22:19 +0500 | Adeel
- **Request:** Continue the login page.
- **Action:** Deploy 12 failed before building, and the live site stayed as it was. The rule that skips builds compared with the version that is live, but Vercel downloads only the 10 newest commits, and that version was older. The rule is now web/scripts/skip-build.sh. It fetches the missing commit, and builds when in doubt. Tested in a copy with 10 commits. Production deploy 13 started by this push.
- **Why:** Ten commits without a website change must not stop the next deploy.

## 2026-12-20 22:25 +0500 | Adeel
- **Request:** Put the 2-minute video in the videos folder of the repo as well.
- **Action:** Added demo-videos/Team-Tracker-demo-2-minutes.mp4. All riders and routes in it are synthetic. No build or deploy.
- **Why:** The video should be with the project.

## 2026-12-22 22:48 +0500 | Adeel
- **Request:** Add the YouTube link to the README. Check recent rides, the rides on /demo and the owners who signed up with Google. Asked whether Google Analytics can be added.
- **Action:** Added the YouTube link at the top of the README. Read the rides from the live /demo. No build or deploy.
- **Why:** The video is public now.

## 2026-12-22 22:56 +0500 | Adeel
- **Request:** Add Vercel Web Analytics. Read the sign-ups and recent rides in TiDB.
- **Action:** Switched on Web Analytics in the Vercel project (free plan). Added web/app/ui/VisitCounter.tsx and core/analytics.ts, which counts a share link without its secret and never sends the part after ? or #, with 3 tests first. Updated the privacy page, EXTERNAL_SERVICES, SETUP, TECHNOLOGY and README. Read owners and rides in the TiDB SQL editor, without changing anything; the emails stay out of the repo. Production deploy 13 started by this push.
- **Why:** Adeel wants to see how many people visit the site, without cookies.

## 2026-12-22 23:01 +0500 | Adeel
- **Request:** No personal data of users may ever be part of the repo. Keep the team members' emails and LinkedIn links in the README.
- **Action:** Added the rule to memory/project.md. Checked that Web Analytics counts visits on the live site. No build or deploy.
- **Why:** The repo is public.

## 2026-12-22 23:17 +0500 | Adeel
- **Request:** Study SRDR's two real rides. Copy Tango's, Falcon's and SRDR's 21 December rides to /demo, marked as real, with SRDR's start and end hidden. Show how rides split at long stops would look, before any change.
- **Action:** Read the rides with read-only queries and made a local preview with the app's own journey code: the /demo copies, and both days as now and split at stops of 15 minutes or more. The real points and the preview stay on Adeel's PC, outside git. Nothing changed on the live site or in the database.
- **Why:** On 22 December the map showed nearby streets instead of the real road, and long stops made the day's map hard to read.

## 2026-12-22 23:26 +0500 | Adeel
- **Request:** Explain the long straight line and the missing data on SRDR's 22 December ride, ask whether the app can record in the background like ride-hailing apps, and keep notes of the issues to fix later.
- **Action:** Found one wrong point 10.4 km off the road with a claimed accuracy of 17 m, and a GPS loss from 13:37 to 16:14 with 21 minutes of no points. Added items 6 to 11 to BACKLOG.md. Made each ride in the preview clickable on its own. No build or deploy.
- **Why:** To fix them together later.

## 2026-12-22 23:30 +0500 | Adeel
- **Request:** How often does the phone save a position, would saving more often help, and show in the preview what each fix does.
- **Action:** Measured 17 to 20 seconds between saved points while moving. Added three fixes to the local preview, each to switch on in turn, and noted the results in BACKLOG.md items 6 and 7. No build or deploy.
- **Why:** To choose the fixes before changing the app.

## 2026-12-23 23:03 +0500 | Adeel
- **Request:** Fix points that were saved twice with wrong times.
- **Action:** On 23 December four uploads took 48 to 72 seconds to arrive. The server took the delay for a wrong phone clock and moved their times. When the phone sent the same points again, they were saved as second copies, 14 in all. The server now keeps times exactly as the phone recorded them. When a phone's clock is more than 10 minutes ahead, the phone keeps its points and sends them later, where before they were refused and lost. The in-memory store used in tests now works like the real table, which is why no test had caught this. The 14 copies are removed after the deploy. One production deploy, no APK build.
- **Why:** A slow connection must not change a rider's recorded times. The server cannot tell a slow upload from a wrong clock.

## 2026-12-28 22:44 +0500 | Adeel
- **Request:** A rider who leaves one vendor and joins another cannot change the team code in the app. Add this to the mobile app, and first show a mock screen.
- **Action:** Showed a mock in the chat: a Change team link while off duty, a screen for the two new codes, the new team's screen, and the message when old rides are not sent yet. No code changed, no build.
- **Why:** The join screen is reachable only on a phone that has no team, or was removed from one.

## 2026-12-28 22:56 +0500 | Adeel
- **Request:** Send everything to the database before a rider changes team, then stop updates to the old one. The new vendor never gets old rides. One vendor at a time, and going back needs the old codes again. Log this. Also: were there new sign-ups today, and how was SRDR's ride today with app 1.2.3?
- **Action:** Built Change team in the app on the branch change-team, tests first. Not committed, no build. The data review found that in two rare cases old rides could go out under the new team, and two smaller problems. All are fixed with tests. The phone's own log now also notes a change of team, without the old team's name. Read the live database with SELECT only: no new owner since 23 December. SRDR's ride: 11.5 hours, about 75 km, no crash or restart, one gap of 10 minutes without a known cause.
- **Why:** Riders change employers, and each vendor may see only the rides made for it.

## 2026-12-28 23:45 +0500 | Adeel
- **Request:** Make sure nothing is deleted in the database, run the tests, and commit.
- **Action:** Checked every DELETE in the server code. Changing team deletes nothing in the database. The Remove button for riders, there before this change, does delete that rider's rides; left as it is until Adeel decides. 104 app tests and 296 website tests pass. Committed to the branch change-team, not pushed.
- **Why:** An old vendor must keep the rides made for it.

## 2026-12-28 23:54 +0500 | Adeel
- **Request:** Remove must be a soft delete: only change the status in the database, and nothing else. Also explain refused rides, charging, other sensors and satellites.
- **Action:** Remove now fills `removed_at` on the rider and deletes nothing. The rider is hidden, their phone and codes stop, and the name can be used again. Tests first: 298 website tests pass. Added the upgrade 2026-12-28-keep-removed-riders.sql, not run on the live database. Changed the question on the Riders page, the privacy page and the docs. On the branch change-team, not committed. The SQL still needs the Database check on GitHub.
- **Why:** A vendor must not lose rides when a rider leaves.

## 2026-12-28 23:56 +0500 | Adeel
- **Request:** Commit the soft delete once it is reviewed. List every feature of the Kotlin app, and which other sensors to add.
- **Action:** The review found that TiDB does not accept one line of the upgrade, now fixed. Committed to the branch change-team, not pushed. Until the upgrade has run and the new website is live, Remove on the live site still deletes. Explained the Kotlin recorder in the chat and suggested sensors, without building any.
- **Why:** To choose the next steps for the app.

## 2026-12-29 00:10 +0500 | Adeel
- **Request:** Record a low battery, loss of internet or GPS, and possible hard braking, without showing the braking. Record the air pressure and tell the floor from it. Show it only to Adeel's own sign-in while testing. Then push. Also show the Vercel analytics.
- **Action:** The Kotlin recorder logs these on duty only, for app 1.2.4. The website estimates floors, and shows the readings under a rider's day only to owners named in the new setting `TEST_OWNERS`. Braking is collected and shown nowhere. No table changes for this. The privacy page names the new readings. Pushed to the branch change-team, not merged, no APK, no deploy. Vercel asked for a sign-in in the built-in browser, so the analytics were not read.
- **Why:** To learn from real rides first which readings can be trusted.

## 2026-12-29 00:21 +0500 | Adeel
- **Request:** Show the Vercel analytics, read in Adeel's Chrome.
- **Action:** Read only, nothing changed. Counted since 22 December: 65 visitors and 224 page views. Correction to the entry before: pushing the branch also made a Vercel preview deployment by itself. The live site did not change.
- **Why:** To see how many people use the website.

## 2026-12-29 00:35 +0500 | Adeel
- **Request:** Go live.
- **Action:** Ran the upgrade 2026-12-28-keep-removed-riders.sql on the live TiDB, with the same number of rows before and after. Merged change-team to main, which deploys the website: soft remove, test readings for owners in `TEST_OWNERS`, and the privacy page. No APK. The reviews found one more fault, logs of the same millisecond in the wrong order, fixed before the merge. Correction to the entry before: Vercel skipped the branch, so there was no preview deployment.
- **Why:** So that Remove no longer deletes rides.

## 2026-12-29 00:42 +0500 | Adeel
- **Request:** Say what 1.2.4 contains before building it. Add Adeel's sign-in to `TEST_OWNERS` on Vercel.
- **Action:** Listed the contents in the chat, nothing built. Added the setting for Production. The redeploy that makes it work waits for Adeel, because Vercel asks for a code sent by email.
- **Why:** To see the test readings on the website.

## 2026-12-29 00:46 +0500 | Adeel
- **Request:** Show possible hard braking with its position to Adeel's sign-in too, for testing. Build 1.2.4. Put a picture of the newest app, with Change team, on the sign-in page.
- **Action:** Testers see possible hard braking in the test readings and on the map. The place comes from the positions around that time, so the logs still hold none. New picture of the off duty screen of 1.2.4 with made-up names. Version set to 1.2.4, release notes written. The APK is built on GitHub as a test version, and riders are not told about it yet.
- **Why:** To test the app end to end on a real phone.

## 2026-12-29 00:57 +0500 | Adeel
- **Request:** Use the picture with the green background on the sign-in page.
- **Action:** New picture of the on duty screen of 1.2.4, with made-up names. Change team is not on it, because the app shows that link only off duty. The website with hard braking for testers went live before this, and the 1.2.4 test build was started on GitHub. Hard braking is placed by the clock of the positions, since a phone's own clock may be off.
- **Why:** He likes the green screen better.

## 2026-12-29 01:02 +0500 | Adeel
- **Request:** Explain which location blending the app uses, what happens without internet, and whether direct GPS was considered. Nothing to build.
- **Action:** Answered only: Google's fused location at high accuracy, positions kept on the phone without internet, direct GPS only worth it as a backup. The 1.2.4 build finished as a test version, signed with the same key as 1.2.3. The main download stays 1.2.3.
- **Why:** To understand the recorder while testing.

## 2026-12-29 01:06 +0500 | Adeel
- **Request:** Give 1.2.4 to all riders, and use it everywhere.
- **Action:** 1.2.4 becomes the main download on GitHub and on the website, and phones with an older app are told about it. Documents changed to match. It was not tried on a real phone before this.
- **Why:** It records the same way as 1.2.3, and lets riders change the team.

## 2026-12-29 23:53 +0500 | Adeel
- **Request:** Several questions during 29 December, with nothing to build: whether Wi-Fi names help to find the place, what a WhatsApp connection needs and costs, why a phone has no air pressure reading, how trackers with a SIM and OBD devices work, and which features Traccar has that this project has not.
- **Action:** Answered in the chat. No code, account or service was added.
- **Why:** To learn what is possible before choosing.

## 2026-12-29 23:53 +0500 | Adeel
- **Request:** Check the day's rides and the new readings. Improve hard braking, or drop it, but without many app versions.
- **Action:** Read the live data only. Most possible brakings were normal traffic. Decided: a later app detects braking, sharp turns and top speed from the speed, looks at the GPS every second while moving, and never uses how the phone tilts. Not built, a mock comes first.
- **Why:** False warnings are worse than none.

## 2026-12-29 23:53 +0500 | Adeel
- **Request:** For every owner: average and top speed for the day and each ride, replay at 120 times, three speed colours, buttons for arrows and for start and end, a clean map when all rides show, icons for battery, internet, location and GPS problems, a low battery in the list of riders, and no test readings any more. Push the website first. Then mocks of the history in the rider app and of braking.
- **Action:** Approved on mocks with real days, which stay on the PC. Built with tests and tried on computer and phone size. Problems of the phone now come with the day, so the page asks the server once instead of twice. The app is unchanged, and no APK was built.
- **Why:** Owners should see how a day went without studying the map.

## 2026-12-30 00:27 +0500 | Adeel
- **Request:** Approved the History and braking screens. Build the next app, and say when the website changes are live. Always write the test first, then the code.
- **Action:** The website changes of 29 December are live. App 1.3.0 is written, tests first: History, average and top speed for the rider, and hard braking, sharp turns and sudden speed-ups from the speed only. Reviews found wrong totals on the day of the update and with a wrong phone clock, and positions missing around a braking. All fixed, with tests that failed first. It will be a test build, not the main download.
- **Why:** The battery use of the GPS every second must be measured on a real ride before all riders get it.

## 2026-12-30 00:27 +0500 | Adeel
- **Request:** Rides before and after End duty were shown as one ride with one replay. Also start a new ride after 10 to 20 minutes without moving.
- **Action:** End duty now ends a ride. A new ride starts after 10 minutes without moving, before 15, and after 10 minutes without data. Checked on the real days, reading only.
- **Why:** The rider was far away by then, so one replay joined two places.

## 2026-12-30 00:27 +0500 | Adeel
- **Request:** The demo page needs the replay. Take all real trips off it and show made-up rides that follow the pattern of real ones, without speeds.
- **Action:** To be built next, and shown to Adeel before it goes live. Nothing will be deleted from the database.
- **Why:** Real rides should not be public any more.

## 2026-12-30 00:40 +0500 | Adeel
- **Request:** A day with one evening ride looked wrong too. It is fine to have no replay when the rider has not moved.
- **Action:** The map marked the start of that day at a duty in the night that stood still. With one ride, the marks are now those of the ride, and it has its own card and replay beside the other duties. A day without riding offers no replay. Checked on the real day, reading only.
- **Why:** The ride itself was right, but the map told another time.

## 2026-12-30 00:55 +0500 | Adeel
- **Request:** Made-up rides with replay on the demo, without speeds, and no real trips.
- **Action:** Built, tests first: seven made-up riders on public roads, two weeks up to now, with replay of a duty or a ride. The option to show a real team on the demo is gone, with its API. Nothing was deleted from the database, and no column was changed. Waits for Adeel's yes before it goes live.
- **Why:** Visitors should see what the website does without seeing where real people were.

## 2026-12-30 01:00 +0500 | Adeel
- **Request:** Build the next app, and fix the rides on the website.
- **Action:** The ride fixes and the days for the app's History went live after a data review, a test review and a release check, without blockers. Then one APK of 1.3.0 was started on GitHub as a test build. The main download stays 1.2.4.
- **Why:** The app's History needs the website first. Other riders get 1.3.0 only after the battery is measured on a real ride.

## 2026-12-30 01:10 +0500 | Adeel
- **Request:** Push the new demo page live.
- **Action:** Adeel approved the demo with made-up rides and replay. A data review, a test review and a release check run first, then it goes to `main`.
- **Why:** It replaces the real trips that the public demo still shows.

## 2026-12-30 00:47 +0500 | Adeel
- **Request:** Make 1.3.0 the default download, as all tests pass. Adeel tests it on 31 December.
- **Action:** The made-up demo is live, and no real trip is on it. App 1.3.0 becomes the main download on GitHub and on the website, and phones with an older app are told about it. Documents changed to match. It was not tried on a real phone before this, and its battery use is not measured.
- **Why:** Adeel's decision. It replaces the plan to measure the battery before other riders get it.
- **Correction:** The three entries before this one, marked 00:55, 01:00 and 01:10, were written before 00:46. Their order is right.

## 2026-12-30 22:45 +0500 | Adeel
- **Request:** An About us page with the reason, the team and Pak Angels, Cohort 12. The version of the website in the footer. No end date for the beta. Review the analytics, today's rides and new accounts. Explain why nothing was recorded when location was off, and why duty did not start by itself. Build nothing in the app yet.
- **Action:** Built the page, the footer (website 2.1.0) and the texts, tests first. Not live before Adeel's yes. The live data was only read. Two causes found in the app: Start duty waits for location and starts nothing without it, and duty does not start by itself again in the same duty hours after End duty.
- **Why:** Visitors should know who made this and why. The app part waits for a talk with Adeel.

## 2026-12-30 22:52 +0500 | Adeel
- **Request:** Add fleet management to About us and the beta phase to the privacy page. Show how the warning for location off would look and sound. Check one ride of another team, with a replay for testing. Nothing goes live yet.
- **Action:** Both pages changed on the branch. A mock of the warning with sounds was shown. The replay ran on Adeel's PC only, from data that was only read. Its log suggests that Android had put the app to sleep for over 3 hours on duty.
- **Why:** Adeel decides on the app changes after seeing them.

## 2026-12-30 23:02 +0500 | Adeel
- **Request:** Approved the warning sound and the About us page. Show how Android asks for unrestricted battery use, and explain how to deal with phones that put the app to sleep, or where it is never opened. No 30-minute pause after End duty. Build nothing until the fixes are understood.
- **Action:** Explained, with a mock of the setup. Nothing was built.
- **Why:** The features are discussed first and built together, so there are few app versions.

## 2026-12-30 23:06 +0500 | Adeel
- **Request:** Autostart must be part of the app. After End duty only the rider's tap starts duty again on the same day. The warning sounds at once, after 2 and after 5 minutes. Show which settings screens would open.
- **Action:** Decisions noted in `memory/project.md`, and a mock of the settings screens shown. Nothing was built.
- **Why:** Riders must be able to do this without help.

## 2026-12-30 23:10 +0500 | Adeel
- **Request:** What is waiting on Adeel? Then: check the day's rides made with app 1.3.0, and finalize everything before building.
- **Action:** Checked the rides, read only: recorded without missing parts. Both sudden speed-ups that day began from a standstill or a slow roll, and at least one was a wrong GPS speed. The list for the next app version is in `BACKLOG.md`. Nothing was built.
- **Why:** One agreed list, so there are few app versions.

## 2026-12-30 23:17 +0500 | Adeel
- **Request:** Check whether automatic start is on for Adeel's team. Approved: the warning when location is switched off during duty, leaving out weak speed-ups, the morning reminder and the one-time setup in a new app version. What happens without internet? Show a mock of the warnings on the website.
- **Action:** Setting checked, read only. The list in `BACKLOG.md` updated and the mock shown. Nothing was built.
- **Why:** The list is agreed before the build.

## 2026-12-30 23:35 +0500 | Adeel
- **Request:** The mocks for the website and the functions of the app are approved. Test first, then build.
- **Action:** App 1.4.0 and the warnings on the website written on the branch, each after its failing tests: the warning with sound when location is off, the reminder, the setup, stricter speed-ups, and the four warnings with the phone checklist. The database needs a new upgrade script, which was not run. Nothing is live and no APK was built.
- **Why:** A route was lost because location was off and nobody noticed.

## 2026-12-30 23:47 +0500 | Adeel
- **Request:** The page to get the app must name the permissions clearly, and say why each is needed.
- **Action:** Added on the branch, not live. A test compares the list with the permissions of the app itself, so none can be left out later.
- **Why:** Riders should know what they allow.

## 2026-12-31 00:07 +0500 | Adeel
- **Request:** Put the website live, build the mobile app and make it the main download. Adeel tests the warning sound, Autostart and the rest on a real phone.
- **Action:** Database upgrade `2026-12-31-phone-news.sql`, website 2.1.0 and app 1.4.0 released. The APK workflow now looks for a function that 1.4.0 has.
- **Why:** The approved list is finished, and only a real phone can show the rest.

## 2026-12-31 00:36 +0500 | Adeel
- **Request:** First test of app 1.4.0. Keep the check for a sleeping app in the backlog. The warning for location off is too easy to miss: continuous sound and vibration for 10 to 15 seconds or more, which the rider can switch off.
- **Action:** The phone's reports checked, read only: all settings arrived, and location off and on were noted at the right times. Both points and a repeated report are in `BACKLOG.md` under "Next app version". Nothing was built.
- **Why:** Fixes are collected into one next version.

## 2026-12-31 00:48 +0500 | Adeel
- **Request:** The live page does not load. Was it tested before going live?
- **Action:** Signed in, it had been tested only on Adeel's PC with made-up riders, not on the live site. The cause was not the update: Adeel's Chrome could not use WebGL2, which the map needs, and that one error took the whole page down. Website 2.1.1 shows a note in place of the map and keeps the rest.
- **Why:** A problem with the map must not hide the riders.

## 2026-12-31 00:59 +0500 | Adeel
- **Request:** Users cannot be told to change a browser setting. Fix the issue and the case itself. What is the "3D map", and why did the page break when nothing was changed?
- **Action:** Built a simple map that draws the same free map data without WebGL2 (`web/app/ui/FlatMap.ts`, `web/core/flatMap.ts`). The page uses it by itself when WebGL2 is missing or lost. It is part of website 2.1.1. The normal map is the same as before. The two libraries it needs, `pbf` and `@mapbox/vector-tile`, came with MapLibre already.
- **Why:** The page had always needed WebGL2, so any browser without it failed.

## 2026-12-31 01:19 +0500 | Adeel
- **Request:** Go live without waiting for GitHub. Make a QA plan so this does not happen again, and test thoroughly.
- **Action:** Website 2.1.1 went live at about 01:15. GitHub's check had not started because of delays at GitHub, so Adeel decided to go without it. All other tests had passed. Adeel confirmed the live site works, on the demo and signed in. Wrote `docs/QA.md` and `web/scripts/check-pages.mjs`, which uses every page in a real Chrome with and without 3D graphics. It fails on 2.1.0 with the same error Adeel saw. GitHub runs it on every push.
- **Why:** The tests covered only the logic, and no page was ever opened in a browser by a test.

## 2026-12-31 22:52 +0500 | Adeel
- **Request:** Check GitHub's result and today's automatic start for Falcon. Any other rides today?
- **Action:** All six jobs of the Checks passed on the QA plan, the new browser test included. The automatic start was not tested today: all duties of the day were started with the button, and End duty at 7:53 AM rules out an automatic start until 7 AM the next day, as agreed. Android stopped the app once during a duty, and recording was back after 9 seconds. No other rider had a duty. Nothing was changed.
- **Why:** The automatic start of 1.4.0 still needs a real drive.
