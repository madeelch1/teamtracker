# Workflows

Approved by Adeel on 2026-12-20. Scope and reasons are in [PRD.md](PRD.md).

## Screens

**Rider app (3 screens)**

| Screen | What is on it |
|---|---|
| Join | Short note on what is tracked and that it is public for the hackathon, **I agree**, team code, rider code, **Join** |
| Duty | Team name and team code always at the top, code name, time on duty, "All synced" or "42 points saved", one small **Start duty / End duty** button |
| Help | Location permission and battery settings for this phone |

**Website (3 pages)**

| Page | What is on it |
|---|---|
| `/demo` | Public. Map with every rider, rider list with status, and a journey panel. `/` opens this page too. |
| `/admin` | Asks for the admin password. Add rider, New code, Remove. |
| `/get-app` | Public. APK download and install steps. |

## 1. Owner adds a rider

```mermaid
sequenceDiagram
    actor Owner
    participant Web as Website
    participant API as Server
    participant DB as TiDB
    Owner->>Web: Open /admin, enter admin password
    Owner->>Web: Add rider "Falcon"
    Web->>API: Create rider
    API->>DB: Save rider and hashed rider code
    API-->>Web: Team code and 6-digit rider code
    Web-->>Owner: Message to copy into WhatsApp
```

The rider code is shown once. If it is lost, the owner clicks **New code**.

## 2. Rider joins (once)

```mermaid
sequenceDiagram
    actor Rider
    participant App as Android app
    participant API as Server
    Rider->>App: Install APK, read notice, tap I agree
    Rider->>App: Enter team code and rider code
    App->>API: Join
    alt Codes are correct
        API-->>App: Secret token for this phone
        App-->>Rider: Duty screen
    else Wrong or already used
        API-->>App: Error
        App-->>Rider: "Check the codes or ask for a new one"
    end
```

This is the only step that needs internet at the time.

## 3. Rider works a shift

```mermaid
flowchart TD
    A[Tap Start duty] --> B{Location allowed<br/>and GPS on?}
    B -- No --> C[Explain and open settings] --> B
    B -- Yes --> D[Notification shows tracking is on]
    D --> E[Record a point about every 15 s while moving]
    E --> F[Save on the phone]
    F --> G{Internet?}
    G -- Yes --> H[Send about every 30 s]
    H --> I{Server confirmed?}
    I -- Yes --> J[Delete those points from the phone]
    I -- No --> K[Keep and try again]
    G -- No --> K
    J --> L{End duty tapped?}
    K --> L
    L -- No --> E
    L -- Yes --> M[Stop recording, send what is left]
```

Anything unsent at End duty goes when the app is next open with internet, even the next day.

## 4. Anyone views the dashboard

1. Open `/demo`. The map shows every rider and refreshes about every 15 seconds.
2. Each rider has one status:

| Status | Meaning |
|---|---|
| On duty | On duty, last update under 2 minutes ago |
| No signal | On duty, last update 2 minutes ago or more. Amber triangle at the last known place, with "Last seen 17:21, 31 min ago". |
| Off duty | Not on duty. No marker. The list shows "Duty ended at 17:45". |

The server cannot tell why a rider has no signal: no internet, phone off, GPS off or app closed all look the same. When the phone reconnects, the saved points fill in the path. If a rider taps End duty without internet, they show as No signal until the phone syncs.

3. Click a rider, on the map or in the list, and choose a date. Days and times follow the viewer's own time zone.
   - The map moves to that rider, wherever they are. Riders can be in different countries.
   - Only that rider's path, numbered stops and timeline are drawn.
   - Other on-duty riders stay on the map as plain markers with their code names.
   - Clicking another rider switches to their path.
   - Off-duty riders have no live marker, but can be picked from the list to see a past day.
4. See the path on the map, the day's total distance (km and miles), time on duty, riding and stopped, and a timeline from Start duty to End duty with every stop, for example:

```
09:05  Start duty
09:05 - 09:43  Trip   12.4 km   38 min
09:43 - 10:10  Stop 1           27 min
10:10 - 10:31  Trip    6.1 km   21 min
10:31 - 10:40  No data           9 min
```

## 5. Owner changes or removes a rider

- **New code:** for when a rider changes phone, reinstalls the app or loses the code. A rider code works once, on one phone, so a new phone needs a new code. The old phone stops working once the new one joins, and the rider's past journeys stay.
- **Remove:** the rider disappears from the dashboard, their phone stops sending, and their journey data is deleted.

## Rules

| Rule | Value |
|---|---|
| Stop | Within about 50 m for at least 5 minutes |
| Trip | Movement between two stops |
| No data | More than 2 minutes between points while on duty, unless the rider was standing still and the phone reported it |
| Distance | Sum of the gaps between accurate points. An estimate. |
| Wrong codes or password | Limited attempts |

While a rider stands still, the app sends a small "still here" update so the dashboard does not show No signal.
