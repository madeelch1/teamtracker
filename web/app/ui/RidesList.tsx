import { clock, hours, kilometres, shortDate, today } from '../../core/format.ts'
import type { Ride } from './types.ts'

type Props = { rides: Ride[] | null; selectedId: string | null; onSelect: (id: string) => void }

export function RidesList({ rides, selectedId, onSelect }: Props) {
  if (!rides) return <p className="note">Loading the rides…</p>
  if (!rides.length) return <p className="note">No rides yet.</p>
  return (
    <ul>
      {rides.map((r) => (
        <li key={r.id}>
          <button type="button" aria-pressed={r.id === selectedId} onClick={() => onSelect(r.id)}>
            <b>{r.name}</b><b>{kilometres(r.distanceM)}</b>
            <small>{shortDate(today(r.startedAt))}, {clock(r.startedAt)} to {r.endedAt === null ? 'now' : clock(r.endedAt)}</small>
            <small>{hours(r.workedMs)}</small>
            <small className="full">{r.teamName}</small>
          </button>
        </li>
      ))}
    </ul>
  )
}
