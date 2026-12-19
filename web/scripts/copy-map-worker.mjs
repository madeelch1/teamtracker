// The map draws in a background worker, which must be served as its own file.
import { copyFileSync } from 'node:fs'
copyFileSync('node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs', 'public/maplibre-gl-worker.mjs')
