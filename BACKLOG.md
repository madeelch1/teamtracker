# Backlog

Work we have agreed to do later, or still need to decide. Nothing here is started until Adeel says so. When an item is started or dropped, move it to the bottom table and log it in [LEDGER.md](LEDGER.md).

## Now

| Item | Done when |
|---|---|
| End-to-end test on a real phone | The ride test in [docs/SETUP.md](docs/SETUP.md) passes: locked screen, one stop, time without internet, and the dashboard matches what happened |

## App 1.4.0 and website 2.1.0: approved

Approved by Adeel on 30 December 2026. Released on 31 December 2026, not yet tried on a real phone.

| # | Item | Decided? |
|---|---|---|
| A | Duty starts also when location is off. Hours count, and recording begins when location is on | Yes |
| B | Warning with sound and vibration at once, after 2 and after 5 minutes. Then a silent notice stays until location is on | Yes |
| C | The same warning when location is switched off during duty. None on a break or off duty | Yes |
| D | One-time setup with one button for each step: location all the time, battery without limits, Autostart on phones that have it | Yes |
| E | Duty starts by itself when the rider drives in duty hours. The setup asks the rider to agree | Yes |
| F | After End duty only the rider's tap starts duty again in the same duty hours | Yes. Works this way already |
| G | Sudden speed-ups: leave out weak positions and changes that no normal vehicle can make. Only test owners see them | Yes |
| H | A reminder on the phone when duty hours begin | Yes |
| J | No internet: no sound, because everything is saved on the phone and sent later | Yes |
| I | Website: "Location off since", "Phone not ready" and "Has not started" beside the rider | Yes |

## Next app version

Collected from Adeel's test of 1.4.0. Nothing is started until Adeel says so.

| # | Item | Why | Notes |
|---|---|---|---|
| A | Stronger alarm when location is off | The warning of 1.4.0 is easy to miss. Asked by Adeel on 31 December 2026 | Sound and vibration without a pause for 10 to 15 seconds or more. The rider can switch it off as soon as they notice. Proposed: 15 seconds each at once, after 2 and after 5 minutes. A large "Stop sound" button ends all of them, and so does location that is on again. The silent notice stays. It also sounds when the phone is on silent, like an alarm clock |
| B | Check that recording still runs | When Android puts the app to sleep, nothing on the phone notices. Agreed by Adeel on 31 December 2026 | On duty Android wakes a small check about every 15 minutes, which starts recording again. If Android refuses: the alarm of A with "Recording has stopped. Tap to continue." It cannot help after Force stop |
| C | Report the phone's settings once | At the start 1.4.0 sent the same report four times. Harmless | `tellSetup` in `mobile/src/phone.ts` runs more than once at the same time |

## Later

