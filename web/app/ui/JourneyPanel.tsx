'use client'
import { useState } from 'react'
import { clock, count, duration, hours, kilometres, miles } from '../../core/format.ts'
import type { Journey } from '../../core/journey.ts'
import { averageKmh, type Speed } from '../../core/speed.ts'
import { timeline, type Entry } from '../../core/timeline.ts'
import { Base } from './Base.tsx'
import { call, copy } from './client.ts'
import { PhoneHealth } from './PhoneHealth.tsx'
import { noteOf, PhoneSetup, RiderWarning, tagOf } from './PhoneSetup.tsx'
import type { Kind } from './problems.ts'
import { RideList } from './RideList.tsx'
import { SpeedView } from './SpeedView.tsx'
import { StatusTag } from './StatusTag.tsx'
import type { Day, Rider } from './types.ts'

const WORDS = { start: 'Start duty', resume: 'Resumed', end: 'End duty', latest: 'Latest update' }

function Row({ entry, journey }: { entry: Entry; journey: Journey }) {
  if (!('segment' in entry))
    return <li className={entry.kind}><time>{clock(entry.at)}</time><b>{WORDS[entry.kind]}</b></li>
  const { type, start, end, distanceM, stopNumber, atBase, onFoot } = entry.segment
  const long = duration(end - start)
  if (type === 'stop')
    return <li className="stop"><time>{clock(start)}</time><b>Stop {stopNumber}</b><span>{long}</span><em>{atBase ? 'At the base, until' : onFoot ? 'On foot (possible), until' : 'Until'} {clock(end)}</em></li>
  if (type === 'break') return <li className="break"><time>{clock(start)}</time><b>Break</b><span>{long}</span></li>
  const inside = (s: { start: number; end: number }) => s.start >= start && s.end <= end
  const crawl = journey.slow.filter(inside).reduce((ms, s) => ms + s.end - s.start, 0)
  return (
    <li className={type}>
      <time /><em>{type === 'trip' ? kilometres(distanceM) : 'No data'}</em><span>{long}</span>
      {crawl > 0 && <small>Slow for {duration(crawl)} (possible traffic)</small>}
      {type === 'trip' && journey.shortStops.filter(inside).map((s) => <small key={s.start} className="short">Short stop at {clock(s.start)}, {duration(s.end - s.start)}</small>)}
    </li>
  )
}

/** A link anyone can open for 4 hours, without signing in. */
function Share({ rider, teamId, onChange }: { rider: Rider; teamId: number; onChange: () => void }) {
  const [link, setLink] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function share() {
    setBusy(true)
    const r = await call('POST', `riders/${rider.id}/share?team=${teamId}`)
    if (r.status === 200) {
      const url = `${location.origin}/share/${r.body.token}`
      setLink(url)
      setMessage((await copy(url)) ? 'Link copied.' : 'Copy the link below.')
      onChange()
    } else setMessage(r.body.error)
    setBusy(false)
  }
  async function stop() {
    setBusy(true)
    const r = await call('DELETE', `riders/${rider.id}/share?team=${teamId}`)
    setLink('')
    setMessage(r.status === 200 ? 'Sharing stopped. The links no longer work.' : r.body.error)
    onChange()
    setBusy(false)
  }

  return (
    <div className="share">
      <div className="buttons">
        <button type="button" disabled={busy} onClick={share}>{rider.sharedUntil ? 'New link' : 'Share live location'}</button>
        {rider.sharedUntil && <button type="button" className="danger" disabled={busy} onClick={stop}>Stop sharing</button>}
      </div>
      <p className="note" role="status">
        {message} {rider.sharedUntil ? `Shared until ${clock(rider.sharedUntil)}.` : !message && 'Anyone with the link can see it for 4 hours.'}
      </p>
      {link && rider.sharedUntil && <input readOnly value={link} aria-label="Shared link" onFocus={(e) => e.target.select()} />}
    </div>
  )
}

type Props = {
  rider: Rider; day: Day | null; date: string; maxDate: string; now: number
  onDate: (date: string) => void
  /** Of the whole day. Null when no speed is known. */
  speed: Speed | null
  /** Set while the map shows speeds: those of what it shows. */
  chart: Speed | null
  part: number | null
  onPart: (index: number | null) => void
  teamId: number
  onShared: () => void
  onBase: () => void
  /** Plays one ride, or the whole day with null. Not set when there is nothing to play. */
  onReplay?: (index: number | null) => void
  /** Which problem of the phone the map shows. */
  problem: Kind | null
  onProblem: (kind: Kind | null) => void
}

export function JourneyPanel({ rider, day, date, maxDate, now, onDate, speed, chart, part, onPart, teamId, onShared, onBase, onReplay, problem, onProblem }: Props) {
  const stops = day?.journey.segments.filter((s) => s.type === 'stop').length ?? 0
  const average = day && averageKmh(day.journey)
  return (
    <section className="float journey" aria-label={`${rider.name}'s day`}>
      <div className="heading"><h2>{rider.name}</h2><StatusTag status={tagOf(rider)} /></div>
      <p className="note">{now ? noteOf(rider, now) : ''}</p>
      {now > 0 && rider.warning && <p className="warned"><RiderWarning warning={rider.warning} now={now} /></p>}
      <Share rider={rider} teamId={teamId} onChange={onShared} />
      {rider.setup && <PhoneSetup key={String(rider.setup.some((i) => i.state === 'missing'))} name={rider.name} items={rider.setup} />}
      <label className="date">Day
        <input type="date" value={date} max={maxDate} onChange={(e) => e.target.value && onDate(e.target.value)} />
      </label>
      {!day && <p className="note">Loading the day…</p>}
      {day && day.shifts.length === 0 && <p className="note">{rider.name} was not on duty on this day. Pick another day.</p>}
      {day && day.shifts.length > 0 && (
        <>
          <div className="big">
            <p><strong>{hours(day.workedMs)}</strong>Worked</p>
            <p><strong>{kilometres(day.journey.distanceM)}</strong>{miles(day.journey.distanceM)}, estimated</p>
          </div>
          {speed && (
            <dl className="totals first">
              <div><dt>Average speed</dt><dd>{average ? `${Math.round(average)} km/h` : '–'}</dd></div>
              <div><dt>Top speed</dt><dd>{speed.fastest ? `${Math.round(speed.fastest.kmh)} km/h, ${clock(speed.fastest.at)}` : '–'}</dd></div>
            </dl>
          )}
          <dl className="totals">
            <div><dt>Riding</dt><dd>{hours(day.journey.tripMs)}</dd></div>
            <div><dt>{count(stops, 'stop')}</dt><dd>{hours(day.journey.stopMs)}</dd></div>
            <div><dt>Breaks</dt><dd>{hours(day.breakMs)}</dd></div>
          </dl>
          {onReplay && <button type="button" className="main" onClick={() => onReplay(null)}>▶ {day.journey.rides.length > 1 ? 'Replay the whole day' : 'Replay the ride'}</button>}
          <PhoneHealth day={day} open={problem} onOpen={onProblem} />
          {chart && <SpeedView speed={chart} />}
          <Base day={day} teamId={teamId} onChange={onBase} />
          <RideList journey={day.journey} part={part} onPart={onPart} onReplay={onReplay} />
          <ol className="timeline">
            {timeline(day.shifts, day.journey.segments).map((e, i) => <Row key={i} entry={e} journey={day.journey} />)}
          </ol>
          <p className="note">Times are in your time zone.</p>
        </>
      )}
    </section>
  )
}
