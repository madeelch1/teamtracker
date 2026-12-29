'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Map as MapView } from 'maplibre-gl'
import { BETA_LAST_DAY } from '../../core/beta.ts'
import { clock, count, hours, kilometres, miles, today } from '../../core/format.ts'
import { byDay, byRider, dayTitle, inPeriod, partOfDay, PARTS, type Period } from '../../core/groups.ts'
import type { Journey } from '../../core/journey.ts'
import { replayOf } from '../../core/replay.ts'
import { load, useNow, useRefresh } from './client.ts'
import { RiderMap } from './LazyMap.tsx'
import { Replay } from './Replay.tsx'
import { RideList } from './RideList.tsx'
import { Nav } from './Nav.tsx'
import { NO_DAY, type Day, type DemoRider, type Ride, rideOfDay } from './types.ts'

const PERIODS: [Period, string][] = [['today', 'Today'], ['yesterday', 'Yesterday'], ['week', '7 days'], ['all', 'All']]
const ON_DUTY = { on_duty: 'On duty now', on_break: 'On a break', no_signal: 'On duty, no signal', off_duty: '' }
type Data = { rides: Ride[]; riders: DemoRider[] }
type Route = { id: string; ended: boolean; journey: Journey }

const total = (rides: Ride[], key: 'distanceM' | 'workedMs') => rides.reduce((n, r) => n + r[key], 0)

/** How many rows fit, so the list needs pages and not a scrollbar. On a phone the page itself scrolls. */
function useRows(rowHeight: number, reserve: number, onPhone: number) {
  const [box, setBox] = useState<HTMLElement | null>(null) // not a ref: the list may appear later
  const [rows, setRows] = useState(onPhone)
  useEffect(() => {
    if (!box) return
    const measure = () => setRows(matchMedia('(max-width: 900px)').matches ? onPhone
      : Math.max(1, Math.floor((box.clientHeight - reserve) / rowHeight)))
    const watch = new ResizeObserver(measure)
    watch.observe(box)
    return () => watch.disconnect()
  }, [box, rowHeight, reserve, onPhone])
  return [rows, setBox] as const
}

/** A small picture of the route. */
function Thumb({ route }: { route?: Route }) {
  const lines = route?.journey.path ?? []
  const all = lines.flat()
  if (!all.length) return <span className="thumb" aria-hidden="true" />
  const squeeze = Math.cos((all[0][1] * Math.PI) / 180) // a degree east is shorter than a degree north
  const xs = all.map((p) => p[0] * squeeze)
  const ys = all.map((p) => -p[1])
  const [left, top] = [Math.min(...xs), Math.min(...ys)]
  const size = Math.max(Math.max(...xs) - left, (Math.max(...ys) - top) * 1.2, 0.002)
  const at = ([x, y]: [number, number]) => `${(((x * squeeze - left) / size) * 36).toFixed(1)} ${(((-y - top) / size) * 36).toFixed(1)}`
  const [w, h] = [((Math.max(...xs) - left) / size) * 36, ((Math.max(...ys) - top) / size) * 36]
  return (
    <svg className="thumb" viewBox={`${w / 2 - 23} ${h / 2 - 19} 46 38`} aria-hidden="true">
      <path d={lines.map((l) => `M${l.map(at).join('L')}`).join('')} />
    </svg>
  )
}

function Pager({ page, pages, size, of, onPage, back, next }: {
  page: number; pages: number; size: number; of: number; onPage: (p: number) => void; back: string; next: string
}) {
  if (pages <= 1) return null
  return (
    <div className="pager">
      <button type="button" disabled={page === 0} onClick={() => onPage(page - 1)}>{back}</button>
      <span>{page * size + 1} to {Math.min(of, (page + 1) * size)} of {of}</span>
      <button type="button" disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>{next}</button>
    </div>
  )
}

