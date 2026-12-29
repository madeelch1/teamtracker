'use client'
import { clock } from '../../core/format.ts'
import { DRIVING, PHONE, eventsOf, svgOf, timesOf, wordsOf, type Kind, type Noticed } from './problems.ts'

export const Icon = ({ kind, size }: { kind: Kind; size: number }) => <i className="icon" dangerouslySetInnerHTML={{ __html: svgOf(kind, size) }} />

/** The battery, and an icon for each thing that went wrong with the phone or in the driving that day. Choosing one lists the times and marks them on the map. */
export function PhoneHealth({ day, open, onOpen }: { day: Noticed; open: Kind | null; onOpen: (kind: Kind | null) => void }) {
  const battery = day.phone?.battery
  const [phone, driving] = [PHONE, DRIVING].map((kinds) => kinds.filter(({ kind }) => eventsOf(day, kind).length > 0))
  if (!battery && !phone.length && !driving.length) return null
  const icons = (kinds: typeof phone) => kinds.map(({ kind, name }) => (
    <button key={kind} type="button" title={name} aria-label={name} aria-pressed={kind === open} onClick={() => onOpen(kind === open ? null : kind)}><Icon kind={kind} size={20} /></button>
  ))
  const shown = open && eventsOf(day, open)
  return (
    <div className="phone-health">
      {(battery || phone.length > 0) && <div className="icons"><p>{battery && <span title={`At ${clock(battery.at)}`}>Battery <b>{battery.percent}%</b></span>}</p>{icons(phone)}</div>}
      {driving.length > 0 && <div className="icons"><p>Driving</p>{icons(driving)}</div>}
      {open && shown && shown.length > 0 && <ul>{shown.map((p) => <li key={p.start}><span>{wordsOf(open, p)}</span><small>{timesOf(open, p)}</small></li>)}</ul>}
    </div>
  )
}
