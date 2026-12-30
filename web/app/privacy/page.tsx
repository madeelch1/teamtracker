import type { Metadata } from 'next'
import Link from 'next/link'
import { Footer } from '../ui/Footer.tsx'
import { Brand } from '../ui/Logo.tsx'

export const metadata: Metadata = { title: 'Privacy, Team Tracker' }

export default function Page() {
  return (
    <main className="page text">
      <Link href="/"><Brand size={36} /></Link>
      <h1>Privacy</h1>
      <p>Team Tracker is a hackathon project. It shows a team owner where their riders are while they are on duty.</p>
      <p><b>Team Tracker is in its beta phase.</b> It is still being tested, so things can change or go wrong. When we change what is kept or who sees it, we update this page.</p>

      <h2>Team owners</h2>
      <p>When you sign in with Google, we keep your Google account number and email address, to recognise you and show you which account is signed in. We use your first name once, to name your new team. We ask Google for nothing else, and never see your password.</p>

      <h2>Riders</h2>
      <p>The app records location, its accuracy, speed and time, only between Start duty and End duty, and never during a break. From version 1.2.1 it also notes, with each position, whether the phone feels steps and how strongly it moves, whether it is charging, how many satellites it sees, and whether its clock is right. We use this to learn to tell walking from driving, and to correct the times of a phone whose clock is wrong. Riders use a code name. We also keep when duty and breaks start and end.</p>
      <p>From version 1.2.2, duty can also start by itself when the phone notices that the rider drives. This happens only if the owner turns it on and the rider agrees in the app, only within the rider&apos;s duty hours, and not again in the same duty hours after the rider ends duty. The phone then shows a notice with an End duty button. For this, Android asks the rider to allow location all the time, but nothing is recorded off duty.</p>
      <p>This version also sends short logs that help us find faults: how long the app took to start, the battery level, why Android stopped the app, and on duty when the phone noticed driving, walking or standing. From version 1.2.4 the logs also note, on duty, a low battery, when there was no internet or location was switched off, weak GPS, the air pressure, and how the phone moved during what may have been hard braking. The rider&apos;s team owner sees the battery level, and when there was a low battery, no internet, location switched off or weak GPS, with the place on the route where it began. Nobody sees the air pressure and the movements on the website. We keep them to learn whether they can tell the floor of a building and hard braking. From version 1.3.0 the app no longer uses the phone&apos;s movements to notice hard braking. It uses the speed and direction from the GPS, which it checks up to once a second, and logs hard braking, sharp turns and sudden speed-ups. While we test this, only a few owners see it, for their own riders. The logs themselves never hold a place. Logs older than 30 days are deleted when newer ones arrive.</p>
      <p>We also keep when the phone last reached our server and whether location was on. From version 1.4.0 the app tells which settings the phone has: location, notifications, battery limit, automatic start and Autostart. The rider&apos;s team owner sees these, so they can help when a phone does not record.</p>

      <h2>Who can see it</h2>
      <ul className="bullets">
        <li>The rider, from version 1.3.0: their own hours, distance, average and top speed, in the app.</li>
        <li>The owner of the rider&apos;s team. Apart from the rider, only the owner sees how fast they went. Only the owner can replay a ride, and sees the battery and problems of the phone.</li>
        <li>Anyone with a link the owner shares. It shows one rider&apos;s live location, and ends after 4 hours or when the owner stops it.</li>
        <li>Nobody else. The <Link href="/demo">demo</Link> shows made-up rides only, and nothing of a real team.</li>
      </ul>
      <p>We do not sell this data, show adverts or use it for anything else.</p>

      <h2>Visits to this website</h2>
      <p>Vercel Web Analytics counts which pages are visited, from which country and on which kind of device. It uses no cookies and does not record who you are. The address of a shared link is counted without its secret part.</p>

      <h2>Where it is kept</h2>
      <p>In a TiDB Cloud database in Singapore, behind our website on Vercel. Until it is sent, a journey is kept on the rider&apos;s phone. Maps come from OpenFreeMap, which sees which area a viewer looks at, but not the riders.</p>

      <h2>Deleting it</h2>
      <p>An owner can remove a rider. The rider&apos;s phone then stops sending, and their journeys are no longer shown, but they stay in our database. To have a rider&apos;s data or an owner account deleted, write to the support address shown when you sign in with Google, or open an issue on the <a href="https://github.com/madeelch1/teamtracker/issues">project page</a>.</p>
      <Footer />
    </main>
  )
}
