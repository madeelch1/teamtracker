# Team Tracker 1.4.0: the app for everyone

**Download:** https://github.com/madeelch1/teamtracker/releases/download/v1.4.0/teamtracker-1.4.0.apk

It replaces [1.3.0](RELEASE-1.3.0.md), goes over every older version, and keeps the rider joined. Update off duty, when the app says **All synced**.

- **With 1.2.2 or later:** open the app off duty and update from the notice inside it.
- **With 1.2.1 or older:** download the file from the website and install it once. Later updates come inside the app.

An older version cannot be put back over it without uninstalling first.

## What is new since 1.3.0

| What | How it works |
|---|---|
| Duty with location off | Duty starts and the hours count. The route begins when location is on. |
| Warning with sound | On duty with location off: sound and vibration at once, after 2 and after 5 minutes. Then a silent notice stays. A soft sound when the route is recorded again. None on a break or off duty. |
| Setup | After joining or an update: one step at a time with one button each, only for what is missing. Later under **Fix it now** and **Help**. |
| Reminder | "Tap to start duty" when the duty hours begin. Also on days off. |
| Sudden speed-ups | Weak GPS and changes that no normal vehicle can make are left out. |
| For the owner | The website shows since when location is off, and which settings the phone has. |

## How to test

1. **Update** off duty. The bottom of the screen says Version 1.4.0, and the rider is still joined. The setup opens if something is missing.
2. **Setup.** Do each step. On Xiaomi the page for Autostart opens: turn on Team Tracker and come back.
3. **Location off at the start.** Switch location off, tap **Start duty**, say no to the question and lock the phone. It must sound at once, after 2 and after 5 minutes, and then stay silent.
4. **Location on again.** One soft sound, the notice goes away, and the route begins.
5. **Location off during duty.** The same warning. Then tap **Break**: it must stay silent.
6. **Website.** Within about a minute the rider shows "Location off since".
7. **Automatic start.** Turned on by the owner and agreed by the rider. Within the duty hours, without tapping End duty before, drive for at least 10 minutes with the app closed.

## Not checked yet

Only a real phone can show these: the sounds with the screen off, the setup pages of each phone maker, whether Android lets recording begin while location is off, automatic start on a real ride, and the battery use.
