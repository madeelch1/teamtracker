# Workflows

Approved by Adeel on 2026-12-20. Scope and reasons are in [PRD.md](PRD.md).

## Screens

**Rider app**

| Screen | What is on it |
|---|---|
| Join | Team code, rider code, what is recorded, **I agree**, **Join** |
| Off duty (white) | Hours today, with distance, average and top speed, stops, riding and breaks. **Start duty**, and the links **History**, **Change team** and **Help** |
| Change team | The two codes of the new team, what happens to the old rides, **I agree**, **Cancel** and **Change team** |
| On duty (green) | Time worked, distance, average and top speed, stops, riding and breaks. **Break** and **End duty** |
| On a break (light green) | Length of the break. **Resume** and **End duty** |
| End of the day | Hours worked, distance, stops, breaks. **Done** |
| History | A bar for each of five days: riding, not moving and break. The arrows go back five days at a time, as far as the rider worked. Tapping a bar shows that day's hours, distance, average and top speed. Hours are always there. The other numbers of past days need internet, and are the same as the owner's. |
| Help | Tips and phone settings |

Team name and code are always at the top, and the version number at the bottom.

**Website**

| Page | Who | What is on it |
|---|---|---|
| `/` | Signed-in owner | Map, riders, the chosen rider's day, **Share live location** |
| `/riders` | Signed-in owner | Team name and code, rider codes, hours this week, **Send codes**, **New code**, **Remove** |
| `/summary` | Signed-in owner | Hours, distance, stops, breaks and estimated fuel cost of the team and each rider: today, this week or this month. **Download CSV** |
| `/demo` | Anyone | Made-up riders and rides, with replay. View only. |
| `/share/...` | Anyone with the link | One rider's live location, for 4 hours |
| `/get-app` | Anyone | The main APK, not test builds, and install steps. Linked from the sign-in page and the top bar. |
| `/privacy` | Anyone | What is kept and who sees it |
| `/about` | Anyone | Why Team Tracker was made, and by whom. Linked from the footer. |

The team picker at the top left changes team or makes a new one, up to 10. Each team has its own code, riders and summary. The last one opened is remembered.

## 1. Owner signs in and adds a rider

1. Open the site. Beside the sign-in are pictures of the real website and app, with sample data. Choose **Continue with Google**. The first time, this makes a team of your own.
2. On **Riders**, enter a code name and choose **Add rider**.
3. Choose **Send codes** and paste the message into WhatsApp. It has the app link, team code and rider code.

Codes stay visible to the owner.

## 2. Rider joins (once)

```mermaid
sequenceDiagram
    actor Rider
    participant App as Android app
    participant API as Server
    Rider->>App: Install APK, read notice, tap I agree
    Rider->>App: Enter team code and rider code
    App->>API: Join
    alt Codes are correct
        API-->>App: Secret token for this phone
        App-->>Rider: Duty screen
    else Wrong
        API-->>App: Error
        App-->>Rider: "Check the codes or ask for a new one"
    end
```

Only this step and changing team need internet at the time.

### Rider moves to another team

For a rider who leaves one vendor and joins another. A phone works with one team at a time.

1. Off duty, the rider taps **Change team**, enters the two codes of the new team, ticks **I agree** and taps **Change team**. The link is hidden during duty and breaks.
2. The app first sends everything still on the phone to the old team. If that fails, the rider stays in the old team and is told how much is not sent yet.
3. Only then the phone joins the new team. From that moment nothing goes to the old team.

- The old team keeps the rides made for it. The new team never gets them.
- With a wrong code, or without internet, nothing changes.
- The hours in the app start again. Automatic start is off until the new team wants it and the rider agrees.
- To go back, the rider changes team again with the codes of the old team. Their hours there come back.
- If the old team removed the rider or gave the code to another phone, its server takes nothing more from this phone. When rides are still unsent, the app says how many and asks before deleting them.
- The old team is not told. The rider stays on its list, off duty, until the owner removes them. Neither changing team nor removing a rider deletes rides from the database.

## 3. Rider works a shift

