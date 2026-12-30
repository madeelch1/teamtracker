# Team Tracker 1.3.0

Replaced by [1.4.0](RELEASE-1.4.0.md).

**Download:** https://github.com/madeelch1/teamtracker/releases/download/v1.3.0/teamtracker-1.3.0.apk

It replaces [1.2.4](RELEASE-1.2.4.md), goes over every older version, and keeps the rider joined. Update off duty, when the app says **All synced**.

- **With 1.2.2 to 1.2.4:** open the app off duty and update from the notice inside it.
- **With 1.2.1 or older:** download the file from the website and install it once. Later updates come inside the app.

An older version cannot be put back over it without uninstalling first.

## What is new since 1.2.4

| What | How it works |
|---|---|
| Today on the first screen | Distance, average and top speed, stops, riding and breaks |
| History, instead of My hours | A bar for each of five days, with riding, not moving and break. The arrows go back as far as the rider worked. Tapping a bar shows that day. |
| Hard braking, sharp turns, sudden speed-ups | From the speed and direction only. The phone's tilt and shaking are not used any more. Only owners in `TEST_OWNERS` see them on the website. |
| GPS every second | Above 20 km/h, or every 2 seconds with less than 20% battery. As few positions as before are kept and sent, but all of them around the events above. |

On the day of the update, riding time and speeds show a dash when the rider had already ridden that day: only a part of the day was measured.

## How to test

1. **Update** off duty. The bottom of the screen says Version 1.3.0, and the rider is still joined.
2. **History.** Open it, go back with the arrow and tap some days. The numbers of past days are the same as on the website. Without internet, past days show hours and maybe distance only.
3. **Battery.** Write it down at the start and the end of a working day, and compare with 1.2.4. If it uses much more, the pace of the GPS is changed in the next version.
4. **Braking.** On an empty road, with nobody behind you, brake firmly from about 40 km/h. After the next upload, the rider's day on the website has a Driving row with the time, the speeds and the place. Note the time of real ones, to compare.
5. **Normal traffic.** Ride as always. Count what is shown that was not hard: the limits can be changed.

## Not checked yet

Only a real phone can show these: battery use with the GPS every second, how many events are false, and the new screens on small phones.
