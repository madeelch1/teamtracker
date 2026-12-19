# Team Tracker: product requirements (draft)

**Status:** draft for discussion. Implementation has not started and must not start until the team approves this document.

Each item is marked **Agreed** (Adeel said so) or **Proposed** (a recommendation awaiting approval).

## 1. Problem

In Pakistan and many developing countries, people hire private drivers and teams of bike riders but can't see where they are during the job. Vehicle trackers are not commonly used, so the owner's only option is to keep calling. The calls interrupt the work, and the answers can't be checked. Time is lost on unexplained stops, and fuel is spent on routes nobody can verify.

## 2. Solution

Riders and drivers install an Android app as a requirement of the job. It records their location in the background and sends it to our server. The owner opens a website to see where everyone is, the path each person took, how long each trip took and how long they spent at each stop.

| Problem | How it helps |
|---|---|
| Constant phone calls | Latest location of every rider on one map |
| Wasted time | Duration of each trip and each stop |
| Fuel misuse | The actual path and estimated distance, to compare with fuel claims |

The app shows routes and distance. It does not measure fuel.

## 3. Scope

| # | Feature | Status |
|---|---|---|
| 1 | Android app for riders and drivers, shared by the owner as an APK file | Agreed |
| 2 | Background location, synced about every 30 seconds | Agreed |
| 3 | Website where the owner sees everything | Agreed |
| 4 | Latest location of each rider on a map | Agreed |
| 5 | Journey path on a map | Agreed |
| 6 | Time taken from point A to point B | Agreed |
| 7 | Time spent at each place | Agreed |
| 8 | Owner adds one or more riders, who join with a team code and a rider code | Agreed |
| 8a | Tracking runs only between **Start duty** and **End duty**, which the rider taps | Agreed |
| 9 | One admin password protects adding riders, creating new codes and removing riders. No owner accounts. | Agreed |
| 10 | Points saved on the phone when offline and sent when internet returns, even the next day | Agreed |
| 11 | Estimated distance per trip, and the day's total in km and miles | Agreed |
| 11a | Every stop of the day listed with arrival time, leaving time and length, and numbered on the map | Agreed |
| 12 | Judges open the dashboard from a link, with no login | Agreed |
| 13 | The page is at `/demo` and shows live riders under code names. Hackathon only, to be removed before any production version. | Agreed |
| 14 | Visitors to `/demo` can view but not add, change or delete | Agreed |
| 15 | One team for the hackathon | Agreed |

**Later, for production:** each owner signs up and sets up their own team, with a private dashboard. Resend would send the login emails.

**Out of scope:** iPhone app, owner mobile app, Play Store release, fuel measurement, job assignment, chat, payments, route planning, alerts.

## 4. How a rider registers

**Agreed:** joining by code, for one rider or many, using two codes. No SMS, email or password for riders.

| Code | Belongs to | Purpose |
|---|---|---|
| Team code | The owner's team, same for every rider | Puts the rider in the right team |
| Rider code | One rider, unique within the team | Says which rider this phone belongs to |

**Proposed details**

1. The team code is created once, when the project is set up.
2. Owner clicks **Add rider** and enters a name. The website creates a 6-digit rider code.
3. The website shows one message to copy into WhatsApp, with the APK link and both codes.
4. Rider installs the app, reads what will be tracked, agrees, and enters both codes once.
5. The server links that phone to the rider and gives the app a secret token, kept in the phone's secure storage.
6. The app sends that token with every upload. All journey data is stored in TiDB (**Agreed**), and the owner sees every rider in the team on one dashboard (**Agreed**).

A rider code works for one phone. If the rider changes phone, the owner clicks **New code** and the old phone stops working. Wrong attempts are limited so codes cannot be guessed.

## 5. Recommended stack

| Part | Choice | Why |
|---|---|---|
| Website and API | Next.js (TypeScript) on Vercel | One project for both. Vercel was Adeel's choice. |
| Database | TiDB Cloud Starter | Adeel's choice. Free quota of 5 GiB row storage and 50 million request units a month per instance. |
| Database access | Drizzle ORM with TiDB's serverless driver | Connects over HTTP, which suits Vercel functions. The driver is in beta; a standard MySQL connection is the fallback. |
| Android app | React Native with Expo, built as an APK | TypeScript across the whole project, with background location support |
| Map | MapLibre with OpenFreeMap | See section 6 |
| Address | Vercel's free address first. `teamtracker.maloomat.pk` later. | Nothing to set up at the start. A subdomain leaves the existing website and email untouched. |
| Admin access | One password, stored as a secret setting in Vercel | Simplest protection for a single team. Never committed to the repo. |
| Login email | Resend, production only | Not needed for the hackathon. Free plan: 3,000 emails a month, 100 a day. |
| Tests | Node's built-in test runner | Nothing to install. Tests are written before the code. |
| APK build | GitHub Actions, started by hand | Nothing installed on our computers, and limited build credits |
| Design | Clean and light style (working choice). One `DESIGN.md` plus the UI UX Pro Max skill | See section 7 |

**Native Kotlin** is the main alternative for the Android app. It gives more control over background work, but adds a second language. We switch to it only if the Expo app fails the test in section 10.

**TiDB Cloud Zero**, the database PingCAP offers for AI agents, is not recommended here. It is disposable and expires after up to 30 days unless claimed. Starter is the safer place for project data.

