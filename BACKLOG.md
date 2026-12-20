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
