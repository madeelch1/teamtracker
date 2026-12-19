// Codes, tokens and the admin session.
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'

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

export const signSession = (expiresAt: number, key: string) => `${expiresAt}.${hashSecret(`session:${expiresAt}`, key)}`

export function verifySession(session: string | undefined, key: string, now: number): boolean {
  const [expires, signature] = (session ?? '').split('.')
  if (!expires || !signature) return false
  return safeEqual(signature, hashSecret(`session:${expires}`, key)) && Number(expires) > now
}
