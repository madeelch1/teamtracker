# Team Tracker: product requirements

This project was created in the hackathon of **Pak Angels, Cohort 12**.

**Document version:** 1.4, 20 December 2026

**Status:** version 2 of the application is built and live. A first real ride of 9 km was recorded without gaps. The rest of the ride test is still to be done.

| | |
|---|---|
| Live application | https://teamtracker-eosin.vercel.app |
| Public demo | https://teamtracker-eosin.vercel.app/demo |
| Android app | https://teamtracker-eosin.vercel.app/get-app |
| Code | https://github.com/madeelch1/teamtracker |
| License | [Apache License 2.0](../LICENSE). Free to use, with credit to the repo. |
| Architecture diagrams | Section 5, and [ARCHITECTURE.md](ARCHITECTURE.md) |

### Team

| Name | Role | LinkedIn | Email |
|---|---|---|---|
| **Muhammad Adeel Chaudhry** | Team Lead | [LinkedIn profile](https://linkedin.com/in/muhammadadeelchaudhry) | [madeelch1@gmail.com](mailto:madeelch1@gmail.com) |
| **Daniyal Hassan** | Team member | [LinkedIn profile](https://www.linkedin.com/in/syed-daniyal-hassan/) | [daniyal.hass@gmail.com](mailto:daniyal.hass@gmail.com) |
| **Taiwo Sesede Zannu** | Team member | [LinkedIn profile](https://www.linkedin.com/in/sejoro-mauton-zannu-047181203/) | [zannutaiwo73@gmail.com](mailto:zannutaiwo73@gmail.com) |
| **Mohammad Ali** | Team member | [LinkedIn profile](https://www.linkedin.com/in/mohammedali-dev) | [mohammedali5072008@gmail.com](mailto:mohammedali5072008@gmail.com) |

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

## 3. Business use cases and workflows

### Use cases

| Who | What they need | How Team Tracker helps |
|---|---|---|
| Shop or restaurant with delivery riders | To know where each rider is without calling | Live map of the whole team |
| Family or company with a private driver | To see the route taken and the time spent at each stop | The day's route, with every stop and its length |
| Owner who pays by the hour | Correct hours, without breaks | Summary per rider, with a CSV download |
| Owner who pays for fuel | To compare fuel claims with the distance | Estimated distance and fuel cost |
| Customer waiting for a delivery | To see where the rider is | A live location link, which ends after 4 hours |
| Owner with several branches | To keep each group apart | Separate teams under one sign-in |

### Main workflows

| Workflow | Steps |
|---|---|
| 1. Set up the team | The owner signs in with Google, adds riders and sends each one the app link and two codes. |
| 2. Join | The rider installs the app, agrees to be tracked while on duty and enters the codes once. |
| 3. Work | The rider taps **Start duty**. The phone records the route, also without internet. **Break** pauses it and **End duty** stops it. |
| 4. Follow | The owner sees live positions, routes and stops, and can share one rider's location with a customer. |
| 5. Review | The owner checks hours, distance and stops for the day, week or month, and downloads them to pay riders. |

Every step and rule is in [WORKFLOWS.md](WORKFLOWS.md).

## 4. Scope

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

**Later:** see the [roadmap](#13-future-roadmap).

**Out of scope:** iPhone app, owner mobile app, Play Store release, fuel measurement, job assignment, chat, payments, route planning, alerts.

## 5. Architecture

Two diagrams follow: how the parts work together, and how a GPS point reaches the map.

Components, the repo layout and the APK build are described in [ARCHITECTURE.md](ARCHITECTURE.md). Screens, steps and rules are in [WORKFLOWS.md](WORKFLOWS.md).

Key facts:

- Android lets an app that starts location tracking while open carry on in the background, as long as a notification stays visible. Expo supports this without asking for the stricter "allow all the time" permission.
- If the rider closes the app from recent apps or force-stops it, tracking may stop, depending on the phone brand.
- Every point has its own ID and keeps the time it was recorded, so late or repeated uploads stay correct.

### How the parts work together

![High-level component diagram](diagrams/1-components.png)

### From the phone to the map, also offline

![How a GPS point reaches the map, with and without internet](diagrams/2-journey-of-a-point.png)

## 6. Technology stack

| Layer | Technology |
|---|---|
| Website and API | Next.js 16, React 19, TypeScript |
| Android app | React Native 0.88, Expo SDK 58, TypeScript |
| Database | TiDB Cloud Starter (MySQL compatible), SQLite on the phone |
| Map | MapLibre GL JS 6, OpenFreeMap |
| Sign-in and security | Google sign-in, HTTPS, signed sessions, encrypted rider codes |
| Hosting | Vercel for the website and API, GitHub Releases for the APK |
| Tests and builds | Node.js 24 test runner, GitHub Actions |
| Design and AI tools | Excalidraw, Claude Code (wrote most of the code, directed by Adeel) |

Everything runs on free plans. The running application does not use AI. All versions are in [TECHNOLOGY.md](TECHNOLOGY.md).

## 7. How a rider registers

Riders join by code, for one rider or many, using two codes. No SMS, email or password for riders.

| Code | Belongs to | Purpose |
|---|---|---|
| Team code | The owner's team, same for every rider | Puts the rider in the right team |
| Rider code | One rider | Says which rider this phone belongs to |

The owner can always see both codes. A rider code keeps working until the owner makes a new one. Only the newest phone to join stays linked. Wrong attempts are limited so codes cannot be guessed. A rider who moves to another vendor uses **Change team** in the app. Rides not sent yet go to the old team first, and the new team never sees them. The steps are in [WORKFLOWS.md](WORKFLOWS.md).

## 8. Map

The street map comes from OpenFreeMap and is drawn by MapLibre GL JS. It is free, has no limit on map views, and needs no account or API key. Karachi was checked and is well covered.

We only draw markers and lines from our own GPS points, so no paid routing service is required. Stops appear as numbered points on the map, with times in the list. Showing street or place names would need an extra address lookup service and is not in scope.

## 9. Design

Clean and light, in green and white, with blue only for routes. The rules are in [DESIGN.md](../DESIGN.md). Adeel approved the [mock screens](mockups/v2.html) and the [demo page mock](mockups/demo.html) before they were built.

The UI UX Pro Max skill gave the starting point. The awesome-design-md collection was looked at as a reference. Both are MIT licensed.

## 10. Data

Seven tables: owners, teams, riders, shifts, points, shares and failed attempts. See [DATABASE.md](DATABASE.md).

Trips and stops are calculated from the points, so the rules can change without losing data.

**Estimated load:** 10 riders working 8 hours a day for 30 days, uploading every 30 seconds, make about 288,000 requests a month. Vercel's free plan includes 1,000,000.

## 11. Risks

| Risk | Response |
|---|---|
| Android stops the app in the background. Expo states that tracking stops if the user terminates the app, and behaviour varies by phone brand. | Ride test on the team's real phones before the demo. Show a visible notification, guide the rider through battery settings, and show the owner "last seen". |
| Rider turns off GPS, internet or the app | Owner sees "last seen" and gaps. The app cannot prevent it. |
| Riders' location is sensitive personal data | Clear consent, tracking only while on duty, public page shows code names only. A code name does not hide where a person lives, so each tracked person must agree to be shown publicly and should start and end duty away from home. |
| Vercel's free plan may restrict commercial use | Check the terms before any use beyond the hackathon |

## 12. Progress

| Phase | Work | Status |
|---|---|---|
| 0 | Scope, workflows and look approved | Done |
| 1 | Core logic with tests first, then the tracking app | Built. A 9 km ride was recorded without gaps. Still to test: a ride that is known to have had the phone locked all the time. |
| 2 | Database, API and joining by code | Done. Phones have joined and sent data. |
| 3 | Live map and path | Live |
| 4 | Trips, stops, distance and offline sync | Built and tested in code. Trips, stops and distance worked on a real ride. Offline sync still to test on the road. |
| 5 | Google sign-in, teams, summary, share links, public demo | Live |
| 6 | Final check | To do |

**Deliverables:** PRD, high-level architecture diagram, repo link, live working application.

## 13. Future roadmap

The order shows what matters most. Only the first stage is needed for the hackathon. The later stages are ideas, and the team has not committed to them yet. Details are in the [backlog](../BACKLOG.md).

| Stage | Goal | Work |
|---|---|---|
| 1. Reliable on every phone | Owners can trust the route | Finish the ride test with the phone locked, a break and time offline. Publish the next app version, with the new logo and a fix for riders who change team. |
| 2. Ready for real customers | Safe to use after the hackathon | Remove the public demo. Sign the app with our own key. Warn the rider in the background when location is switched off. Let owners delete a team. |
| 3. More useful for owners | Less manual work | Choose any dates in the summary. Show place names for stops. |
| 4. More useful for riders | Easier to use every day | App in Urdu. Today's route on a map in the app. SOS or running late button. |
| 5. Orders and tracking together | One place for the whole delivery | Join Team Tracker with a proper portal and an order management system. An order comes in, the owner gives it to a rider, and the customer follows that order. |
| 6. Open to other systems | Team data in other tools | API keys, so that an owner's other systems can read their team's data. |
