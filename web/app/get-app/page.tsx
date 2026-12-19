import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Install Team Tracker' }
const APK = 'https://github.com/madeelch1/teamtracker/releases/latest/download/teamtracker.apk'

export default function Page() {
  return (
    <main className="page">
      <h1>Install Team Tracker</h1>
      <a className="primary download" href={APK}>Download for Android</a>
      <p className="note">Android 7 or newer. Not available for iPhone.</p>
      <ol className="steps">
        <li>Open the downloaded file. If Android asks, allow installs from this source.</li>
        <li>Open the app and enter your team code and rider code.</li>
        <li>Allow location when asked.</li>
        <li>Tap <b>Start duty</b> when you begin work and <b>End duty</b> when you finish.</li>
      </ol>
      <p className="note">Your location is recorded only while you are on duty. For this hackathon the map is public and shows your code name.</p>
    </main>
  )
}