```mermaid
flowchart TD
    A[Tap Start duty] --> B{Location allowed?}
    B -- No --> C[Explain and open settings] --> B
    B -- Yes --> D[Notification shows tracking is on]
    D --> E[Record a point about every 5 s while moving]
    E --> F[Save on the phone]
    F --> G{Internet?}
    G -- Yes --> H[Send about every 15 s while moving, every minute while parked]
    H --> I{Server confirmed?}
    I -- Yes --> J[Delete those points from the phone]
    I -- No --> K[Keep and try again]
    G -- No --> K
    J --> L{End duty tapped?}
    K --> L
    L -- No --> E
    L -- Yes --> M[Stop recording, send what is left]
```

Anything unsent at End duty goes when the app is next open with internet, even the next day.

**Breaks.** **Break** stops recording and the location notice. **Resume** continues the same duty. Breaks are not counted as hours worked.

**No internet.** Everything is saved on the phone and sent later.

**Notices.** The duty screen tells the rider, one at a time: the GPS signal is weak, the phone is not ready yet (with **Fix it now**), or a new version is ready. None of them stops the work.

**Location switched off.** No app can know where the phone is. From app 1.4.0:

- Duty starts also with location off. The hours count, and the route begins when location is on.
- The phone warns with sound and vibration at once, after 2 minutes and after 5 minutes. Then a silent notice stays until location is on. A soft sound says that the route is recorded again. There is no warning on a break or off duty.
- The owner sees **Location off since 9:13 AM** beside the rider, who stays **On duty** while the phone keeps in touch.

Older apps warn only when they are open.

**No internet.** There is no sound, because nothing is lost.

**Setting up the phone.** From app 1.4.0 the app shows what is still missing after joining or an update, one step at a time with one button each: notifications, location all the time, automatic start (only if the owner turned it on, and the rider may say no), battery without limits, and Autostart on phones that have such a page. Steps already done are left out. Later a notice on the duty screen and **Help** lead back to it.

**Reminder.** From app 1.4.0 the phone says "Tap to start duty" when the duty hours begin and duty is not on. There is no setting for days off, so it comes every day.

## Summary

- **Hours worked:** time on duty without breaks. A shift over midnight is split between the days.
- **Average day:** hours worked divided by days with any work.
- **Distance, riding, stops and stopped time:** worked out from the GPS points, as on the map page. A shift over midnight counts these on the day it began.
- **Stopped %:** stopped time as a share of riding and stopped time. A stop can be part of the job, such as a delivery.
- **Estimated fuel:** distance, divided by kilometres per litre, times the fuel price. Both are typed by the owner, apply to every rider in the team, and are kept in that browser only.
- **Download CSV:** the table as a file for Excel or Google Sheets, with a team total. The fuel column appears once both settings are filled in.
- Totals are kept with each shift, and worked out again when late points arrive.
- The week starts on Monday. Days follow the viewer's time zone.

## The public demo

1. `/demo` shows made-up rides only, never a real team, place or time. Seven made-up riders ride on public roads in Karachi and New York. Their days follow the pattern of real ones: several rides, stops, breaks and days off. The rides are worked out from the date in `web/core/demo.ts`, so everybody sees the same and nothing is stored. It shows two weeks, up to now.
2. Rides are sorted **By rider** (on duty first, then the most recent) or **By day**, for today, yesterday, 7 days or all. A rider's rides are under dates, and a day's rides under Morning, Afternoon (from 12:00) and Evening (from 17:00). A ride belongs to the moment it began, in the viewer's time zone.
   - After choosing a rider or a day, the map draws one duty at a time. The arrows step through them.
   - **Replay the whole duty**, or one ride, with the time and distance. Speeds and problems of the phone are not on the demo.
   - Lists have pages, so many riders do not make a long scroll.
   - Riders far from the first one, such as in another country, are in the list but outside the first view.
3. The demo has no end date.

## Sharing a live location

1. The owner chooses a rider, then **Share live location**. The link is copied.
2. Anyone with the link sees the rider's name, status and live place. Not the route, the hours or other riders.
3. The link ends after 4 hours, or when the owner chooses **Stop sharing**. Off duty, it shows no place.

## 4. The dashboard

1. Sign in and open the dashboard. The map shows every rider and refreshes about every 15 seconds.
2. Each rider has one status:

