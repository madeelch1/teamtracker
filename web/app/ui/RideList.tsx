'use client'
import { clock, count, duration, hasRideList, kilometres, pauseWords } from '../../core/format.ts'
import { onlyRide, type Journey } from '../../core/journey.ts'
import { averageKmh, speedOf } from '../../core/speed.ts'

type Props = {
  journey: Journey; part: number | null; onPart: (index: number | null) => void
  /** The speeds are shown where they are known, which is only for the owner. */
  onReplay?: (index: number) => void
}

/** The day cut into rides. Choosing one shows only that ride on the map. */
export function RideList({ journey, part, onPart, onReplay }: Props) {
  const rides = journey.rides ?? []
  if (!hasRideList(journey)) return null
  const speeds = (i: number) => {
    const ride = onlyRide(journey, i)
    const speed = speedOf(ride)
    if (!onReplay) return null
    return (
      <div className="speeds">
        <span>{speed && <>Average <b>{Math.round(averageKmh(ride) ?? 0)}</b>{speed.fastest && <>, top <b>{Math.round(speed.fastest.kmh)}</b></>} <b>km/h</b></>}</span>
        <button type="button" aria-label={`Replay ride ${i + 1}`} onClick={() => onReplay(i)}>▶ Replay</button>
      </div>
    )
  }
  return (
    <div className="ridelist">
      <h3>{count(rides.length, 'ride')}
        {part !== null && <button type="button" className="all" onClick={() => onPart(null)}>{rides.length > 1 ? 'Show all rides' : 'Show the whole day'}</button>}
      </h3>
      <ol>
        {rides.map((r, i) => (
          <li key={r.start}>
            {i > 0 && <p className="pause">{pauseWords(journey, i)}, {clock(rides[i - 1].end)} to {clock(r.start)}</p>}
            <div className={i === part ? 'one on' : 'one'}>
              <button type="button" aria-pressed={i === part} onClick={() => onPart(i === part ? null : i)}>
                <b>Ride {i + 1}</b><b>{kilometres(r.distanceM)}</b>
                <small>{clock(r.start)} to {clock(r.end)}</small><small>{duration(r.end - r.start)}</small>
              </button>
              {speeds(i)}
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
