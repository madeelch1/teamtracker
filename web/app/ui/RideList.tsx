'use client'
import { clock, duration, kilometres } from '../../core/format.ts'
import type { Ride } from '../../core/journey.ts'

type Props = { rides: Ride[]; part: number | null; onPart: (index: number | null) => void }

/** The day cut into rides at long stops. Choosing one shows only that ride on the map. */
export function RideList({ rides, part, onPart }: Props) {
  if (rides.length < 2) return null
  return (
    <div className="ridelist">
      <h3>{rides.length} rides
        {part !== null && <button type="button" className="all" onClick={() => onPart(null)}>Show all rides</button>}
      </h3>
      <ol>
        {rides.map((r, i) => (
          <li key={r.start}>
            {i > 0 && <p className="pause">Stopped {duration(r.start - rides[i - 1].end)}, {clock(rides[i - 1].end)} to {clock(r.start)}</p>}
            <button type="button" aria-pressed={i === part} onClick={() => onPart(i === part ? null : i)}>
              <b>Ride {i + 1}</b><b>{kilometres(r.distanceM)}</b>
              <small>{clock(r.start)} to {clock(r.end)}</small><small>{duration(r.end - r.start)}</small>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}
