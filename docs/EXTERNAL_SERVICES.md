# External services, APIs and URLs

Every outside service the project uses, for reviewers. Checked on 2026-12-20. Update this page whenever one is added or removed.

## Used by the running application

| Service | URL | Called by | Purpose | Key or account | Cost and limit |
|---|---|---|---|---|---|
| OpenFreeMap | `https://tiles.openfreemap.org` | Viewer's browser | Street map | None | Free, no limit on map views or requests. No uptime guarantee. |
| TiDB Cloud Starter | Host in the `DATABASE_URL` secret | Our server only | Stores riders, shifts and location points | Adeel's account | Free quota per instance: 5 GiB row storage, 50 million request units a month |
| Vercel | The project's `*.vercel.app` address | Rider app, viewer's browser | Runs the website and our API | Adeel's account | Free plan includes 1,000,000 function calls a month |
| GitHub Releases | `https://github.com/madeelch1/teamtracker/releases` | Rider's phone, once | APK download | None to download | Free |

### Map URLs in detail

All map requests go to one host, with no API key:

| URL | What it returns |
|---|---|
| `https://tiles.openfreemap.org/styles/positron` | Map style (light). `bright` and `liberty` are alternatives. |
| `https://tiles.openfreemap.org/planet` | Address of the current street tiles |
| `https://tiles.openfreemap.org/planet/{version}/{z}/{x}/{y}.pbf` | Street tiles |
| `https://tiles.openfreemap.org/natural_earth/ne2sr/{z}/{x}/{y}.png` | Background shading when zoomed out |
| `https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf` | Label fonts |
| `https://tiles.openfreemap.org/sprites/ofm_f384/ofm` | Map icons |

- **MapLibre GL JS** (open source, BSD-3-Clause) draws the map. It is a code library, not a service.
- **Credit** must stay visible on the map: OpenFreeMap, OpenMapTiles and OpenStreetMap.
- **Karachi:** tiles for Saddar, Clifton, Gulshan-e-Iqbal, Korangi and North Nazimabad were checked and contain named roads.
- **What the map service can see:** the viewer's IP address and which area they look at. Riders' locations are drawn in the browser and are not sent to it.

### Our own API (planned)

| Method and path | Called by | Protection |
|---|---|---|
| `POST /api/join` | Rider app | Team code and rider code, limited attempts |
| `POST /api/sync` | Rider app | Phone's secret token |
| `GET /api/riders` | Website | Public for the hackathon |
| `GET /api/riders/:id/journey?date=` | Website | Public for the hackathon |
| `/api/admin/*` | Website | Admin password |

## Used only to build the project

| Service | URL | Purpose |
|---|---|---|
| GitHub and GitHub Actions | `https://github.com/madeelch1/teamtracker` | Code, and the APK build started by hand. Standard build machines are free for public repos. |
| npm registry | `https://registry.npmjs.org` | Code libraries |
| Google and Maven repositories | `https://dl.google.com`, `https://repo.maven.apache.org` | Android libraries, downloaded by GitHub during the APK build |
| Google Fonts | `https://fonts.googleapis.com`, `https://fonts.gstatic.com` | Fira Sans in the mock screens |
| SchemaSpy, MySQL and TiDB images | `https://hub.docker.com` | Test the SQL and document the tables, on GitHub only |
| UI UX Pro Max | `https://github.com/nextlevelbuilder/ui-ux-pro-max-skill` | Starting point for the design (MIT) |

## Planned for later

| Service | Purpose |
|---|---|
| Cloudflare and Hostinger | `maloomat.pk` address |
| Resend | Login emails in a production version |

## Not used

Google Maps, Mapbox, SMS services, address lookup (geocoding), route planning, advertising and analytics.

## Secrets

`DATABASE_URL`, `ADMIN_PASSWORD` and `SESSION_SECRET` are stored in Vercel, never in this repo. See [SETUP.md](SETUP.md).
