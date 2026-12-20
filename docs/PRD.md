# Team Tracker: product requirements

This project was created in the hackathon of **Pak Aspire, Cohort 12**.

**Document version:** 1.1, 20 December 2026

**Status:** version 2 of the application is built and live. A first real ride of 9 km was recorded without gaps. The rest of the ride test and the demo video are still to be done.

| | |
|---|---|
| Live application | https://teamtracker-eosin.vercel.app |
| Public demo | https://teamtracker-eosin.vercel.app/demo |
| Android app | https://teamtracker-eosin.vercel.app/get-app |
| Code | https://github.com/madeelch1/teamtracker |
| License | [Apache License 2.0](../LICENSE). Free to use, with credit to the repo. |
| Architecture diagrams | Section 4, and [ARCHITECTURE.md](ARCHITECTURE.md) |

### Team

| Name | Role | LinkedIn | Email |
|---|---|---|---|
| **Muhammad Adeel Chaudhry** | Team Lead | [LinkedIn profile](https://linkedin.com/in/muhammadadeelchaudhry) | [madeelch1@gmail.com](mailto:madeelch1@gmail.com) |
| **Daniyal Hassan** | Team member | [LinkedIn profile](https://www.linkedin.com/in/syed-daniyal-hassan/) | [daniyal.hass@gmail.com](mailto:daniyal.hass@gmail.com) |
| **Taiwo sesede zannu** | Team member | [LinkedIn profile](https://www.linkedin.com/in/sejoro-mauton-zannu-047181203/) | [zannutaiwo73@gmail.com](mailto:zannutaiwo73@gmail.com) |
| **Mohammed Ali** | Team member | [LinkedIn profile](https://www.linkedin.com/in/mohammedali-dev) | [mohammedali5072008@gmail.com](mailto:mohammedali5072008@gmail.com) |

## 1. Problem

In Pakistan and many developing countries, people hire private drivers and teams of bike riders but can't see where they are during the job. Vehicle trackers are not commonly used, so the owner's only option is to keep calling. The calls interrupt the work, and the answers can't be checked. Time is lost on unexplained stops, and fuel is spent on routes nobody can verify.

## 2. Solution

Riders and drivers install an Android app as a requirement of the job. It records their location in the background and sends it to our server. The owner opens a website to see where everyone is, the path each person took, how long each trip took and how long they spent at each stop.

| Problem | How it helps |
|---|---|
| Constant phone calls | Latest location of every rider on one map |
| Wasted time | Duration of each trip and each stop |
| Fuel misuse | The actual path and estimated distance, to compare with fuel claims |

The app shows routes and distance. It does not measure fuel. It can estimate the cost from the distance, the fuel price and the kilometres per litre the owner enters.

## 3. Scope

Everything below was agreed by Adeel and is built. Items marked * still need the full ride test on a real phone.

| # | Feature |
|---|---|
| 1 | Android app for riders and drivers, shared by the owner as an APK file |
| 2 | Background location, synced about every 30 seconds * |
| 3 | Website where the owner sees everything |
| 4 | Latest location of each rider on a map |
| 5 | Journey path on a map * |
| 6 | Time taken from point A to point B * |
| 7 | Time spent at each place, with every stop listed and numbered on the map * |
| 8 | Estimated distance per trip, and the day's total in km and miles * |
| 9 | Points saved on the phone when offline and sent when internet returns, even the next day * |
| 10 | Riders join with a team code and a rider code |
| 11 | Tracking only between **Start duty** and **End duty**, which the rider taps |
| 12 | Break and Resume, with hours worked today, this week and in total |
| 13 | Owners sign in with Google and see only their own teams |
| 14 | An owner can have up to 10 teams and switch between them |
| 15 | Summary page with hours, distance, stops, share of time stopped and breaks per rider and for the team. It has a fuel cost estimate and a spreadsheet (CSV) download. |
| 16 | Share one rider's live location by link, for 4 hours, with Stop sharing |
| 17 | Public demo at `/demo`, with no login and view only, so judges can try it |
| 18 | The demo shows all rides of teams whose owner opted in, by rider or by day, one ride at a time. Riders appear under code names. |

The demo is for the beta only. It stops by itself after 18 January 2027.

An owner's riders are expected to be in one region, so the map opens on that owner's riders.

**Later:** see the [roadmap](#12-future-roadmap).

**Out of scope:** iPhone app, owner mobile app, Play Store release, fuel measurement, job assignment, chat, payments, route planning, alerts.

## 4. Architecture and workflows

Three diagrams follow: how the parts work together, how a GPS point reaches the map, and who can use the API.

Components, the repo layout and the APK build are described in [ARCHITECTURE.md](ARCHITECTURE.md). Screens, steps and rules are in [WORKFLOWS.md](WORKFLOWS.md).

Key facts:

- Android lets an app that starts location tracking while open carry on in the background, as long as a notification stays visible. Expo supports this without asking for the stricter "allow all the time" permission.
- If the rider closes the app from recent apps or force-stops it, tracking may stop, depending on the phone brand.
- Every point has its own ID and keeps the time it was recorded, so late or repeated uploads stay correct.

### How the parts work together

![High-level component diagram](diagrams/1-components.png)

### From the phone to the map, also offline

![How a GPS point reaches the map, with and without internet](diagrams/2-journey-of-a-point.png)

### Who can use the API

![What each caller needs and what it can reach](diagrams/3-api-access.png)

## 5. Technology stack

Every technology in the project. Versions are the exact ones installed on 2026-12-20.

### All technologies

| Layer | Technologies |
|---|---|
| Languages | TypeScript, SQL, HTML, CSS, JavaScript, Python, PowerShell, YAML |
| Website and API | Next.js, React, React DOM, MapLibre GL JS, TiDB serverless driver, Geist font |
| Android app | React Native, React, Expo SDK, expo-location, expo-task-manager, expo-sqlite, expo-secure-store, expo-crypto, expo-constants, react-native-safe-area-context |
| Data | TiDB Cloud Starter, SQLite, SchemaSpy |
| Map | OpenFreeMap, OpenStreetMap data, OpenMapTiles layout |
| Sign-in and security | Google Identity Services, OpenID Connect, JWT (RS256), HMAC-SHA-256, AES-256-GCM, HTTPS |
| Hosting | Vercel, TiDB Cloud on AWS, Google Cloud, GitHub Releases |
| Tests and builds | Node.js, Node.js test runner, TypeScript compiler, npm, GitHub Actions, Java, Gradle, Kotlin, Docker, MySQL, mysql2, Git, GitHub |
| Design and AI tools | Claude Code, UI UX Pro Max, Excalidraw, Mermaid, SVG |

The tables below give the version and purpose of each one.

### Languages

| Language | Used for |
|---|---|
| TypeScript | Website, API and Android app |
| SQL | Database tables and queries |
| HTML and CSS | Website pages. Plain CSS, no CSS framework. |
| JavaScript, Python and PowerShell | Small helper scripts for icons, mock screens and secrets |
| YAML | GitHub Actions workflows |

### Website and API

| Technology | Version | Used for | License |
|---|---|---|---|
| Next.js (App Router) | 16.5.3 | Website pages and API in one project | MIT |
| React and React DOM | 19.3.1 | Screens | MIT |
| MapLibre GL JS | 6.23.0 | Draws the map, routes and riders | BSD-3-Clause |
| TiDB serverless driver (`@tidbcloud/serverless`) | 0.3.0 | Sends SQL to the database over HTTPS | Apache-2.0 |
| Geist | Not versioned | Website font, loaded through Next.js | OFL-1.1 |

### Android app

| Technology | Version | Used for | License |
|---|---|---|---|
| React Native | 0.88.2 | Android app from TypeScript code | MIT |
| React | 19.3.0 | Screens | MIT |
| Expo SDK | 58.1.4 | App framework and access to phone features | MIT |
| expo-location | 58.0.24 | GPS, also with the screen locked, with a visible notice | MIT |
| expo-task-manager | 58.0.16 | Runs the recording task in the background | MIT |
| expo-sqlite | 58.0.19 | Keeps points on the phone until the server confirms them | MIT |
| expo-secure-store | 58.0.4 | Keeps the phone's secret token safe | MIT |
| expo-crypto | 58.0.9 | Makes a unique ID for every point | MIT |
| expo-constants | 58.0.16 | Reads the app version and server address | MIT |
| react-native-safe-area-context | 5.11.1 | Keeps content clear of the status bar | MIT |

The app runs on Android 7 or newer.

### Data

| Technology | Used for |
|---|---|
| TiDB Cloud Starter (MySQL compatible), AWS Singapore | Owners, teams, riders, shifts, GPS points and shared links |
| SQLite | Unsent points on the rider's phone |
| SchemaSpy | Database documentation and table diagram |

The SQL is written by hand, without an ORM.

### Sign-in and security

| Technology | Used for |
|---|---|
| Google Identity Services | Owner sign-in with OpenID Connect. Google sends a JWT, and the server checks its RS256 signature. No passwords are stored. |
| HMAC-SHA-256 | Signs the owner's session cookie, and scrambles phone tokens and shared links before they are stored |
| AES-256-GCM | Encrypts rider codes in the database |
| HTTPS | All traffic between the phone, website, API and database |

### Hosting and outside services

| Service | Used for | Cost |
|---|---|---|
| Vercel | Runs the website and API, in Singapore | Free plan |
| TiDB Cloud | Runs the database | Free quota, $0 spending limit |
| OpenFreeMap | Street map tiles, made from OpenStreetMap data with the OpenMapTiles layout | Free, no key |
| Google Cloud | Sign-in client | Free |
| GitHub | Code, APK builds and APK downloads | Free for public repos |

Every address is listed in [EXTERNAL_SERVICES.md](EXTERNAL_SERVICES.md).

### Tests and builds

| Technology | Version | Used for |
|---|---|---|
| Node.js | 24 | Runs the tests, tools and builds |
| Node.js test runner | Part of Node.js | 187 automatic tests |
| TypeScript compiler | 7.1.2 website, 6.0.3 app | Finds type errors |
| npm | Comes with Node.js | Installs libraries |
| GitHub Actions | Ubuntu machines | Builds the APK and checks the database, started by hand |
| Java (Eclipse Temurin), Gradle and Kotlin | 17, 9.4.1 and 2.2.10 | Builds the Android app, on GitHub only |
| Docker | TiDB 8.5.3, MySQL 8.4 | Tests the SQL on a real TiDB and makes the SchemaSpy pages, on GitHub only |
| mysql2 | 3.27.0 | Connects the database tests to TiDB. Not in the live website. |
| Git | | Version history |

### Design and AI tools

| Tool | Used for |
|---|---|
| Claude Code (Anthropic) | Wrote most of the code, tests and documents, directed by Adeel |
| UI UX Pro Max skill | Starting point for the design rules |
| Excalidraw | Architecture diagrams |
| Mermaid | Smaller diagrams in the documents |
| SVG | Logo and favicon |

The running application does not use AI.

<!-- GitHub only: not in the PDF -->

### Main choices and alternatives

| Choice | Why | Alternative |
|---|---|---|
| React Native with Expo | One language for the whole project | Native Kotlin gives more control over background work. We switch only if the ride test fails. |
| TiDB Cloud Starter | Adeel's choice, with a free quota of 5 GiB row storage and 50 million request units a month | TiDB Cloud Zero, which expires after up to 30 days |
| Vercel | Adeel's choice, website and API together | |
| GitHub Actions for the APK | Nothing to install on our computers | Expo's build service, which needs an account |

<!-- End of GitHub only -->

## 6. How a rider registers

Riders join by code, for one rider or many, using two codes. No SMS, email or password for riders.

| Code | Belongs to | Purpose |
|---|---|---|
| Team code | The owner's team, same for every rider | Puts the rider in the right team |
| Rider code | One rider | Says which rider this phone belongs to |

The owner can always see both codes. A rider code keeps working until the owner makes a new one. Only the newest phone to join stays linked. Wrong attempts are limited so codes cannot be guessed. The steps are in [WORKFLOWS.md](WORKFLOWS.md).

## 7. Map

The street map comes from OpenFreeMap and is drawn by MapLibre GL JS. It is free, has no limit on map views, and needs no account or API key. Karachi was checked and is well covered.

We only draw markers and lines from our own GPS points, so no paid routing service is required. Stops appear as numbered points on the map, with times in the list. Showing street or place names would need an extra address lookup service and is not in scope.

<!-- GitHub only: not in the PDF -->

### Map options compared

| Option | Free allowance | Sign-up | Verdict |
|---|---|---|---|
| **OpenFreeMap with MapLibre** | No limit on map views or requests | None, no API key | **Used** |
| Mapbox | 50,000 map loads a month | Account | Backup |
| MapTiler | 5,000 sessions a month | Account, no card | Pauses when used up |
| Google Maps | 10,000 map loads a month | Billing expected for production | Familiar, but more setup |
| OpenStreetMap's own tile server | Best effort | None | Access can be withdrawn at any time |

OpenFreeMap has no uptime guarantee, so Mapbox is the backup.

<!-- End of GitHub only -->

## 8. Design

Clean and light, in green and white, with blue only for routes. The rules are in [DESIGN.md](../DESIGN.md). Adeel approved the [mock screens](mockups/v2.html) and the [demo page mock](mockups/demo.html) before they were built.

The UI UX Pro Max skill gave the starting point. The awesome-design-md collection was looked at as a reference. Both are MIT licensed.

## 9. Data

Seven tables: owners, teams, riders, shifts, points, shares and failed attempts. See [DATABASE.md](DATABASE.md).

Trips and stops are calculated from the points, so the rules can change without losing data.

**Estimated load:** 10 riders working 8 hours a day for 30 days, uploading every 30 seconds, make about 288,000 requests a month. Vercel's free plan includes 1,000,000.

## 10. Risks

| Risk | Response |
|---|---|
| Android stops the app in the background. In first tests one phone recorded a 9 km ride without gaps, but another saved only 2 points in each of two short rides. The cause is not known yet. Expo states that tracking stops if the user terminates the app, and behaviour varies by phone brand. | Ride test on the team's real phones before the demo. Show a visible notification, guide the rider through battery settings, and show the owner "last seen". |
| Rider turns off GPS, internet or the app | Owner sees "last seen" and gaps. The app cannot prevent it. |
| Riders' location is sensitive personal data | Clear consent, tracking only while on duty, public page shows code names only. A code name does not hide where a person lives, so each tracked person must agree to be shown publicly and should start and end duty away from home. |
| Vercel's free plan may restrict commercial use | Check the terms before any use beyond the hackathon |

## 11. Progress

| Phase | Work | Status |
|---|---|---|
| 0 | Scope, workflows and look approved | Done |
| 1 | Core logic with tests first, then the tracking app | Built. A 9 km ride was recorded without gaps. Still to test: a ride that is known to have had the phone locked all the time. |
| 2 | Database, API and joining by code | Done. Phones have joined and sent data. |
| 3 | Live map and path | Live |
| 4 | Trips, stops, distance and offline sync | Built and tested in code. Trips, stops and distance worked on a real ride. Offline sync still to test on the road. |
| 5 | Google sign-in, teams, summary, share links, public demo | Live |
| 6 | Demo video and final check | To do |

**Deliverables:** PRD, high-level architecture diagram, repo link, recorded demo video, live working application.

## 12. Future roadmap

The order shows what matters most. Only the first stage is needed for the hackathon. The later stages are ideas, and the team has not committed to them yet.

| Stage | Goal | Work |
|---|---|---|
| 1. Reliable on every phone | Owners can trust the route | Finish the ride test with the phone locked, a break and time offline. Find out why one phone saved only 2 points in each ride. Publish the next app version, with the new logo and a fix for riders who change team. |
| 2. Ready for real customers | Safe to use after the hackathon | Remove the public demo. Sign the app with our own key. Warn the rider in the background when location is switched off. Let owners delete a team. |
| 3. More useful for owners | Less manual work | Choose any dates in the summary. Show place names for stops. |
| 4. More useful for riders | Easier to use every day | App in Urdu. Today's route on a map in the app. SOS or running late button. |
| 5. Open to other systems | Team data in other tools | API keys, so that an owner's other systems can read their team's data. |

Details are in the [backlog](../BACKLOG.md).

## Sources

Checked on 2026-12-20.

- [Expo Location](https://docs.expo.dev/versions/latest/sdk/location/) and [building APKs](https://docs.expo.dev/build-reference/apk/)
- [Android location permissions](https://developer.android.com/develop/sensors-and-location/location/permissions)
- [Vercel Hobby plan](https://vercel.com/docs/plans/hobby)
- [TiDB Cloud Starter pricing](https://www.pingcap.com/tidb-cloud-starter-pricing-details/) and [TiDB serverless driver](https://github.com/tidbcloud/serverless-js)
- [OpenFreeMap](https://openfreemap.org/)
- [awesome-design-md](https://github.com/voltagent/awesome-design-md) and [ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)

<!-- GitHub only: not in the PDF -->

Options that were compared: [TiDB Cloud Zero](https://zero.tidbcloud.com/), [Mapbox pricing](https://www.mapbox.com/pricing), [MapTiler pricing](https://www.maptiler.com/cloud/pricing/), [Google Maps pricing](https://developers.google.com/maps/billing-and-pricing/pricing) and [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/).

<!-- End of GitHub only -->
