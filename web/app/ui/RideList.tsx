'use client'
import { clock, duration, kilometres, stopWords } from '../../core/format.ts'
import { onlyRide, type Journey } from '../../core/journey.ts'
import { averageKmh, speedOf } from '../../core/speed.ts'

type Props = {
  journey: Journey; part: number | null; onPart: (index: number | null) => void
  /** Only for the owner, who also sees the speeds. */
  onReplay?: (index: number) => void
}

/** The day cut into rides at long stops. Choosing one shows only that ride on the map. */
export function RideList({ journey, part, onPart, onReplay }: Props) {
  const rides = journey.rides ?? []
  if (rides.length < 2) return null
  /** What the rider did before this ride, if it was one stop. */
  const pause = (i: number) => {
    const [from, to] = [rides[i - 1].end, rides[i].start]
    const stops = journey.segments.filter((s) => s.type !== 'trip' && s.start < to && s.end > from)
    return stops.length === 1 && stops[0].type === 'stop' ? stopWords(stops[0]) : `Stopped ${duration(to - from)}`
  }
  const speeds = (i: number) => {
    const ride = onlyRide(journey, i)
    const speed = speedOf(ride)
    if (!onReplay || !speed) return null
    return (
      <div className="speeds">
        <span>Average <b>{Math.round(averageKmh(ride) ?? 0)}</b>{speed.fastest && <>, top <b>{Math.round(speed.fastest.kmh)}</b></>} <b>km/h</b></span>
        <button type="button" aria-label={`Replay ride ${i + 1}`} onClick={() => onReplay(i)}>▶ Replay</button>
      </div>
    )
  }
  return (
    <div className="ridelist">
      <h3>{rides.length} rides
        {part !== null && <button type="button" className="all" onClick={() => onPart(null)}>Show all rides</button>}
      </h3>
      <ol>
        {rides.map((r, i) => (
          <li key={r.start}>
            {i > 0 && <p className="pause">{pause(i)}, {clock(rides[i - 1].end)} to {clock(r.start)}</p>}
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
