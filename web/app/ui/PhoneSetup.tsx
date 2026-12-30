import { setupWords, statusNote, warningWords } from '../../core/format.ts'
import type { Item, Warning } from '../../core/warnings.ts'
import { PHONE, svg } from './problems.ts'
import type { Rider } from './types.ts'

const lines = (kind: 'off' | 'offline') => PHONE.find((p) => p.kind === kind)!.icon
const ALERT = '<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>'
const WARNING: Record<Warning['kind'], string> = {
  off: lines('off'), offline: lines('offline'),
  late: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>',
  setup: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M12 7v6M12 17h.01"/>',
}
const STATE: Record<Item['state'], string> = {
  ok: '<path d="M4 13l5 5L20 7"/>', missing: ALERT, no: '<path d="M6 12h12"/>',
  said: '<path d="M9 9a3 3 0 1 1 4 2.8c-1 .5-1 1.2-1 2.2M12 18h.01"/>',
}
const Lines = ({ of, size }: { of: string; size: number }) => <i className="icon" dangerouslySetInnerHTML={{ __html: svg(of, size) }} />

/** A lost connection does not end the duty. The line below the name says what is wrong. */
export const tagOf = (r: Rider) => (r.warning?.kind === 'offline' ? 'on_duty' : r.status)
export const noteOf = (r: Rider, now: number) => (r.warning?.kind === 'off' ? 'Hours count, no route' : statusNote(r, now))

export const RiderWarning = ({ warning, now }: { warning: Warning; now: number }) => <em><Lines of={WARNING[warning.kind]} size={16} /> {warningWords(warning, now)}</em>

/** Which settings of the rider's phone are right. Open when one is missing. */
export function PhoneSetup({ name, items }: { name: string; items: Item[] }) {
  const missing = items.some((i) => i.state === 'missing')
  return (
    <details className="phone-setup" open={missing}>
      <summary>{name}&apos;s phone{missing ? '' : ' is ready'}</summary>
      <ul>
        {items.map((item) => {
          const [words, meaning] = setupWords(item)
          return <li key={item.key} className={item.state}><Lines of={STATE[item.state]} size={18} /><span>{words}{meaning && <small>{meaning}</small>}</span></li>
        })}
      </ul>
      {missing && <p className="note">Ask the rider to open the app and tap <b>Fix it now</b>.</p>}
    </details>
  )
}