export function Demo() {
  const [data, setData] = useState<Data | null>(null)
  const [online, setOnline] = useState(true)
  const now = useNow(30_000)
  const [grouping, setGrouping] = useState<'rider' | 'day'>('rider')
  const [period, setPeriod] = useState<Period>('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [chosen, setChosen] = useState(0)
  const [routes, setRoutes] = useState<Record<string, Route>>({})

  const onResult = useCallback((problem: unknown) => setOnline(!problem), [])
  useRefresh(useCallback(async (signal) => setData(await load('/api/demo/rides', signal)), []), onResult, 60_000)

  const riders = useMemo(() => new Map(data?.riders.map((r) => [r.id, r])), [data])
  const rides = useMemo(() => (data?.rides ?? []).filter((r) =>
    inPeriod(r, period, now) && riders.get(r.riderId)?.name.toLowerCase().includes(search.trim().toLowerCase())), [data, riders, period, search, now])
  const groups = useMemo(() => (grouping === 'rider' ? byRider(rides) : byDay(rides)), [rides, grouping])
  const open = groups.find((g) => g.key === openKey)

  // The rides of the chosen rider under dates, or of the chosen day under parts of the day
  const sections = useMemo((): [string, Ride[]][] => {
    if (!open) return []
    if (grouping === 'rider') return byDay(open.rides).map((g) => [dayTitle(g.key, now), g.rides])
    return PARTS.map((p): [string, Ride[]] => [p, open.rides.filter((r) => partOfDay(r.startedAt) === p).reverse()]).filter(([, r]) => r.length)
  }, [open, grouping, now])
  const flat = sections.flatMap(([title, own]) => own.map((ride) => ({ title, size: own.length, ride })))

  const [listRows, listBox] = useRows(60, 0, 5)
  const [detailRows, detailBox] = useRows(grouping === 'rider' ? 82 : 56, grouping === 'rider' ? 28 : 110, 4)
  const pages = Math.max(1, Math.ceil(groups.length / listRows))
  const shownPage = Math.min(page, pages - 1)
  const at = Math.min(chosen, Math.max(0, flat.length - 1))
  const ridePage = Math.floor(at / detailRows)
  const visible = flat.slice(ridePage * detailRows, (ridePage + 1) * detailRows)
  const ride = flat[at]?.ride
  const rider = ride && riders.get(ride.riderId)

  // Load the routes on screen, and a ride in progress again whenever the list is refreshed
  const wanted = visible.map((v) => v.ride.id).join()
  useEffect(() => {
    const stop = new AbortController()
    for (const id of wanted ? wanted.split(',') : []) {
      if (routes[id]?.ended) continue
      load<Route>(`/api/demo/rides/${id}`, stop.signal).then((r) => setRoutes((old) => ({ ...old, [id]: r })), () => {})
    }
    return () => stop.abort()
    // Not on `routes`: each answer would start the others again.
  }, [wanted, data])

  const route = ride && routes[ride.id]
  const day = useMemo((): Day | null => (!ride ? NO_DAY : route
    ? { ...NO_DAY, date: ride.id, shifts: [{ startedAt: ride.startedAt, endedAt: ride.endedAt }], journey: route.journey } : null), [ride?.id, route])
  const [part, setPart] = useState<number | null>(null)
  const [replaying, setReplaying] = useState(false)
  const [map, setMap] = useState<MapView | null>(null)
  useEffect(() => {
    setPart(null)
    setReplaying(false)
  }, [ride?.id])
  const pickPart = (index: number | null) => {
    setPart(index)
    setReplaying(false)
  }
  const play = (index: number | null) => {
    setPart(index)
    setReplaying(true)
    scrollTo(0, 0) // on a phone the map is above the list
  }
  const shown = useMemo(() => rideOfDay(day, part), [day, part])
  const replay = useMemo(() => (replaying && shown ? replayOf(shown.journey) : null), [replaying, shown])
  const canPlay = useMemo(() => route !== undefined && replayOf(route.journey) !== null, [route])
  const markers = useMemo(() => {
    if (ride) return rider && ride.endedAt === null ? [rider] : []
    return byRider(rides).flatMap((g) => riders.get(g.key) ?? [])
  }, [ride?.id, rider, rides, riders])

  const show = (key: string | null) => {
    setOpenKey(key === openKey ? null : key)
    setChosen(0)
  }
  const openRider = useCallback((id: string) => {
    setGrouping('rider')
    setOpenKey(id)
    setChosen(0)
  }, [])
  const restart = () => {
    setPage(0)
    setChosen(0)
  }
  const title = (key: string) => (grouping === 'rider' ? riders.get(key)?.name : dayTitle(key, now))

  return (
    <div className={`shell demo${open ? ' opened' : ''}`}>
      <Nav page="demo" />
      <main className={replay ? 'stage replaying' : 'stage'}>
        <RiderMap riders={markers} selectedId={ride ? ride.riderId : null} day={shown} replaying={replay !== null} clicks={0} onSelect={openRider} onMap={setMap}
          overview={ride ? undefined : `${period} ${search} ${data ? 'ready' : ''}`} />

        {replay && map && ride && rider && (
          <Replay key={`${ride.id} ${part}`} map={map} replay={replay} bySpeed={false} onClose={() => setReplaying(false)}
            title={<b>{rider.name}, {part !== null ? `ride ${part + 1}` : 'whole duty'}</b>} />
        )}
        {ride && rider && !replay && (
          <div className="step">
            <button type="button" aria-label="Previous ride in the list" disabled={at === 0} onClick={() => setChosen(at - 1)}>←</button>
            <p aria-live="polite"><b>Ride {at + 1} of {flat.length}</b><span>{rider.name}, {dayTitle(today(ride.startedAt), now)}, {clock(ride.startedAt)} to {ride.endedAt === null ? 'now' : clock(ride.endedAt)}</span></p>
            <button type="button" aria-label="Next ride in the list" disabled={at >= flat.length - 1} onClick={() => setChosen(at + 1)}>→</button>
          </div>
        )}

        <section className="float browse" aria-label="Rides">
          <div className="switch" role="group" aria-label="Sort rides">
            {(['rider', 'day'] as const).map((g) => (
              <button key={g} type="button" aria-pressed={grouping === g} onClick={() => { setGrouping(g); setOpenKey(null); restart() }}>{g === 'rider' ? 'By rider' : 'By day'}</button>
            ))}
          </div>
          <div className="chips" role="group" aria-label="Period">
            {PERIODS.map(([id, name]) => <button key={id} type="button" aria-pressed={period === id} onClick={() => { setPeriod(id); restart() }}>{name}</button>)}
          </div>
          <input type="search" aria-label="Find a rider" placeholder="Find a rider" value={search} onChange={(e) => { setSearch(e.target.value); restart() }} />
          {!online && <p className="warning" role="status">Cannot reach the server. Trying again.</p>}
          <p className="note">{data ? `${count(rides.length, 'ride')} by ${count(new Set(rides.map((r) => r.riderId)).size, 'rider')}, ${kilometres(total(rides, 'distanceM'))}` : online && 'Loading the rides…'}</p>
          <ul className="rows" ref={listBox}>
            {groups.slice(shownPage * listRows, (shownPage + 1) * listRows).map((g) => {
              const live = g.rides.some((r) => r.endedAt === null)
              return (
                <li key={g.key}>
                  <button type="button" aria-pressed={g.key === openKey} onClick={() => show(g.key)}>
                    <b>{grouping === 'rider' && <i className={live ? 'dot live' : 'dot'} aria-hidden="true" />}{title(g.key)}</b><b>{kilometres(total(g.rides, 'distanceM'))}</b>
                    <small>{grouping === 'day' ? count(new Set(g.rides.map((r) => r.riderId)).size, 'rider') : live ? ON_DUTY[riders.get(g.key)?.status ?? 'on_duty'] : dayTitle(today(g.rides[0].startedAt), now)}</small>
                    <small>{count(g.rides.length, 'ride')}</small>
                  </button>
                </li>
              )
            })}
            {data && groups.length === 0 && <li className="note">{data.rides.length ? 'No rides match. Try another period or name.' : 'No rides yet.'}</li>}
          </ul>
          <Pager page={shownPage} pages={pages} size={listRows} of={groups.length} onPage={setPage} back="Back" next="Next" />
          <p className="note beta">Sample rides, made up to look like real working days. Shown until {BETA_LAST_DAY}. Times are in your time zone.</p>
        </section>

        {open && (
          <section className="float detail" aria-label={title(open.key)}>
            <div className="heading"><h2>{title(open.key)}</h2><button type="button" onClick={() => show(null)}>Close</button></div>
            {grouping === 'rider' && <p className="note">{riders.get(open.key)?.teamName}</p>}
            <div className="big">
              <p><strong>{open.rides.length}</strong>{open.rides.length === 1 ? 'Ride' : 'Rides'}</p>
              <p><strong>{hours(total(open.rides, 'workedMs'))}</strong>Worked</p>
              <p><strong>{(total(open.rides, 'distanceM') / 1000).toFixed(1)}</strong>Kilometres</p>
            </div>
            <ul className="rows" ref={detailBox}>
              {visible.map(({ title: section, size, ride: r }, i) => {
                const picked = r.id === ride?.id
                return (
                  <li key={r.id}>
                    {(i === 0 || visible[i - 1].title !== section) && <h3>{section}<span>{count(size, 'ride')}</span></h3>}
                    <button type="button" className="ride" aria-pressed={picked} onClick={() => setChosen(ridePage * detailRows + i)}>
                      <Thumb route={routes[r.id]} />
                      <b>{clock(r.startedAt)} to {r.endedAt === null ? <em>now</em> : clock(r.endedAt)}</b><b>{kilometres(r.distanceM)}</b>
                      <small>{grouping === 'rider' ? partOfDay(r.startedAt) : riders.get(r.riderId)?.name}</small><small>{hours(r.workedMs)} worked</small>
                      {picked && <small className="facts">{count(r.stops, 'stop')}, {hours(r.breakMs)} on breaks, {miles(r.distanceM)}</small>}
                    </button>
                    {picked && canPlay && <button type="button" className="main play" onClick={() => play(null)}>▶ {route!.journey.rides.length > 1 ? 'Replay the whole duty' : 'Replay the ride'}</button>}
                    {picked && route && <RideList journey={route.journey} part={part} onPart={pickPart} onReplay={canPlay ? play : undefined} />}
                  </li>
                )
              })}
            </ul>
            <Pager page={ridePage} pages={Math.ceil(flat.length / detailRows)} size={detailRows} of={flat.length} onPage={(p) => setChosen(p * detailRows)}
              back={grouping === 'rider' ? 'Newer' : 'Earlier'} next={grouping === 'rider' ? 'Older' : 'Later'} />
          </section>
        )}
      </main>
    </div>
  )
}
