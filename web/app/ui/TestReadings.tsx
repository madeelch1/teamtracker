'use client'
import { useCallback, useState } from 'react'
import { clock } from '../../core/format.ts'
import type { Signals, Span, Visit } from '../../core/signals.ts'
import { load, useRefresh } from './client.ts'

const spans = (list: Span[], none: string) =>
  list.length ? list.map((s) => (s.end ? `${clock(s.start)} to ${clock(s.end)}` : `since ${clock(s.start)}`)).join(', ') : none
const floor = (v: Visit) =>
  `About ${Math.abs(v.floor)} floor${Math.abs(v.floor) === 1 ? '' : 's'} ${v.floor > 0 ? 'up' : 'down'}, ${clock(v.start)} to ${clock(v.end)}`

/** What the phone noticed besides its place. Only testers get it from the server. */
export function TestReadings({ url }: { url: string }) {
  const [loaded, setLoaded] = useState<{ url: string; signals: Signals } | null>(null)
  const [failed, setFailed] = useState(false)
  const get = useCallback(async (signal: AbortSignal) => setLoaded({ url, signals: await load<Signals>(url, signal) }), [url])
  const onResult = useCallback((problem: unknown) => setFailed(!!problem), [])
  useRefresh(get, onResult)
  const s = loaded?.url === url ? loaded.signals : null

  return (
    <details className="readings">
      <summary>Test readings</summary>
      <p className="note">Only your sign-in sees this. From app 1.2.4.</p>
      {!s && <p className="note">{failed ? 'Could not load the readings. Trying again.' : 'Loading…'}</p>}
      {s && (
        <dl>
          <dt>Battery</dt><dd>{s.battery ? `${s.battery.percent}%${s.battery.charging ? ', charging' : ''} at ${clock(s.battery.at)}` : 'No reading'}</dd>
          <dt>Low battery</dt><dd>{s.lowBattery.length ? s.lowBattery.map((b) => `${b.percent}% at ${clock(b.at)}`).join(', ') : 'Not noticed'}</dd>
          <dt>No internet</dt><dd>{spans(s.offline, 'Not noticed')}</dd>
          <dt>Location off</dt><dd>{spans(s.locationOff, 'Not noticed')}</dd>
          <dt>Weak GPS</dt><dd>{spans(s.weakGps, 'Not noticed')}</dd>
          <dt>Air pressure</dt>
          <dd>{s.air ? `${s.air.hPa.toFixed(2)} hPa at ${clock(s.air.at)}, from ${s.air.lowest.toFixed(2)} to ${s.air.highest.toFixed(2)}` : 'No reading. The phone may have no barometer.'}</dd>
          {s.air && s.floors.map((f) => (
            <div key={f.start}>
              <dt>Stop {f.number}</dt>
              <dd>{f.visits === null ? 'Not enough readings' : f.visits.length ? f.visits.map((v) => <p key={v.start}>{floor(v)}</p>) : 'Same height'}</dd>
            </div>
          ))}
        </dl>
      )}
    </details>
  )
}
