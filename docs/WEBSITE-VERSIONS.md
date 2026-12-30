# Website versions

The newest is at the top. The website shows it in the footer, from [webVersion.ts](../web/core/webVersion.ts). A test checks that both are the same. The rider app has its own versions.

- The last number goes up for a repair, the middle one for something new, the first one for a big change.

## 2.1.1

31 December 2026

- The map now also works in browsers without 3D graphics (WebGL2). They get a simple map by themselves, with riders, routes, stops and the replay. Before, the whole page failed there.
- If a browser loses its 3D graphics while the page is open, the simple map takes over.
- If even that fails, a note takes the place of the map, and the rest of the page goes on.

## 2.1.0

31 December 2026

- **About us** page: why Team Tracker was made, what it does for a small fleet, and who made it.
- The privacy page says that Team Tracker is in its beta phase.
- A footer with the version, About us and Privacy.
- The beta and the demo have no end date any more.
- A warning beside a rider when something is wrong: location off, no connection, not started, or a phone that is not ready. The day of the rider lists the settings of the phone, from app 1.4.0.
- The page to get the app lists every permission of the app, and why it is needed.
- With location off the hours of duty count while the phone keeps in touch.

Updates before this had no number. They are in the [ledger](../LEDGER.md).
