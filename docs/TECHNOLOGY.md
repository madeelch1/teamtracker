# Technology

Every technology in the project, with exact versions installed on 2026-12-20. The short version is in the [PRD](PRD.md#6-technology-stack).

## Languages

| Language | Used for |
|---|---|
| TypeScript | Website, API and Android app |
| SQL | Database tables and queries |
| HTML and CSS | Website pages. Plain CSS, no CSS framework. |
| JavaScript, Python and PowerShell | Small helper scripts for icons, mock screens and secrets |
| YAML | GitHub Actions workflows |

## Website and API

| Technology | Version | Used for | License |
|---|---|---|---|
| Next.js (App Router) | 16.5.3 | Website pages and API in one project | MIT |
| React and React DOM | 19.3.1 | Screens | MIT |
| MapLibre GL JS | 6.23.0 | Draws the map, routes and riders | BSD-3-Clause |
| pbf, @mapbox/vector-tile | 5.2.1, 3.0.0 | Read the map data for the simple map, in browsers without WebGL2. MapLibre uses them too. | BSD-3-Clause |
| TiDB serverless driver (`@tidbcloud/serverless`) | 0.3.0 | Sends SQL to the database over HTTPS | Apache-2.0 |
| Geist | Not versioned | Website font, loaded through Next.js | OFL-1.1 |

## Android app

| Technology | Version | Used for | License |
|---|---|---|---|
| React Native | 0.88.2 | Android app from TypeScript code | MIT |
| React | 19.3.0 | Screens | MIT |
| Expo SDK | 58.1.4 | App framework and access to phone features | MIT |
| expo-location | 58.0.24 | GPS, also with the screen locked, with a visible notice | MIT |
| expo-task-manager | 58.0.16 | Runs the recording task in the background | MIT |
| expo-sqlite | 58.0.19 | Keeps points on the phone until the server confirms them | MIT |
| expo-secure-store | 58.0.4 | Keeps the phone's secret token safe | MIT |
| expo-crypto | 58.0.9 | Makes a unique ID for every point | MIT |
| ride-sense | 1.4.0 | Our own Kotlin module in `mobile/modules/ride-sense`: the recorder, automatic start, walking rhythm, charging, satellites, and from 1.2.4 air pressure, low battery, and internet and location on or off, a clock nobody can set, and updates. From 1.3.0 hard braking, sharp turns and sudden speed-ups, from the GPS only. From 1.4.0 the warning with sound when location is off, the reminder, and the pages for battery and Autostart. Location all the time and physical activity are asked only for automatic start and going on after a restart. | Apache-2.0 |
| expo-constants | 58.0.16 | Reads the app version and server address | MIT |
| react-native-safe-area-context | 5.11.1 | Keeps content clear of the status bar | MIT |

The app runs on Android 7 or newer.

## Data

| Technology | Used for |
|---|---|
| TiDB Cloud Starter (MySQL compatible), AWS Singapore | Owners, teams, riders, shifts, GPS points and shared links |
| SQLite | Unsent points on the rider's phone |
| SchemaSpy | Database documentation and table diagram |

The SQL is written by hand, without an ORM.

## Sign-in and security

| Technology | Used for |
|---|---|
| Google Identity Services | Owner sign-in with OpenID Connect. Google sends a JWT, and the server checks its RS256 signature. No passwords are stored. |
| HMAC-SHA-256 | Signs the owner's session cookie, and scrambles phone tokens and shared links before they are stored |
| AES-256-GCM | Encrypts rider codes in the database |
| HTTPS | All traffic between the phone, website, API and database |

## Hosting and outside services

| Service | Used for | Cost |
|---|---|---|
| Vercel | Runs the website and API, in Singapore | Free plan |
| Vercel Web Analytics | Counts page visits without cookies | Free plan |
| TiDB Cloud | Runs the database | Free quota, $0 spending limit |
| OpenFreeMap | Street map tiles, made from OpenStreetMap data with the OpenMapTiles layout | Free, no key |
| Google Cloud | Sign-in client | Free |
| GitHub | Code, APK builds and APK downloads | Free for public repos |

Every address is listed in [EXTERNAL_SERVICES.md](EXTERNAL_SERVICES.md).

## Tests and builds

| Technology | Version | Used for |
|---|---|---|
| Node.js | 24 | Runs the tests, tools and builds |
| Node.js test runner | Part of Node.js | 187 automatic tests |
| TypeScript compiler | 7.1.2 website, 6.0.3 app | Finds type errors |
| npm | Comes with Node.js | Installs libraries |
| GitHub Actions | Ubuntu machines | Builds the APK and checks the database, started by hand |
| Java (Eclipse Temurin), Gradle and Kotlin | 17, 9.4.1 and 2.2.10 | Builds the Android app, on GitHub only |
| Docker | TiDB 8.5.3, MySQL 8.4 | Tests the SQL on a real TiDB and makes the SchemaSpy pages, on GitHub only |
| mysql2 | 3.27.0 | Connects the database tests to TiDB. Not in the live website. |
| Git | | Version history |

## Design and AI tools

| Tool | Used for |
|---|---|
| Claude Code (Anthropic) | Wrote most of the code, tests and documents, directed by Adeel |
| UI UX Pro Max skill | Starting point for the design rules |
| Excalidraw | Architecture diagrams |
| Mermaid | Smaller diagrams in the documents |
| SVG | Logo and favicon |

The running application does not use AI.

## Main choices and alternatives

| Choice | Why | Alternative |
|---|---|---|
| React Native with Expo | One language for the whole project | Native Kotlin gives more control over background work. We switch only if the ride test fails. |
| TiDB Cloud Starter | Adeel's choice, with a free quota of 5 GiB row storage and 50 million request units a month | TiDB Cloud Zero, which expires after up to 30 days |
| Vercel | Adeel's choice, website and API together | |
| GitHub Actions for the APK | Nothing to install on our computers | Expo's build service, which needs an account |

## Map options compared

| Option | Free allowance | Sign-up | Verdict |
|---|---|---|---|
| **OpenFreeMap with MapLibre** | No limit on map views or requests | None, no API key | **Used** |
| Mapbox | 50,000 map loads a month | Account | Backup |
| MapTiler | 5,000 sessions a month | Account, no card | Pauses when used up |
| Google Maps | 10,000 map loads a month | Billing expected for production | Familiar, but more setup |
| OpenStreetMap's own tile server | Best effort | None | Access can be withdrawn at any time |

OpenFreeMap has no uptime guarantee, so Mapbox is the backup.

## Sources

Checked on 2026-12-20.

- [Expo Location](https://docs.expo.dev/versions/latest/sdk/location/) and [building APKs](https://docs.expo.dev/build-reference/apk/)
- [Android location permissions](https://developer.android.com/develop/sensors-and-location/location/permissions)
- [Vercel Hobby plan](https://vercel.com/docs/plans/hobby)
- [TiDB Cloud Starter pricing](https://www.pingcap.com/tidb-cloud-starter-pricing-details/) and [TiDB serverless driver](https://github.com/tidbcloud/serverless-js)
- [OpenFreeMap](https://openfreemap.org/)
- [awesome-design-md](https://github.com/voltagent/awesome-design-md) and [ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)

Options that were compared: [TiDB Cloud Zero](https://zero.tidbcloud.com/), [Mapbox pricing](https://www.mapbox.com/pricing), [MapTiler pricing](https://www.maptiler.com/cloud/pricing/), [Google Maps pricing](https://developers.google.com/maps/billing-and-pricing/pricing) and [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/).
