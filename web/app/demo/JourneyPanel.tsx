import { clock, duration, kilometres, miles, statusNote } from '../../core/format.ts'
import { timeline, type Entry } from '../../core/timeline.ts'
import { StatusTag } from '../StatusTag.tsx'
import type { Day, Rider } from './types.ts'

const WORDS = { start: 'Start duty', end: 'End duty', latest: 'Latest update' }

function Row({ entry }: { entry: Entry }) {
  if (!('segment' in entry))
    return <li className={entry.kind}><time>{clock(entry.at)}</time><b>{WORDS[entry.kind]}</b></li>
  const { type, start, end, distanceM, stopNumber } = entry.segment
  const long = duration(end - start)
  if (type === 'stop')
    return <li className="stop"><time>{clock(start)}</time><b>Stop {stopNumber}</b><span>{long}</span><em>Until {clock(end)}</em></li>
  return <li className={type}><time /><em>{type === 'trip' ? kilometres(distanceM) : 'No data'}</em><span>{long}</span></li>
}

type Props = {
  rider: Rider; day: Day | null; date: string; maxDate: string; now: number; onDate: (date: string) => void
}

export function JourneyPanel({ rider, day, date, maxDate, now, onDate }: Props) {
  const stops = day?.journey.segments.filter((s) => s.type === 'stop').length ?? 0
  return (
    <section className="journey" aria-label={`${rider.name}'s day`}>
      <div className="heading"><h2>{rider.name}</h2><StatusTag status={rider.status} /></div>
      <p className="note">{now ? statusNote(rider, now) : ''}</p>
      <label className="date">Day
        <input type="date" value={date} max={maxDate} onChange={(e) => e.target.value && onDate(e.target.value)} />
      </label>
      {!day && <p className="note">Loading the day…</p>}
      {day && day.shifts.length === 0 && <p className="empty">{rider.name} was not on duty on this day. Pick another day.</p>}
      {day && day.shifts.length > 0 && (
        <>
          <p className="total"><strong>{kilometres(day.journey.distanceM)}</strong> {miles(day.journey.distanceM)}, estimated</p>
          <dl className="totals">
            <div><dt>On duty</dt><dd>{duration(day.dutyMs)}</dd></div>
            <div><dt>Riding</dt><dd>{duration(day.journey.tripMs)}</dd></div>
            <div><dt>{stops === 1 ? '1 stop' : `${stops} stops`}</dt><dd>{duration(day.journey.stopMs)}</dd></div>
          </dl>
          <ol className="timeline">
            {timeline(day.shifts, day.journey.segments).map((e) => <Row key={`${e.kind}${e.at}`} entry={e} />)}
          </ol>
          <p className="note">Times are in your time zone.</p>
        </>
      )}
    </section>
  )
}
