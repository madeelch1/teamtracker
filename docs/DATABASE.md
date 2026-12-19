# Database

TiDB Cloud Starter (MySQL compatible), in Singapore. Five tables, created by [schema.sql](../web/db/schema.sql). SchemaSpy documentation is in [docs/schemaspy](schemaspy/index.html); download the folder and open `index.html` in a browser.

```mermaid
erDiagram
    teams ||--o{ riders : has
    riders ||--o{ shifts : works
    riders ||--o{ points : records
    shifts ||..o{ points : groups
    teams { int id PK
      varchar name
      varchar code }
    riders { char id PK
      int team_id FK
      varchar name "code name"
      char code_hash "scrambled"
      char token_hash "scrambled"
      bigint last_seen_at
      double last_lat
      double last_lng }
    shifts { char id PK
      char rider_id FK
      bigint started_at
      bigint ended_at "empty while on duty" }
    points { char rider_id PK
      bigint recorded_at PK
      char id PK
      char shift_id
      double lat
      double lng
      float accuracy
      float speed }
    failed_attempts { bigint id PK
      char who "scrambled address"
      bigint at }
```

The same tables as drawn by SchemaSpy:

![Tables and how they connect, drawn by SchemaSpy](schemaspy/diagrams/summary/relationships.real.large.png)

## What each table is for

| Table | One row is | Example |
|---|---|---|
| `teams` | The team | Karachi Riders, K7MPQ4 |
| `riders` | One person and their phone | Falcon, last seen 17:21 at 24.8607, 67.0011 |
| `shifts` | One Start duty to End duty | Falcon, 08:55 to 17:45 |
| `points` | One GPS reading | Falcon, 09:14:30, 24.8607, 67.0011, accurate to 8 m, 9.2 m/s |
| `failed_attempts` | One wrong code or password | Kept for one day, to stop guessing |

## What is not stored

- **Trips, stops, distance and time riding.** They are calculated from `points` each time, so the rules can change without losing data.
- **Real names, phone numbers and email addresses.** Riders appear under code names.
- **Readable secrets.** Rider codes, phone secrets and network addresses are scrambled with a key that is not in the database.

## Size

A rider moving for 8 hours makes about 1,900 points. Ten riders for 30 days make about 576,000 points. At a rough 250 bytes each, that is about 150 MB of the free 5 GiB.

## Deleting

Removing a rider deletes their shifts and points too.

## Update the SchemaSpy pages

In GitHub, open **Actions**, choose **Database check and SchemaSpy** and click **Run workflow**. It tests the SQL on a real TiDB, then makes the pages. Download the `schemaspy` artifact into `docs/schemaspy`. Run it only when `schema.sql` or `sqlStore.ts` changes.
