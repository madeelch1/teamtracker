import type { Metadata } from 'next'
import Link from 'next/link'
import { Footer } from '../ui/Footer.tsx'
import { Brand } from '../ui/Logo.tsx'

export const metadata: Metadata = { title: 'About us, Team Tracker', description: 'Why Team Tracker was made, and who made it.' }

const TEAM = [
  ['Muhammad Adeel Chaudhry', 'Team lead', 'https://linkedin.com/in/muhammadadeelchaudhry'],
  ['Daniyal Hassan', 'Team member', 'https://www.linkedin.com/in/syed-daniyal-hassan/'],
  ['Taiwo Sesede Zannu', 'Team member', 'https://www.linkedin.com/in/sejoro-mauton-zannu-047181203/'],
  ['Mohammad Ali', 'Team member', 'https://www.linkedin.com/in/mohammedali-dev'],
]

export default function Page() {
  return (
    <main className="page text">
      <Link href="/"><Brand size={36} /></Link>
      <h1>About Team Tracker</h1>
      <p><b>Know where your team is, without calling.</b></p>

      <h2>Why we built it</h2>
      <p>In Pakistan and many other countries, shops, families and companies depend on riders and drivers. Once they leave, the owner can&apos;t see where they are. Vehicle trackers are not common, so the only option is to keep calling.</p>
      <p>The calls interrupt the work, and nobody can check the answers. Time is lost on stops nobody can explain, and fuel is spent on routes nobody can confirm.</p>
      <p>Team Tracker solves this with something every rider already has: a phone. There is no device to buy or fit.</p>

      <h2>What it does</h2>
      <ul className="points">
        <li><b>For owners:</b> live locations, routes, stops, hours and distance on one map, with a replay of every ride.</li>
        <li><b>For riders:</b> one button to start duty and one to end it, breaks, and a history of their own days.</li>
      </ul>

      <h2>For your fleet</h2>
      <p>Fleet management means knowing where your vehicles and drivers are, how they are used and what they cost. It often needs a tracking device in every vehicle. Team Tracker gives a small fleet of bikes, cars or vans the main parts of it with phones only:</p>
      <ul className="points">
        <li><b>Where everyone is:</b> the whole team on one live map.</li>
        <li><b>What was driven:</b> every route with its distance, stops, average and top speed.</li>
        <li><b>Hours:</b> time on duty, riding, stopped and on breaks, for each rider.</li>
        <li><b>Fuel:</b> an estimate of the cost from the distance, to compare with claims.</li>
        <li><b>Reports:</b> a summary for the day, week or month, as a file for Excel.</li>
        <li><b>Several branches:</b> a separate team for each, under one sign-in.</li>
      </ul>
      <p>It follows the phone, not the vehicle. It does not read the fuel tank, the engine or the mileage.</p>

      <h2>Fair to riders</h2>
      <p>Location is recorded only on duty. It stops on a break and when duty ends. Only the team&apos;s owner sees the rides. The owner can share a rider&apos;s live location by a link, which ends after 4 hours.</p>

      <h2>Who made it</h2>
      <p>Team Tracker was created in the hackathon of <b>Pak Angels, Cohort 12</b>, by:</p>
      <ul className="people">
        {TEAM.map(([name, role, profile]) => (
          <li key={name}><b>{name}</b><span className="note">{role}</span><a href={profile} target="_blank" rel="noreferrer" aria-label={`${name} on LinkedIn`}>LinkedIn</a></li>
        ))}
      </ul>
      <p>Team Tracker is in beta. <Link href="/demo">See the demo</Link></p>
      <Footer />
    </main>
  )
}
