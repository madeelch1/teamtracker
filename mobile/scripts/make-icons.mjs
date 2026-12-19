// Draws the app icons: a route from a start ring to a stop dot. Run: node scripts/make-icons.mjs
import { deflateSync, crc32 } from 'node:zlib'
import { writeFileSync } from 'node:fs'

const clamp = (v) => Math.min(1, Math.max(0, v))
const line = (x, y, [ax, ay], [bx, by]) => {
  const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))
  return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay))
}
const route = [[0.3, 0.7], [0.3, 0.5], [0.7, 0.5], [0.7, 0.3]]
/** Distance from the drawing's edge, in icon widths. Negative is inside. */
function shape(x, y) {
  const path = Math.min(...route.slice(1).map((p, i) => line(x, y, route[i], p))) - 0.035
  const start = Math.hypot(x - 0.3, y - 0.7)
  if (start < 0.05) return 0.05 - start
  return Math.min(path, start - 0.1, Math.hypot(x - 0.7, y - 0.3) - 0.1)
}
function png(file, size, scale, background) {
  const rows = Buffer.alloc((size * 4 + 1) * size)
  for (let py = 0; py < size; py++)
    for (let px = 0; px < size; px++) {
      const x = ((px + 0.5) / size - 0.5) / scale + 0.5
      const y = ((py + 0.5) / size - 0.5) / scale + 0.5
      const a = clamp(0.5 - shape(x, y) * size * scale)
      const pixel = background ? background.map((c) => Math.round(c + (255 - c) * a)).concat(255) : [255, 255, 255, Math.round(a * 255)]
      rows.set(pixel, py * (size * 4 + 1) + 1 + px * 4)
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
  writeFileSync(new URL(`../assets/${file}`, import.meta.url), Buffer.concat([
    Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0)),
  ]))
}
png('icon.png', 1024, 1, [11, 122, 67])
png('icon-foreground.png', 1024, 0.7)
png('icon-notice.png', 96, 1.3)
