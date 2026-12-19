# Backlog

Work we have agreed to do later, or still need to decide. Nothing here is started until Adeel says so. When an item is started or dropped, move it to the bottom table and log it in [LEDGER.md](LEDGER.md).

## Now

| Item | Done when |
|---|---|
| End-to-end test on a real phone | The ride test in [docs/SETUP.md](docs/SETUP.md) passes: locked screen, one stop, time without internet, and the dashboard matches what happened |
| Record the demo video | Video is ready to submit |

## Later

| # | Item | Why | Notes |
|---|---|---|---|
| 1 | Google (Gmail) sign-in for owners | Several owners, each with their own team and private dashboard | Discuss after the end-to-end test. Adeel must create a Google sign-in key. Needs an owners table, a team per owner, and private data per team. Replaces the single admin password. |
| 2 | Remove the public `/demo` page | Live locations must not be public in a real product | Comes with item 1 |
| 3 | `teamtracker.maloomat.pk` address | Easier to remember and share | Add a record in Cloudflare. Must not disturb the existing website and Hostinger email. |
| 4 | Own signing key for the APK | The template key is shared by everyone who uses Expo | Needed before any real release. Riders must reinstall the app once. |

## Ideas, not agreed

| Idea | Notes |
|---|---|
| Rider app in Urdu | Suggested on 2026-12-20, not decided |
| Place names for stops | Needs an address lookup service |

## Finished or dropped

None yet.
