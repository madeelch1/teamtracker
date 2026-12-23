// Fails when a file in git holds an email address outside the team's own, or something that looks like a key.
// The team's addresses are public in README.md at Adeel's request. Run: node scripts/check-private.mjs
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/gi
const KEYS = [
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['a GitHub token', /\bgh[pousr]_[A-Za-z0-9]{30,}/],
  ['a Google API key', /\bAIza[\w-]{35}/],
  ['a database address with a password', /\bmysql:\/\/[^\s:@/'"`]+:(?![<$]|[A-Z_]+@)[^\s@'"`]{6,}@(?!127\.0\.0\.1|localhost)/],
]
const isExample = (email) => /@(?:[\w-]+\.)*example\.(?:com|org)$/.test(email)

/** Returns what is wrong with a text, without repeating the private part. */
export function problems(text, allowed) {
  const found = KEYS.filter(([, pattern]) => pattern.test(text)).map(([name]) => name)
  const strangers = new Set((text.match(EMAIL) ?? []).map((e) => e.toLowerCase()).filter((e) => !isExample(e) && !allowed.has(e)))
  if (strangers.size) found.push(`${strangers.size} email address${strangers.size === 1 ? '' : 'es'} outside the team`)
  return found
}

function main() {
  const team = new Set((readFileSync('README.md', 'utf8').match(EMAIL) ?? []).map((e) => e.toLowerCase()))
  team.add('noreply@anthropic.com') // in commit messages
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean)
  let bad = 0
  for (const file of files) {
    // Bundled libraries name their authors.
    if (/^docs\/schemaspy\/bower\/|package-lock\.json$|\.(png|webp|jpg|ico|pdf|mp4|woff2?)$/i.test(file)) continue
    for (const p of problems(readFileSync(file, 'utf8'), team)) { console.error(`${file}: ${p}`); bad++ }
  }
  console.log(bad ? `${bad} to remove before pushing` : `${files.length} files checked, nothing private found`)
  process.exitCode = bad ? 1 : 0
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()
