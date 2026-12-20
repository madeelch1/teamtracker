// Codes, tokens and sign-in sessions.
import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'

const TEAM_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no I, O, 0 or 1

export const newRiderCode = () => String(randomInt(1_000_000)).padStart(6, '0')
export const newTeamCode = () => Array.from({ length: 6 }, () => TEAM_LETTERS[randomInt(TEAM_LETTERS.length)]).join('')
export const newToken = () => randomBytes(32).toString('base64url')
export const cleanCode = (typed: string) => typed.replace(/[\s-]/g, '').toUpperCase()

/** Keyed, so a leaked database does not reveal 6-digit codes. */
export const hashSecret = (value: string, key: string) => createHmac('sha256', key).update(value).digest('hex')

export function safeEqual(a: string, b: string): boolean {
  const digest = (v: string) => createHmac('sha256', 'compare').update(v).digest()
  return timingSafeEqual(digest(a), digest(b))
}

export const signSession = (ownerId: string, expiresAt: number, key: string) =>
  `${ownerId}.${expiresAt}.${hashSecret(`session:${ownerId}.${expiresAt}`, key)}`

/** The owner's ID, or null when the session is not valid. */
export function readSession(session: string | undefined, key: string, now: number): string | null {
  const [ownerId, expires, signature] = (session ?? '').split('.')
  if (!ownerId || !expires || !signature) return null
  const valid = safeEqual(signature, hashSecret(`session:${ownerId}.${expires}`, key)) && Number(expires) > now
  return valid ? ownerId : null
}

// Rider codes are also kept encrypted, so the owner can look them up again.
const sealKey = (key: string) => createHmac('sha256', key).update('seal').digest()

export function seal(value: string, key: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', sealKey(key), iv)
  const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url')
}

export function unseal(sealed: string, key: string): string | null {
  try {
    const raw = Buffer.from(sealed, 'base64url')
    const decipher = createDecipheriv('aes-256-gcm', sealKey(key), raw.subarray(0, 12), { authTagLength: 16 })
    decipher.setAuthTag(raw.subarray(12, 28))
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8')
  } catch {
    return null
  }
}
