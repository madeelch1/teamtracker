# Database

TiDB Cloud Starter (MySQL compatible), in Singapore. Seven tables, created by [schema.sql](../web/db/schema.sql). SchemaSpy documentation is in [docs/schemaspy](schemaspy/index.html); download the folder and open `index.html` in a browser.

```mermaid
erDiagram
    owners ||--o{ teams : owns
    teams ||--o{ riders : has
    riders ||--o{ shifts : works
    riders ||--o{ points : records
    riders ||--o{ shares : "is shared by"
```

The same tables as drawn by SchemaSpy:

![Tables and how they connect, drawn by SchemaSpy](schemaspy/diagrams/summary/relationships.real.large.png)

## What each table is for

| Table | One row is | Example |
|---|---|---|
| `owners` | One person who signed in with Google | Their Google account number, email and the team they opened last |
| `teams` | One team | Karachi Riders, its owner, its team code, its base if the owner chose one, and whether duty may start by itself |
| `riders` | One rider and their phone | Falcon, last seen 17:21 at 24.8607, 67.0011, duty hours 7 AM to 10 PM. Also when the phone last reached the server, whether location is on, and from app 1.4.0 which settings it has. |
| `shifts` | One stretch of work or break | Falcon, work, 08:55 to 10:40, 24.4 km, 3 stops. When the phone's clock was wrong, the real times are in `true_started_at` and `true_ended_at`, beside the ones it gave. |
| `points` | One GPS reading | Falcon, 09:14:30, 24.8607, 67.0011, accurate to 8 m, 9.2 m/s. From app 1.2.1 also steps a second, shaking, charging, satellites, and a counter since the phone was switched on, to recognise a wrong clock. The real time is then in `true_at`. |
| `shares` | One live location link | Falcon, ends at 18:20 |
| `phone_logs` | One thing that happened to the app on a phone, from app 1.2.2 | Falcon, 09:15, battery 82%. Also that the phone came from another team, without its name. From app 1.2.4 also a low battery, internet and location on or off, weak GPS, the air pressure once a minute, and possible hard braking. From app 1.3.0 hard braking, sharp turns and sudden speed-ups, with the speeds. Never a place. Kept for 30 days. |
| `failed_attempts` | One wrong code | Kept for one day, to stop guessing |

## What is not stored

- **Trips and the places of stops.** They are calculated from `points`, so the rules can change without losing data. Each shift keeps only its totals, for the summary. To work them out again, set `distance_m` to NULL.
- **Riders' real names, phone numbers and email addresses.** Riders appear under code names. Only owners' email addresses are kept.
- **Readable secrets.** Phone secrets, shared links and network addresses are scrambled. Rider codes are encrypted, so the owner can see them again. The key is not in the database.

## Size

A rider moving for 8 hours makes about 1,900 points. Ten riders for 30 days make about 576,000 points. At a rough 250 bytes each, that is about 150 MB of the free 5 GiB.

## Upgrading

Scripts in [web/db/upgrades](../web/db/upgrades) change an older database without losing data. Run the upgrade, then `schema.sql`. The GitHub check tests this on a real TiDB.

## Deleting

Removing a rider deletes nothing. It fills `removed_at`, which hides the rider, stops their phone and codes, and frees the name. Their shifts, points and logs stay. Data is deleted by hand, when someone asks for it.

## Update the SchemaSpy pages

In GitHub, open **Actions**, choose **Database check and SchemaSpy** and click **Run workflow**. It tests the SQL on a real TiDB, then makes the pages. Download the `schemaspy` artifact into `docs/schemaspy`. Run it only when `schema.sql` or `sqlStore.ts` changes.
