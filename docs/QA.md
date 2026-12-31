# QA plan

What to test before and after every release, so that a problem is found by us and not by an owner or a rider.

## Why this plan exists

On 31 December 2026 the live page failed in the owner's own Chrome. The map needs a browser feature for 3D graphics (WebGL2), that Chrome did not give it, and the one error took the whole page down. Three things were missed:

- No test used a browser without WebGL2.
- No test opened the pages in a browser at all. The tests covered only the logic.
- After the release, the live site was checked signed out only.

## Rules

1. **No release on red.** Every check of step 1 passes on the exact commit that goes live. Only Adeel can decide to go without one, and the ledger says so.
2. **One broken part must not take the page down.** For anything outside our control (map, internet, location, Google, browser features), test that it is missing, that it is slow, and that it goes away midway.
3. **Every bug gets a test first.** It must fail on the broken version.
4. **"Tested" says where.** Name the browser, the size, signed in or not, and made-up or real riders. Say what was not tested.
5. **A release is done after the live check, not after the deploy.**

## Step 1: automatic, on every push

GitHub runs these in the Checks workflow. On a PC, run them in `web`.

| What | Command |
|---|---|
| Logic of the website and the app | `npm test` in `web` and in `mobile` |
| Types and build | `npm run typecheck`, `npm run build` |
| Database rules on a real TiDB | GitHub only |
| Kotlin code of the app | GitHub only, the Kotlin workflow |
| Every page in a real Chrome | `npm run check-pages` |
| No private data | `node scripts/check-private.mjs` |

`check-pages` uses made-up riders. It does all of this four times: with and without 3D graphics, on a computer (1366 x 768) and a phone (390 x 844).

| Part | What it does |
|---|---|
| Public pages | Opens home, about, privacy, get the app, the demo and a wrong shared link. Plays a ride on the demo. |
| Map of the owner | Signs in, opens every rider, changes speed, arrows, start and end, plays a ride and follows it |
| Moving the map | Mouse, wheel, one finger, two fingers, buttons, and out to whole countries |
| Other pages | Summary and Riders, from the menu and opened directly |
| Shared link | Makes a link and opens it |
| No map service | The map data does not load. Riders and hours must still show. |
| No internet | Goes offline for a while and comes back |
| Graphics lost | The browser loses its 3D graphics, and gets them back or not |

After every step the page must still be there, without errors, and not wider than the screen.

A new page, button or outside service gets its step in [check-pages.mjs](../web/scripts/check-pages.mjs) in the same change.

## Step 2: by hand, before a release

- [ ] The change itself, in the state it is for: on duty, on a break, off duty, no signal, a new rider with no data, and a long day with many rides
- [ ] The oldest app that riders still use works with the new website
- [ ] Firefox or Edge, when the change touches the map or the layout. Safari on an iPhone when one is at hand.
- [ ] The reviewers in `.claude/agents` say yes

## Step 3: right after a website deploy

- [ ] Vercel says "Deployment has completed", and the footer shows the new version
- [ ] `npm run check-live` passes. It opens the public pages of the live site and changes nothing.
- [ ] Someone signs in on the live site and opens the map, one rider's day, a replay, Summary and Riders
- [ ] If one of these fails, go back to the previous version first, then look for the cause. In Vercel: Deployments, the previous one, Instant Rollback.

## Step 4: for a new app version

On a real phone, best a Xiaomi or another brand that puts apps to sleep. Install it over the old version.

- [ ] The rider is still joined, and points not yet sent arrive
- [ ] Start, break, resume and end duty. The owner sees each within a minute or two.
- [ ] Phone locked for 30 minutes while moving: no gap in the route
- [ ] Location off on duty: sound at once, and the owner sees it. Location on again: recording goes on by itself.
- [ ] Internet off for 10 minutes: the points arrive later with the right times
- [ ] Automatic start at the set hour without opening the app
- [ ] Phone restarted on duty: recording goes on
- [ ] Battery use over one working day, written down

## Known gaps

- Safari and Firefox are not tested automatically.
- The signed-in live site is checked by a person, because only the owner can sign in.
- `check-pages` runs the development version of the website, because made-up riders are never in the public one. The build is checked separately.
- The app on a real phone is tested by hand.