| Status | Meaning |
|---|---|
| On duty | On duty, last update under 3 minutes ago |
| On a break | On duty, resting. Green ring at the last place. |
| No signal | On duty, last update 3 minutes ago or more. Amber triangle at the last known place, with "Last seen 5:21 PM, 31 min ago". |
| Off duty | Not on duty. No marker. The list shows "Duty ended at 5:45 PM". |

Below the name stands at most one warning, the most urgent first:

| Warning | When |
|---|---|
| No connection since | On duty, and the phone did not reach the server for 20 minutes |
| Location off since | On duty, and the phone said that location is off. From app 1.4.0 the phone tells this at once, and then keeps in touch about every 15 minutes, so the hours go on. After 35 minutes without contact they stop at the last contact |
| Has not started | 15 minutes after the duty hours began, for a phone that was in use in the last 7 days. Also on days off |
| Phone not ready | A setting is missing, from app 1.4.0. The day of the rider lists them all |

With no connection the server cannot tell why: no internet, phone off or app closed all look the same. When the phone reconnects, the saved points fill in the path. If a rider taps End duty without internet, they show as No signal until the phone syncs.

3. Click a rider, on the map or in the list, and choose a date. Days and times follow the viewer's own time zone.
   - The map moves to that rider, wherever they are. Riders can be in different countries.
   - Only that rider's path, numbered stops and timeline are drawn.
   - Other on-duty riders stay on the map as plain markers with their code names.
   - Clicking another rider switches to their path.
   - **Route** and **Speed** above the map: Speed colours the path in three colours (under 15, 15 to 59, 60 km/h and over) and shows a chart. Only the owner sees speeds, never the public demo or a shared link.
   - **Arrows** and, for one ride, **Start and end** switch these marks on and off. With several rides on the map there are no start, end, slow or short stop marks and no words beside the stops. Pointing at a stop still tells how long it took.
   - **Replay the whole day**, or one ride: the rider moves along the route 120 times faster than in real life, with the time, speed and distance. Rests are skipped after a moment. **Follow** keeps the rider in the middle. A day without a ride has no replay.
   - The phone's battery, and an icon for each problem it had that day: low battery, no internet, location off, weak GPS. Choosing an icon lists the times and marks them on the map. A battery of 20% or less also shows in the list of riders while they are on duty.
   - Off-duty riders have no live marker, but can be picked from the list to see a past day.
4. See the path on the map, the day's total distance (km and miles), time on duty, riding and stopped, and a timeline from Start duty to End duty with every stop, for example:

```
9:05 AM   Start duty
          12.4 km                                   38 min
9:43 AM   Stop 1, On foot (possible), until 10:10   27 min
          6.1 km, Slow for 4 min (possible traffic) 21 min
          No data                                    9 min
```

5. Optional: open **Mark your base** in the rider's day, choose one of the day's stops and **Make this the base**. Stops there then say "At the base" for every rider in the team, with one purple marker and the number of visits. It can be moved or removed, and only the owner sees it. Everything else works the same without a base.

## 5. Owner changes or removes a rider

- **New code:** only needed if someone else has seen the code. A code keeps working, also after a reinstall or on a new phone. The newest phone to join wins, and the old one stops. Past journeys and hours stay.
- **Remove:** the rider disappears from the dashboard, their phone stops sending and their codes stop working. Nothing is deleted: the journeys stay in the database, but are no longer shown. A new rider with the same name starts with nothing.

## Rules

