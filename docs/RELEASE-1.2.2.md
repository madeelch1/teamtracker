# Team Tracker 1.2.2: test version

**Download:** https://github.com/madeelch1/teamtracker/releases/download/v1.2.2/teamtracker-1.2.2.apk

Open the link on the Android phone and install the file. It goes over 1.1.x or 1.2.1 and keeps the rider joined. Everyone else gets the main download from the website, which stays 1.1.4 until this version has passed its test.

An older version cannot be put back over 1.2.2 without uninstalling first. Send everything before you uninstall: the app must say **All synced**.

## What is new

| What | How it works |
|---|---|
| Automatic start | Duty starts when the phone notices that the rider drives. Only in the rider's duty hours, only if the owner turned it on and the rider agreed. A notice says so and has an **End duty** button. |
| Duty hours | 7 AM to 10 PM for everyone, until the owner changes them per rider on the **Riders** page. A night shift such as 10 PM to 6 AM also works. |
| Ends by itself | Duty that started by itself ends once the duty hours are over and the phone is parked. After the rider ends duty, it does not start by itself again until the next duty hours. |
| Goes on after a restart | If the phone restarts during duty, recording goes on, when location is allowed **all the time**. Otherwise a notice asks to open the app. |
| Better corners | Every 2 seconds in a turn, every 4 seconds on a straight road |
| Saves battery when parked | After 2 minutes in one place the GPS looks about once a minute. The movement sensor wakes it. |
| Live view | While the owner has a moving rider open, the phone sends about every 5 seconds instead of 15 |
| Less mobile data | What the phone sends is packed |
| Update inside the app | When a newer test version is out, the app downloads it and Android asks to install |
| Our logo at start-up | And a faster start |
| Logs | Start-up time, battery every 15 minutes, when the GPS rested, and why Android stopped the app. Never a place. Kept for 30 days. |

Matching the route to roads is not in this version. It needs a map server.

## How to test

1. **Install.** The logo appears on green. The bottom of the screen says Version 1.2.2.
2. **Turn on automatic start.** On the website open **Riders** and tick **Start duty by itself when a rider drives**. Then close and open the app. Off duty, it shows a notice: tap **Read more**, then **I agree**. When Android asks, choose **Allow**, then **Allow all the time**.
3. **Set the battery to Unrestricted** if the app asks for it.
4. **Drive without tapping Start duty,** with the app closed. Android often needs a few minutes to be sure, so the first part of the trip can be missing. Look for the notice "Duty started because you're driving".
5. **Turn some corners** and compare the line on the map with the road.
6. **Park for 10 minutes,** then drive on. The stop should show, and the line should go on soon after you leave.
7. **Restart the phone during duty** and do not open the app. Recording should go on after you unlock the phone.
8. **Swipe the app away** from the recent apps during duty. The notice should stay.
   Then lock the phone, drive through a place without network, and check on the website that the ride goes on by itself afterwards.
9. **Tap End duty,** then drive again. It must not start again the same day.
10. **Watch the battery.** Write down the percentage at the start and the end, and how long you drove.

Please write down the time of anything that looks wrong. The logs can then show what happened at that moment.

## Not checked yet

Only a real phone can show these:

- How fast and how reliably Android notices driving, above all on a motorbike
- How much battery a day of work takes
- Whether Xiaomi, Oppo, Vivo, Realme and similar phones let it run. They may also need **Autostart** switched on in the phone's settings.
- How long the start takes. The logs now measure it.
- Updating from inside the app, until there is a version after this one

## What cannot be solved in an app

- Automatic start needs the moment when driving begins. A rider who is already driving when the duty hours begin must tap **Start duty**.
- A phone that is off, or has location switched off, records nothing.
- After **Force stop** in Android's settings, nothing runs until the app is opened again.
- A passenger in a car looks the same as a driver.
