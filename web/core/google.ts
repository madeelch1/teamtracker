// Checks the signed token Google gives the browser after someone signs in.
import { createPublicKey, verify, type webcrypto } from 'node:crypto'

export type Person = { sub: string; email: string; name: string }
export type GoogleKey = webcrypto.JsonWebKey & { kid?: string }

const ISSUERS = ['https://accounts.google.com', 'accounts.google.com']
const decode = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'))

export function googleVerifier(clientId: string, keys: () => Promise<GoogleKey[]>, now: () => number) {
  return async (token: unknown): Promise<Person | null> => {
    if (!clientId || typeof token !== 'string') return null
    const [head, body, signature, extra] = token.split('.')
    if (!head || !body || !signature || extra !== undefined) return null
    try {
      const header = decode(head)
      if (header.alg !== 'RS256') return null
      const key = (await keys()).find((k) => k.kid === header.kid)
      if (!key) return null
      const signed = verify('sha256', Buffer.from(`${head}.${body}`), createPublicKey({ key, format: 'jwk' }), Buffer.from(signature, 'base64url'))
      if (!signed) return null
      const c = decode(body)
      const valid = ISSUERS.includes(c.iss) && c.aud === clientId && typeof c.exp === 'number' && c.exp * 1000 > now()
      if (!valid || c.email_verified !== true || typeof c.sub !== 'string' || typeof c.email !== 'string') return null
      return { sub: c.sub, email: c.email, name: typeof c.name === 'string' ? c.name : c.email.split('@')[0] }
    } catch (error) {
      if (error instanceof TypeError && error.message.includes('fetch')) throw error // Google could not be reached
      return null
    }
  }
}

/** Google's public keys, kept for an hour. */
export function googleKeys(): () => Promise<GoogleKey[]> {
  let cached: { until: number; keys: GoogleKey[] } | null = null
  return async () => {
    if (!cached || cached.until < Date.now()) {
      const res = await fetch('https://www.googleapis.com/oauth2/v3/certs')
      if (!res.ok) throw new Error(`Google keys: ${res.status}`)
      cached = { until: Date.now() + 3_600_000, keys: (await res.json()).keys }
    }
    return cached.keys
  }
}
