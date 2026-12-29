'use client'
import { clock } from '../../core/format.ts'
import type { Phone } from '../../core/signals.ts'
import { KINDS, svgOf, timesOf, wordsOf, type Kind } from './problems.ts'

export const Icon = ({ kind, size }: { kind: Kind; size: number }) => <i className="icon" dangerouslySetInnerHTML={{ __html: svgOf(kind, size) }} />

/** The battery, and an icon for each thing that went wrong with the phone that day. Choosing one lists the times and marks them on the map. */
export function PhoneHealth({ phone, open, onOpen }: { phone: Phone; open: Kind | null; onOpen: (kind: Kind | null) => void }) {
  const found = KINDS.filter(({ kind }) => phone[kind].length > 0)
  if (!phone.battery && !found.length) return null
  const shown = found.find(({ kind }) => kind === open)
  return (
    <div className="phone-health">
      <div className="icons">
        <p>{phone.battery && <span title={`At ${clock(phone.battery.at)}`}>Battery <b>{phone.battery.percent}%</b></span>}</p>
        {found.map(({ kind, name }) => (
          <button key={kind} type="button" title={name} aria-label={name} aria-pressed={kind === open} onClick={() => onOpen(kind === open ? null : kind)}><Icon kind={kind} size={20} /></button>
        ))}
      </div>
      {shown && <ul>{phone[shown.kind].map((p) => <li key={p.start}><span>{wordsOf(shown.kind, p)}</span><small>{timesOf(shown.kind, p)}</small></li>)}</ul>}
    </div>
  )
}
