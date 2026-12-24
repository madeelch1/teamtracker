// Reads what a phone sends. From app 1.2.2 it is packed with gzip, which saves mobile data.
import { gunzipSync } from 'node:zlib'

const MAX_BYTES = 5_000_000

/** Null when it cannot be read. Looks at the first bytes, because a server in between may have unpacked it already. */
export function readBody(bytes: Uint8Array): unknown {
  try {
    const packed = bytes[0] === 0x1f && bytes[1] === 0x8b
    return JSON.parse(Buffer.from(packed ? gunzipSync(bytes, { maxOutputLength: MAX_BYTES }) : bytes).toString('utf8'))
  } catch {
    return null
  }
}