| # | Item | Why | Notes |
|---|---|---|---|
| 2 | Remove the public `/demo` page | Live locations must not be public in a real product | Settled on 30 December 2026: the demo has made-up rides only and stays, without an end date. |
| 5 | New logo in the rider app | The icon files are ready | Comes with the next APK build, together with fixes from the ride test. That build also has a fix already in the code: joining another team under the same code name no longer carries over unsent points. |
| 6 | Drop impossible moves | On 22 December one point 10.4 km off the road, with a claimed accuracy of 17 m, drew a long straight line and added about 21 km. Three such points added about 31 km to one ride. | Drop any point that would mean moving faster than about 120 km/h, in the journey and in the phone's own count, whatever accuracy it claims. Tried in the local preview: 22 December goes from 137.8 to 92.5 km and 21 December from 90.7 to 89.8 km, which match Adeel's estimates. **Done in app 1.1 and the website.** |
| 7 | Zigzags onto nearby streets | Weak positions, 50 to 100 m off, put the rider on parallel streets, mostly 19:00 to 20:05 on 22 December | Options to compare: keep only fixes of about 30 m or better while moving, smooth the line, and snap it to roads with OSRM's map matching, as ride-hailing apps do. Snapping is a new use of an outside service. Tried in the local preview: keeping only fixes of 30 m or better removes the zigzags but leaves new gaps and lowers the distance a little; smoothing cuts corners and loses a quarter of the distance, so it is not suitable. Snapping is still to try. The phone asks for a position every 15 seconds and saves one after 10 m or a minute, about every 17 to 20 seconds while moving; every 5 seconds while moving would draw curves better and help find wrong points. |
| 8 | Keep recording like a ride-hailing app | GPS was lost from 13:37 to 16:14 on 22 December, with no points at all for 21 minutes while the rider moved 5 km. Riders use low-end Android phones. | The app already records in a foreground service with a notice. Add: ask the rider to set battery use to Unrestricted, a guide for phone makers that stop apps (Xiaomi, Oppo, Vivo and others), and a warning to the rider when GPS is lost. Check it in the ride test. **In app 1.2.1:** the battery and weak-GPS notices. The guide for phone makers is still to do. |
| 9 | Show lost signal as a gap | The dotted line joins the two ends of a gap as if the rider rode there | Label it "No signal, 14:11 to 14:32" and leave it out of the distance |
| 10 | Split a day into rides at long stops | Drivers on 12 to 14 hour shifts return to a base between trips, and one line for the whole day is a mess | A stop of 10 minutes or more ends a ride. Clicking a ride shows only that ride, with its start and end. Shown in the local preview on 22 December. |
| 11 | Real rides on /demo | Tango's and Falcon's rides are real, and SRDR's 21 December ride is a good example | Dropped on 30 December 2026: the demo has made-up rides only. Before: copy them to a public team, each marked "Real ride". Hide SRDR's first and last kilometre, and leave the base unmarked. Shown in the local preview. |
| 12 | Snap each finished ride to roads once, and store it | Ride-hailing apps clean the route on the server before anyone sees it | Use OSRM match with each point's accuracy as its radius. Use the snapped distance only when OSRM is confident, otherwise the speed-checked distance, as in Uber's published patent US10620009. Needs an OSRM server the website can reach: a job on Adeel's PC, or a free host. |
| 13 | Record every 5 seconds while moving, upload in batches | Snapping works far better with dense points. Uber's phones sent about every 4 seconds. | Upload every 10 seconds while moving and every 60 while parked; 20 to 30 seconds beyond about ten riders, to stay within the free Vercel plan. Needs an APK build. **Done in app 1.1:** every 5 seconds while moving, uploads every 15 seconds while moving and every minute while parked. |
| 14 | Send speed, direction and the fake-location flag with each point | The server needs them to judge each point | expo-location already gives them. Needs an APK build. **Fake-location flag done in app 1.1:** such positions are never saved. Speed was already sent; direction is not yet. |
| 15 | Keep unsent points on the phone until the server confirms them | Careem's 2017 fare errors, such as 71 km billed for 19 km, came from lost connections | Retry with a growing wait. Check the current queue first, it may already do most of this. |
| 16 | Small "app alive" signal and a count of discarded fixes | We could not tell why 14:11 to 14:32 on 22 December was empty | Sent with each upload |
| 17 | Animate the live marker along the snapped road | Looks smooth like ride-hailing apps | Cosmetic, last |
| 18 | Correct a wrong phone clock | Cheap phones' clocks drift, and wrong times break the speed check. Uber's apps correct theirs. | **Done in app 1.2.3:** the phone sends its counter with positions and duty times, and the server keeps the real time beside the one the phone gave. Before that: the server cannot tell a wrong clock from a slow upload, so the phone must measure it itself, against the server's time and the round trip, and apply it once when a position is saved. Until then, a phone whose clock is over 10 minutes ahead keeps its points and sends them once that time has come, so its map is late but nothing is lost. **In app 1.2.1:** the phone's own counter is kept with each point, and the server's estimate of when the phone was switched on (`booted_by`). The earliest estimate of one boot plus the counter gives the real time. Using it to correct times is still to do. |
| 19 | Motion sensors with GPS | Uber rejects GPS jumps the phone did not physically feel, using the accelerometer and gyroscope | Needs a native Android module, because Expo cannot read these sensors in the background while recording. High effort; do it only if the speed check and 5-second recording are not enough. **In app 1.2.1:** a walking rhythm from the accelerometer, collected only. Using it for the labels waits for test rides. |
| 20 | Suggest the fastest route to a delivery, with OSRM on our own server | Riders and owners can see the best way to a drop and its time | Free: OSRM on a free server such as Oracle Cloud's free tier, Pakistan map updated weekly. One-way rules stay on for suggestions. OSRM's "trip" puts several drops in the best order. Tested on Adeel's PC on 23 December 2026. |
| 21 | Routes for motorbikes | Most riders are on bikes, which use roads and shortcuts cars cannot | Valhalla, which has a motorbike profile, or GraphHopper or a custom OSRM profile, on our own server. Free, more setup. |
| 22 | Paid routing with live traffic, after the pilot | OpenStreetMap-based routing has no live traffic | Compare Mapbox (traffic included), TomTom and Google on Karachi before choosing. Costs grow with requests: see the costing of 23 December 2026. |
| 23 | Typical speeds from our own rides | Free, realistic travel times for each road and hour, without a traffic provider | Needs many recorded rides first. Fed into OSRM's speeds. |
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
