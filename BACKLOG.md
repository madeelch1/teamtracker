# Backlog

Work we have agreed to do later, or still need to decide. Nothing here is started until Adeel says so. When an item is started or dropped, move it to the bottom table and log it in [LEDGER.md](LEDGER.md).

## Now

| Item | Done when |
|---|---|
| End-to-end test on a real phone | The ride test in [docs/SETUP.md](docs/SETUP.md) passes: locked screen, one stop, time without internet, and the dashboard matches what happened |

## Later

| # | Item | Why | Notes |
|---|---|---|---|
| 2 | Remove the public `/demo` page | Live locations must not be public in a real product | It stops by itself after 18 January 2027. Remove the code after the hackathon. |
| 5 | New logo in the rider app | The icon files are ready | Comes with the next APK build, together with fixes from the ride test. That build also has a fix already in the code: joining another team under the same code name no longer carries over unsent points. |
| 6 | Drop impossible moves | On 22 December one point 10.4 km off the road, with a claimed accuracy of 17 m, drew a long straight line and added about 21 km. Three such points added about 31 km to one ride. | Drop any point that would mean moving faster than about 120 km/h, in the journey and in the phone's own count, whatever accuracy it claims. Tried in the local preview: 22 December goes from 137.8 to 92.5 km and 21 December from 90.7 to 89.8 km, which match Adeel's estimates. |
| 7 | Zigzags onto nearby streets | Weak positions, 50 to 100 m off, put the rider on parallel streets, mostly 19:00 to 20:05 on 22 December | Options to compare: keep only fixes of about 30 m or better while moving, smooth the line, and snap it to roads with OSRM's map matching, as ride-hailing apps do. Snapping is a new use of an outside service. Tried in the local preview: keeping only fixes of 30 m or better removes the zigzags but leaves new gaps and lowers the distance a little; smoothing cuts corners and loses a quarter of the distance, so it is not suitable. Snapping is still to try. The phone asks for a position every 15 seconds and saves one after 10 m or a minute, about every 17 to 20 seconds while moving; every 5 seconds while moving would draw curves better and help find wrong points. |
| 8 | Keep recording like a ride-hailing app | GPS was lost from 13:37 to 16:14 on 22 December, with no points at all for 21 minutes while the rider moved 5 km. Riders use low-end Android phones. | The app already records in a foreground service with a notice. Add: ask the rider to set battery use to Unrestricted, a guide for phone makers that stop apps (Xiaomi, Oppo, Vivo and others), and a warning to the rider when GPS is lost. Check it in the ride test. |
| 9 | Show lost signal as a gap | The dotted line joins the two ends of a gap as if the rider rode there | Label it "No signal, 14:11 to 14:32" and leave it out of the distance |
| 10 | Split a day into rides at long stops | Drivers on 12 to 14 hour shifts return to a base between trips, and one line for the whole day is a mess | A stop of 15 minutes or more ends a ride. Clicking a ride shows only that ride, with its start and end. Shown in the local preview on 22 December. |
| 11 | Real rides on /demo | Tango's and Falcon's rides are real, and SRDR's 21 December ride is a good example | Copy them to a public team, each marked "Real ride". Hide SRDR's first and last kilometre, and leave the base unmarked. Shown in the local preview. |
| 4 | Own signing key for the APK | The template key is shared by everyone who uses Expo | Needed before any real release. Riders must reinstall the app once. |

## Future scope, after the hackathon

| Item | Why |
|---|---|
| Join Team Tracker with a portal and an order management system | Owners handle orders by hand today. An order and its rider should be followed in one place. Decided by Adeel on 2026-12-20. |

## Ideas, not agreed

| Idea | Notes |
|---|---|
| Rider app in Urdu | Suggested on 2026-12-20, not decided |
| Delete a team | Teams can be renamed, not deleted |
| Choose any dates in the summary | Today, this week and this month for now |
| Today's route on a map in the rider app | Suggested on 2026-12-20 |
| SOS or running late button | Suggested on 2026-12-20 |
| Warn the rider in the background when location is switched off | Needs native Android code. Today the warning shows when the app is open. |
| API keys, so other systems can read a team's data | Today only our own app and website can |
| Place names for stops | Needs an address lookup service |

## Finished or dropped

| Item | Result |
|---|---|
| Google sign-in for owners | Live on 2026-12-20, part of version 2 |
| Download the summary as a spreadsheet | Added by MohammadAli-14 on 2026-12-20, with a fuel cost estimate |
| Own web address and login emails | Set aside on 2026-12-20. The site stays on its Vercel address. |
