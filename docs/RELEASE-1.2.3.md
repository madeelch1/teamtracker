# Team Tracker 1.2.3

Replaced by [1.2.4](RELEASE-1.2.4.md).

**Download:** https://github.com/madeelch1/teamtracker/releases/download/v1.2.3/teamtracker-1.2.3.apk

From this version there is one app, with our own Kotlin recorder. It replaces 1.1.4 and the test version 1.2.2, goes over every older version, and keeps the rider joined.

- **With 1.2.2:** open the app off duty and update from the notice inside it.
- **With 1.1.x or older:** send everything and end duty first, then download the file from the website and install it once. Later updates come inside the app.

An older version cannot be put back over 1.2.3 without uninstalling first. Send everything before you uninstall: the app must say **All synced**.

## What is new since 1.2.2

| What | How it works |
|---|---|
| Fewer uploads | About once a minute instead of every 15 seconds, to save battery and mobile data. Positions are recorded just as often. While the owner has a moving rider open, or somebody a shared link, it is every 5 seconds. |
| Wrong clocks | A phone whose clock is more than 30 seconds wrong shows the right times on the website, for positions and duty. A clock that is far ahead no longer holds positions back. The times the phone gave are kept. |
| Names | When the owner changes the team's name, the app shows the new one after its next upload |
| Distance on the phone | GPS drift while standing still is no longer counted |

What came with 1.2.2, such as automatic start and the live view, is in [its notes](RELEASE-1.2.2.md). For 1.1.4 users all of that is new too.

## How to test

1. **Update.** The bottom of the screen says Version 1.2.3, and the rider is still joined.
2. **Name.** The app shows the team's name as on the website, after about a minute.
3. **Live view.** Open the rider on the website during a drive. After up to a minute, the marker moves every few seconds.
4. **Clock.** Off duty, switch off automatic time and set the clock 20 minutes ahead. Start duty, move for a few minutes, end duty. The website shows the real times. Then switch automatic time back on.
5. **Automatic start.** As in [the 1.2.2 notes](RELEASE-1.2.2.md#how-to-test), steps 2 to 4 and 9. Write down the battery at the start and the end.

## Not checked yet

Only real phones can show these: how reliably Android notices driving, how much battery a working day takes, and phones from Xiaomi, Oppo, Vivo and Realme.
