// Draws logo A as image files for the app and the website. Run: node mobile/scripts/make-icons.mjs
// The same shapes are in web/app/ui/Logo.tsx and docs/brand/logo.svg.
import { deflateSync, crc32 } from 'node:zlib'
import { writeFileSync } from 'node:fs'

const GREEN = [11, 122, 67], WHITE = [255, 255, 255], LIVE = [110, 240, 174]
const clamp = (v) => Math.min(1, Math.max(0, v))
const dot = (x, y, r) => (px, py) => Math.hypot(px - x, py - y) - r
const line = (ax, ay, bx, by, w) => (px, py) => {
  const t = clamp(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))
  return Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay)) - w / 2
}
/** Drawn in order on a 64 by 64 grid. A null colour cuts a hole. */
const mark = (hole, live) => [
  [line(17, 22, 47, 22, 6), WHITE], [line(32, 22, 32, 46, 6), WHITE],
  [dot(17, 22, 7.8), WHITE], [dot(17, 22, 3.4), hole], [dot(32, 47, 6.6), WHITE],
  [dot(47, 22, 9.5), hole], [dot(47, 22, 6.9), live],
]
function png(path, size, scale, background, layers) {
  const rows = Buffer.alloc((size * 4 + 1) * size)
  const perUnit = (size / 64) * scale
  for (let py = 0; py < size; py++)
    for (let px = 0; px < size; px++) {
      const x = ((px + 0.5) / size - 0.5) * 64 / scale + 32
      const y = ((py + 0.5) / size - 0.5) * 64 / scale + 32.5
      let [r, g, b, a] = background ? [...background, 1] : [255, 255, 255, 0]
      for (const [shape, colour] of layers) {
        const cover = clamp(0.5 - shape(x, y) * perUnit)
        if (!colour) { a *= 1 - cover; continue }
        const sum = cover + a * (1 - cover)
        if (sum > 0) [r, g, b] = [r, g, b].map((c, i) => (colour[i] * cover + c * a * (1 - cover)) / sum)
        a = sum
      }
      rows.set([r, g, b, a * 255].map(Math.round), py * (size * 4 + 1) + 1 + px * 4)
    }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const out = Buffer.alloc(body.length + 8)
    out.writeUInt32BE(data.length, 0)
    body.copy(out, 4)
    out.writeUInt32BE(crc32(body), body.length + 4)
    return out
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(size, 0)
  head.writeUInt32BE(size, 4)
  head.set([8, 6, 0, 0, 0], 8)
  writeFileSync(new URL(`../../${path}`, import.meta.url), Buffer.concat([
    Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0)),
  ]))
}
png('mobile/assets/icon.png', 1024, 1, GREEN, mark(GREEN, LIVE))
png('mobile/assets/icon-foreground.png', 1024, 0.72, null, mark(GREEN, LIVE))
png('mobile/assets/icon-notice.png', 96, 1.35, null, mark(null, WHITE))
png('web/app/apple-icon.png', 180, 1, GREEN, mark(GREEN, LIVE))
