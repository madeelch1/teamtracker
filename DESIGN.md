# Design rules

For the website and the rider app. Started from the UI UX Pro Max skill (minimal Swiss style, tracking blue, Fira Sans) and adapted. See the screens in [docs/mockups/index.html](docs/mockups/index.html).

## Principles

1. The map is the product. Everything around it stays quiet.
2. A journey looks the same on the map and in the timeline: solid blue line for a trip, numbered dot for a stop, dashed grey line for no data.
3. Never show old data as live. Every position carries the time it was last updated.
4. The rider app is minimal: team name and code at the top, time on duty in the middle, one small button at the bottom.

## Colour

| Name | Hex | Use |
|---|---|---|
| Ink | `#14211B` | Text, stop markers |
| Muted | `#55635B` | Secondary text |
| Line | `#DCE3DE` | Borders |
| Surface | `#F3F6F4` | Page background |
| White | `#FFFFFF` | Panels |
| Duty green | `#0B7A43` | On duty, main buttons |
| Route blue | `#1D4ED8` | Journey path, selected rider |
| Signal amber | `#A34A00` | No signal, points waiting |
| Stop red | `#B42318` | End duty, remove |

Status always has a word and a shape as well as a colour.

## Type

Fira Sans for everything, weights 400, 500 and 700. Numbers use tabular figures so times and distances line up.

## Layout

- Corners: 6 px on controls, 10 px on panels. No decorative shadows.
- Touch targets: at least 48 px in the app, 8 px apart.
- Phone dashboard: map on top, journey below.
- Text contrast at least 4.5:1, visible keyboard focus, reduced motion respected.

## Words

Use the same word everywhere: Start duty, End duty, trip, stop, no data, no signal. Buttons say what happens.