## 6. Map

| Option | Free allowance | Sign-up | Verdict |
|---|---|---|---|
| **OpenFreeMap with MapLibre** | No limit on map views or requests | None, no API key | **Recommended** |
| Mapbox | 50,000 map loads a month | Account | Good backup |
| MapTiler | 5,000 sessions a month | Account, no card | Pauses when used up |
| Google Maps | 10,000 map loads a month | Billing expected for production | Familiar, but more setup |
| OpenStreetMap's own tile server | Best effort | None | Access can be withdrawn at any time |

We only need to draw markers and lines from our own GPS points, so no paid routing service is required. OpenFreeMap has no uptime guarantee, so the map address should be a setting we can change. Check how well it covers the demo area before committing.

Stops will appear as map pins with times. Showing street or place names would need an extra address lookup service and is not in scope.

## 7. Design sources

- **awesome-design-md:** a collection of `DESIGN.md` files based on well-known websites. Choose one as a starting point and adapt it. Do not copy another company's logo or brand.
- **ui-ux-pro-max-skill:** an AI skill that generates a design system from a project description.

Use the skill to produce our design system, then keep the result in a single `DESIGN.md` so the website and app match. Both repositories are MIT licensed. Review the skill's contents before installing it.

## 8. Workflows

Screens, steps and rules are in [WORKFLOWS.md](WORKFLOWS.md). Components and the APK build are in [ARCHITECTURE.md](ARCHITECTURE.md).

Key facts behind them:

- Android lets an app that starts location tracking while open carry on in the background, as long as a notification stays visible. Expo supports this without asking for the stricter "allow all the time" permission.
- If the rider closes the app from recent apps or force-stops it, tracking may stop, depending on the phone brand.
- Every point has its own ID and keeps the time it was recorded, so late or repeated uploads stay correct.

## 9. Data

| Table | Holds |
|---|---|
| riders | Team, name, status |
| teams | Name, team code |
| rider_codes | Rider, hashed code, used time |
| devices | Rider, hashed token, last seen |
| shifts | Rider, start, end |
| location_points | Point ID, shift, latitude, longitude, accuracy, speed, recorded time, received time |

Trips and stops are calculated from `location_points`, so the rules can change without losing data.

**Estimated load:** 10 riders working 8 hours a day for 30 days, uploading every 30 seconds, make about 288,000 requests a month. Vercel's free plan includes 1,000,000.

## 10. Risks

| Risk | Response |
|---|---|
| Android stops the app in the background. Expo states that tracking stops if the user terminates the app, and behaviour varies by phone brand. | Test first, on the team's real phones. Show a visible notification, guide the rider through battery settings, and show the owner "last seen". |
| Rider turns off GPS, internet or the app | Owner sees "last seen" and gaps. The app cannot prevent it. |
| Riders' location is sensitive personal data | Clear consent, tracking only while on duty, public page shows code names only. A code name does not hide where a person lives, so each tracked person must agree to be shown publicly and should start and end duty away from home. |
| Vercel's free plan may restrict commercial use | Check the terms before any use beyond the hackathon |

## 11. Build order

The team has about 12 to 18 hours in total, and everything is built with AI in one session.

| Phase | Work | Done when |
|---|---|---|
| 0 | Approve scope, workflows and look | Adeel approves |
| 1 | Core logic with tests first, then a small tracking app built by GitHub | A phone with the screen locked records a 30-minute ride |
| 2 | Database, API and joining by code | A phone joins and its points reach TiDB |
| 3 | `/demo`: live map and path | A real ride shows on the live site |
| 4 | Trips, stops, distance and offline sync | Times match a ride timed by hand |
| 5 | `/admin`, `/get-app` and design polish | A judge can use it unaided |
| 6 | Record the demo video, final check | All deliverables ready |

Phases 2 and 3 can go ahead while the ride test runs. If time runs short, cut from phase 5 first.

**Deliverables:** PRD, high-level architecture diagram, repo link, recorded demo video, live working application.

## 12. Open questions

1. Which Android phones can we test on?

## Sources

Checked on 2026-12-20.

- [Expo Location](https://docs.expo.dev/versions/latest/sdk/location/) and [building APKs](https://docs.expo.dev/build-reference/apk/)
- [Android location permissions](https://developer.android.com/develop/sensors-and-location/location/permissions)
- [Vercel Hobby plan](https://vercel.com/docs/plans/hobby)
- [TiDB Cloud Starter pricing](https://www.pingcap.com/tidb-cloud-starter-pricing-details/), [TiDB Cloud Zero](https://zero.tidbcloud.com/) and [TiDB serverless driver](https://github.com/tidbcloud/serverless-js)
- [Drizzle with TiDB](https://orm.drizzle.team/docs/connect-tidb)
- [Resend pricing](https://resend.com/pricing) and [test domain limits](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)
- [OpenFreeMap](https://openfreemap.org/), [Mapbox pricing](https://www.mapbox.com/pricing), [MapTiler pricing](https://www.maptiler.com/cloud/pricing/), [Google Maps pricing](https://developers.google.com/maps/billing-and-pricing/pricing) and [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/)
- [awesome-design-md](https://github.com/voltagent/awesome-design-md) and [ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)
