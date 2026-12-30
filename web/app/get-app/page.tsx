import type { Metadata } from 'next'
import Link from 'next/link'
import { Footer } from '../ui/Footer.tsx'
import { Brand } from '../ui/Logo.tsx'

export const metadata: Metadata = { title: 'Install Team Tracker' }
export const revalidate = 300
const REPO = 'madeelch1/teamtracker'

/** The newest app, with its version in the file name. */
async function newest() {
  try {
    const release = await (await fetch(`https://api.github.com/repos/${REPO}/releases/latest`)).json()
    const apk = release.assets.find((a: { name: string }) => /^teamtracker-[\d.]+\.apk$/.test(a.name)) ?? release.assets[0]
    return { url: String(apk.browser_download_url), version: String(release.tag_name).replace(/^v/, '') }
  } catch {
    return { url: `https://github.com/${REPO}/releases/latest`, version: null }
  }
}

export default async function Page() {
  const { url, version } = await newest()
  return (
    <main className="page">
      <Link href="/"><Brand size={36} /></Link>
      <h1>Install the rider app</h1>
      <a className="main" href={url}>Download for Android</a>
      <p className="note">{version && `Version ${version}. `}Android 7 or newer. Not available for iPhone.</p>
      <ol className="steps">
        <li>Open the downloaded file. If Android asks, allow installs from this source.</li>
        <li>Open the app and enter your team code and rider code.</li>
        <li>Allow location when asked.</li>
        <li>Tap <b>Start duty</b> when you begin work, <b>Break</b> when you rest, and <b>End duty</b> when you finish.</li>
      </ol>
      <p className="note">Already have the app? Install the new version over it. You stay joined and keep your journeys.</p>
      <p className="note">Your location is recorded only while you are on duty, never during a break.</p>
      <Footer />
    </main>
  )
}
