# Design rules

For the website and the rider app. Started from the UI UX Pro Max skill (minimal Swiss style, tracking blue, Fira Sans) and adapted. See the screens in [docs/mockups/v2.html](docs/mockups/v2.html).

## Principles

1. The map is the product. Everything around it stays quiet.
2. A journey looks the same on the map and in the timeline: solid blue line for a trip, numbered dot for a stop, dashed grey line for no data. On the map, arrows show the direction, and **Start** (green) and **End** (black) carry their times. A short stop is a small light dot. In the owner's Speed view the line has three colours from slow to fast: `#B45309`, `#1D4ED8`, `#9D174D`. With several rides on the map, only stop numbers, arrows and slow parts are marked. During a replay, the part still to come is grey, `#8B9992`.
3. Never show old data as live. Every position carries the time it was last updated.
4. The rider app is minimal: team name and code at the top, time on duty in the middle, one small button at the bottom.

## Logo

A letter T made of three riders joined by one road. The bright point is live. Files: [logo](docs/brand/logo.svg) and the bolder [favicon](docs/brand/favicon.svg) for small sizes. On the website it is `web/app/ui/Logo.tsx`. `node mobile/scripts/make-icons.mjs` makes the image files for the app and for phone home screens. Do not recolour it or change the shapes.

## Colour

Green and white, with blue only for routes.

| Name | Hex | Use |
|---|---|---|
| Ink | `#101A15` | Text, stop markers |
| Muted | `#5A6861` | Secondary text |
| Line | `#E1E7E3` | Borders |
| Mint | `#E3F3EA` | Selected rider, break screen |
| Green | `#0B7A43` | Main buttons, on duty |
| Deep green | `#0A3D29` | The whole rider screen while on duty |
| Route blue | `#1D4ED8` | Journey path |
| Live | `#6EF0AE` | The live point in the logo only |
| Amber | `#8A4B00` | No signal |
| Red | `#B42318` | End duty, remove, stop sharing |

In the rider app, the colour of the whole screen shows the state. Status always has a word and a shape as well.

## Type

Geist on the website, the phone's own font in the app. Large thin numbers for time. Tabular figures so times line up.

## Layout

- Corners: 12 px on controls, 18 px on panels. No decorative shadows.
- On wide screens the map fills the page and panels float on top. The map's credit line stays visible.
- On phones: map on top, riders and journey below.
- Touch targets: at least 48 px in the app.
- Text contrast at least 4.5:1, visible keyboard focus, reduced motion respected.

## Words

Use the same word everywhere: Start duty, Break, Resume, End duty, trip, stop, no data, no signal. Buttons say what happens.
