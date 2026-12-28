# Team Tracker 1.2.4: the app for everyone

**Download:** https://github.com/madeelch1/teamtracker/releases/download/v1.2.4/teamtracker-1.2.4.apk

It replaces 1.2.3, goes over every older version, and keeps the rider joined. Update off duty, when the app says **All synced**.

- **With 1.2.2 or 1.2.3:** open the app off duty and update from the notice inside it.
- **With 1.1.x or older:** download the file from the website and install it once. Later updates come inside the app.

An older version cannot be put back over it without uninstalling first.

## What is new since 1.2.3

What came before, such as wrong clocks and fewer uploads, is in [the 1.2.3 notes](RELEASE-1.2.3.md).

| What | How it works |
|---|---|
| Change team | Off duty, a rider can enter the codes of a new team. Rides not sent yet go to the old team first. The new team never sees old rides. |
| Refused rides | When the old team no longer accepts this phone, the app says how many rides are unsent, and asks before it deletes them from the phone |
| New readings, on duty only | Battery at 20, 10 and 5%, internet and location on or off, weak GPS, air pressure, and possible hard braking. Only owners in the setting `TEST_OWNERS` see them on the website. |
| Longer offline | The phone keeps its newest 3,000 log entries, before 1,000 |

## How to test

1. **Update.** The bottom of the screen says Version 1.2.4, and the rider is still joined.
2. **Readings.** Ride for 20 minutes. On the website, open the rider's day and **Test readings**. The air pressure stays empty on a phone without a barometer.
3. **Internet and location.** On duty, switch mobile data off for 2 minutes, then location for 2 minutes. Both times appear in the readings.
4. **Floor.** Park, wait a minute, go up some floors for 5 minutes, come back and ride on. The stop shows about that many floors.
5. **Braking.** On an empty road, with nobody behind you, brake firmly from about 40 km/h. It appears on the map after the next upload. Note the time of real ones, to compare.
6. **Change team.** Off duty, tap **Change team** and enter the codes of a second test team. The old rides stay with the old team.
7. **Battery.** Write it down at the start and the end of a working day, and compare with 1.2.3.

## Not checked yet

Only real phones can show these: the battery used by the new sensors, how many brakings are false, how right the floors are, and phones from Xiaomi, Oppo, Vivo and Realme.