| Rule | Value |
|---|---|
| Stop | At least 5 minutes at one place. The rider may walk up to 150 m from the vehicle, but comes back to within 50 m of it. The walk is not drawn and not counted. The map shows a circle and how long the rider was there. Slow traffic is not a stop, because it ends further along the road. Driving ends a stop, by the phone's own speed or, for older apps, by a move of 80 m or more, so deliveries around one block are drawn and counted. Moving the vehicle up to 100 m to another spot is the same place. |
| Short stop | 2 to 5 minutes within 50 m during a trip, such as fuel. Shown with a small light dot and in the timeline. It does not cut the trip and is not counted as a stop. |
| On foot (possible) | A stop where the phone moved at least 60 m at 1.5 to 8 km/h, and at least 25 m from where the stop began. A guess, so it always says possible. Only for app 1.1.3 and later: positions from older apps are too far apart to tell. Any other stop says "Here". |
| Slow (possible traffic) | At least 2 minutes of a trip under 10 km/h that still gets 100 m along the road. A guess from the speed, not live traffic. It changes no totals. |
| At the base | A stop within 100 m of the place the owner chose |
| Ride | A day is cut into rides at every stop of 10 minutes or more, at 10 minutes or more without data, at every break, and at End duty. Less than 300 m between two of these is not a ride. Choosing a ride shows only that ride on the map, with arrows for the direction and the times of its start and end. A ride that goes on has no end yet. |
| Trip | Movement between two stops |
| No data | More than 2 minutes between points while on duty. Up to 10 minutes of silence at one place counts as part of the stop. |
| Distance | Sum of the gaps between accurate points. An estimate. While the phone's own speed says it stands still, GPS drift is neither drawn nor counted. |
| Speed | What the phone measured, or for older positions the way between two of them. The fastest speed is one that three positions in a row reached, so one wrong position does not count. The average is the distance divided by the riding time, without stops of 2 minutes or more and the GPS wandering during them. |
| Wrong position | Left out if reaching it from the last good point would mean more than 120 km/h, whatever accuracy the phone claims. Positions from fake-GPS apps are never saved. |
| Weak position | Worse than 30 m: left out of the line and the distance when better ones are around, without making a gap |
| Time | Kept exactly as the phone recorded it, however late the upload arrives. From app 1.2.3, when the phone's clock is wrong by more than 30 seconds, the website shows the real time, worked out from a counter in the phone that nobody can set. The phone compares that counter with the server once each time it is switched on, and then once in 12 hours. The time the phone gave is kept beside it. With an older app, a phone whose clock is over 10 minutes ahead keeps its points until that time has come. |
| What the phone feels | From app 1.2.1, with each position: steps a second, how strongly the phone moves, charging, and satellites. Only collected for now. No label uses it until test rides show that it is right. |
| Problems of the phone | From the phone's logs, on duty only. Battery about every 15 minutes, and from app 1.2.4 at 20, 10 and 5%, internet and location on or off, and 3 minutes without a good position. The logs hold no place: the website takes it from the positions within 2 minutes of the beginning. Without one there is no mark on the map. Every owner sees them for their own riders. |
| Low battery in the list | The latest level is 20% or less, was logged in the last hour before the rider's latest position or since, and that position belongs to this duty. When a signal is lost, it may tell why. |
| Floors | Not shown to anyone now. The phone still logs the air pressure, and the calculation stays in `web/core/signals.ts` with its tests. Each stop's air pressure is compared with its own beginning, and with its end when the rider drove on. 3.2 m is one floor, and a visit is 40 seconds or longer. Needs a phone with a barometer. |
| Hard braking, sharp turns, sudden speed-ups | From app 1.3.0, from the speed and direction of the GPS only, never from how the phone tilts. Hard braking and a sudden speed-up: at least 10 km/h each second, and 20 km/h in all. A sharp turn: at least 30 degrees at 20 km/h or more, with a pull to the side of 4 m/s² or more. A change that is undone at once is a GPS error. The same thing is told once in 10 seconds. The limits are a first guess: only owners in `TEST_OWNERS` see them, with the time, speeds and place, until real rides show that they are right. |
| Automatic start | From app 1.2.2, when the owner turned it on and the rider agreed. Duty starts when the phone notices driving within the duty hours, 7 AM to 10 PM unless the owner changes them. It ends by itself after the duty hours, once parked. After End duty it waits for the next duty hours, and it never ends a break. |
| Recording | From app 1.2.2: every 4 seconds on a straight road, every 2 seconds in a turn, about once a minute when parked. From app 1.3.0 the phone looks at the GPS every second above 20 km/h, or every 2 seconds with less than 20% battery, but still keeps as few. Only around hard braking, a sharp turn or a sudden speed-up it keeps every position for some seconds. |
| Sending | From app 1.2.3: about once a minute, and every 5 seconds while a moving rider is watched by the owner or by somebody with a shared link. Older apps send every 15 seconds while moving. |
| Names | When the owner changes the team's name, the app shows it after its next upload, from app 1.2.3 |
| Wrong codes | Limited attempts |

While a rider stands still, the app sends a small "still here" update so the dashboard does not show No signal.
