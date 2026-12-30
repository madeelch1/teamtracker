# External services, APIs and URLs

Every outside service the project uses, for reviewers. Checked on 2026-12-20. Update this page whenever one is added or removed.

## Used by the running application

| Service | URL | Called by | Purpose | Key or account | Cost and limit |
|---|---|---|---|---|---|
| OpenFreeMap | `https://tiles.openfreemap.org` | Viewer's browser | Street map | None | Free, no limit on map views or requests. No uptime guarantee. |
| TiDB Cloud Starter | Host in the `DATABASE_URL` secret | Our server only | Stores riders, shifts and location points | Adeel's account | Free quota per instance: 5 GiB row storage, 50 million request units a month |
| Google sign-in | `https://accounts.google.com/gsi/client` (button), `https://www.googleapis.com/oauth2/v3/certs` (public keys) | Owner's browser; our server | Signs owners in | Public client ID, no secret. Adeel's Google Cloud project. | Free |
| Vercel | `https://teamtracker-eosin.vercel.app` | Rider app, viewer's browser | Runs the website and our API | Adeel's account | Free plan includes 1,000,000 function calls a month |
| Vercel Web Analytics | `/_vercel/insights` on our own site | Viewer's browser | Counts page visits, countries and devices, without cookies. Share links are counted without their secret. | Adeel's account, switched on in the Vercel project | Free plan includes 50,000 events a month |
| GitHub Releases | `https://github.com/madeelch1/teamtracker/releases`, `https://api.github.com` (newest version) | Rider's phone, once, and from inside the app for updates (1.2.2 and later) | APK download | None to download | Free |
| Google Play services on the phone | On the phone itself, no URL of ours | Rider app | Position, and from 1.2.2 noticing that the rider drives | None | Free |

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
| `POST /api/history` | Rider app, from 1.3.0 | Phone's secret token. The rider's own days only, up to five at a time. |
| `GET /api/riders`, `GET /api/riders/:id/journey?date=&zone=` | Website | Signed-in owner, own team only |
| `POST /api/riders`, `DELETE /api/riders/:id`, `POST /api/riders/:id/code` | Website | Signed-in owner, own team only |
| `POST` and `DELETE /api/riders/:id/share` | Website | Signed-in owner, own team only |
| `GET` and `PATCH /api/team` | Website | Signed-in owner |
| `POST /api/teams`, `POST /api/teams/:id/open` | Website | Signed-in owner, own teams only |
| `GET /api/summary?period=&zone=` | Website | Signed-in owner, own team only |
| `POST` and `DELETE /api/session` | Website | Google token to sign in |
| `GET /api/share/:token` | Anyone with the link | Secret link, ends after 4 hours |
| `GET /api/demo/rides` (the list), `GET /api/demo/rides/:id` (one route) | Anyone | Public, made-up rides only |
| `PUT /api/team/auto`, `PUT /api/riders/:id/hours` | Website | Signed-in owner, own team only |
| `PUT /api/team/base` | Website | Signed-in owner, own team only. The base is never on the demo or a shared link. |

### Can other people or systems use the API?

Anyone on the internet can reach it, but only the public demo answers without proof of who is asking.

| Caller | How access starts | What each request carries |
|---|---|---|
| Rider app | Team code and rider code, once | `Authorization: Bearer` with a random 256-bit token. It is not a JWT. The database keeps only its HMAC-SHA-256 hash. |
| Owner, on the website | Google sign-in with OpenID Connect. Google's ID token is a JWT, checked with Google's public RS256 keys. | A cookie signed with HMAC-SHA-256, valid for 30 days. It holds the owner's ID, not a JWT. Scripts on the page cannot read it. |
| Shared link | The owner makes a link | A random token in the address, for 4 hours |
| Public demo | Nothing | Nothing. Read only. |

- There are no API keys or OAuth clients for other systems, so an outside program cannot act for an owner.
- Changes by owners are accepted only from our own pages.
- Other websites cannot read the API from a browser, because it sends no CORS headers.
- Signing out removes the cookie from that browser. A copied cookie would work until its 30 days end.

## Used only to build the project

| Service | URL | Purpose |
|---|---|---|
| GitHub and GitHub Actions | `https://github.com/madeelch1/teamtracker` | Code, and the APK build started by hand. Standard build machines are free for public repos. |
| npm registry | `https://registry.npmjs.org` | Code libraries |
| Google and Maven repositories | `https://dl.google.com`, `https://repo.maven.apache.org` | Android libraries, downloaded by GitHub during the APK build |
| Google Fonts | `https://fonts.googleapis.com`, `https://fonts.gstatic.com` | Geist for the website, downloaded when Vercel builds it and then served from our own site. Fira Sans in the mock screens. |
| SchemaSpy, MySQL and TiDB images | `https://hub.docker.com` | Test the SQL and document the tables, on GitHub only |
| Excalidraw | `https://excalidraw.com`, library from `https://esm.sh` | Architecture diagrams |
| LinkedIn | `https://www.linkedin.com` | Links to the team's profiles on `/about`. Nothing is sent. |
| OSRM | `https://router.project-osrm.org` | Asked once for road paths between public places in Karachi and New York, for the made-up riders of the demo and the local preview. Data from OpenStreetMap (ODbL). |
| UI UX Pro Max | `https://github.com/nextlevelbuilder/ui-ux-pro-max-skill` | Starting point for the design (MIT) |

## Not used

Google Maps, Mapbox, SMS services, address lookup (geocoding), route planning, advertising and analytics.

## Secrets

`DATABASE_URL` and `SESSION_SECRET` are stored in Vercel, never in this repo. See [SETUP.md](SETUP.md).
