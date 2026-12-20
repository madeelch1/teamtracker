# External services, APIs and URLs

Every outside service the project uses, for reviewers. Checked on 2026-12-20. Update this page whenever one is added or removed.

## Used by the running application

| Service | URL | Called by | Purpose | Key or account | Cost and limit |
|---|---|---|---|---|---|
| OpenFreeMap | `https://tiles.openfreemap.org` | Viewer's browser | Street map | None | Free, no limit on map views or requests. No uptime guarantee. |
| TiDB Cloud Starter | Host in the `DATABASE_URL` secret | Our server only | Stores riders, shifts and location points | Adeel's account | Free quota per instance: 5 GiB row storage, 50 million request units a month |
| Google sign-in | `https://accounts.google.com/gsi/client` (button), `https://www.googleapis.com/oauth2/v3/certs` (public keys) | Owner's browser; our server | Signs owners in | Public client ID, no secret. Adeel's Google Cloud project. | Free |
| Vercel | `https://teamtracker-eosin.vercel.app` | Rider app, viewer's browser | Runs the website and our API | Adeel's account | Free plan includes 1,000,000 function calls a month |
| GitHub Releases | `https://github.com/madeelch1/teamtracker/releases`, `https://api.github.com` (newest version) | Rider's phone, once | APK download | None to download | Free |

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

### Our own API

| Method and path | Called by | Protection |
|---|---|---|
| `POST /api/join` | Rider app | Team code and rider code, limited attempts |
| `POST /api/sync` | Rider app | Phone's secret token |
| `GET /api/riders`, `GET /api/riders/:id/journey?date=&zone=` | Website | Signed-in owner, own team only |
| `POST /api/riders`, `DELETE /api/riders/:id`, `POST /api/riders/:id/code` | Website | Signed-in owner, own team only |
| `POST` and `DELETE /api/riders/:id/share` | Website | Signed-in owner, own team only |
| `GET` and `PATCH /api/team` | Website | Signed-in owner |
| `POST /api/teams`, `POST /api/teams/:id/open` | Website | Signed-in owner, own teams only |
| `GET /api/summary?period=&zone=` | Website | Signed-in owner, own team only |
| `POST` and `DELETE /api/session` | Website | Google token to sign in |
| `GET /api/share/:token` | Anyone with the link | Secret link, ends after 4 hours |
| `GET /api/demo/rides` (the list), `GET /api/demo/rides/:id` (one route) | Anyone | Public, only teams whose owner opted in, until the beta ends |
| `PUT /api/team/public` | Website | Signed-in owner, own team only |

## Used only to build the project

| Service | URL | Purpose |
|---|---|---|
| GitHub and GitHub Actions | `https://github.com/madeelch1/teamtracker` | Code, and the APK build started by hand. Standard build machines are free for public repos. |
| npm registry | `https://registry.npmjs.org` | Code libraries |
| Google and Maven repositories | `https://dl.google.com`, `https://repo.maven.apache.org` | Android libraries, downloaded by GitHub during the APK build |
| Google Fonts | `https://fonts.googleapis.com`, `https://fonts.gstatic.com` | Geist for the website, downloaded when Vercel builds it and then served from our own site. Fira Sans in the mock screens. |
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

`DATABASE_URL` and `SESSION_SECRET` are stored in Vercel, never in this repo. See [SETUP.md](SETUP.md).
