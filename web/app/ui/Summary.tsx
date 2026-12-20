'use client'
import { useCallback, useEffect, useState } from 'react'
import { hours, kilometres, miles, shortDate, today } from '../../core/format.ts'
import type { Status } from '../../core/rules.ts'
import { fuelCost, idlePercent, isValidFuel, summaryFilename, summaryToCsv } from '../../core/summaryExport.ts'
import { HttpError, load, useRefresh } from './client.ts'
import { Nav } from './Nav.tsx'
import { StatusTag } from './StatusTag.tsx'
import type { Team } from './types.ts'

const PERIODS = [['today', 'Today'], ['week', 'This week'], ['month', 'This month']] as const
type Period = (typeof PERIODS)[number][0]
type FuelInputs = { price: string; mileage: string }
const EMPTY_FUEL: FuelInputs = { price: '', mileage: '' }
const fuelStorageKey = (teamId: number) => `teamtracker:fuel:${teamId}`

function readFuelInputs(teamId: number): FuelInputs {
  try {
    const raw = window.localStorage.getItem(fuelStorageKey(teamId))
    if (!raw) return EMPTY_FUEL
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return EMPTY_FUEL
    const { price, mileage } = parsed as Record<string, unknown>
    return {
      price: typeof price === 'string' ? price : '',
      mileage: typeof mileage === 'string' ? mileage : '',
    }
  } catch {
    return EMPTY_FUEL
  }
}

function writeFuelInputs(teamId: number, inputs: FuelInputs) {
  try {
    if (!inputs.price && !inputs.mileage) {
      window.localStorage.removeItem(fuelStorageKey(teamId))
    } else {
      window.localStorage.setItem(fuelStorageKey(teamId), JSON.stringify(inputs))
    }
  } catch {
    // Ignore storage errors (private mode or quota).
  }
}
type Numbers = { workedMs: number; breakMs: number; ridingMs: number; stopMs: number; distanceM: number; stops: number }
type Data = {
  dates: string[]
  perDay: number[]
  totals: Numbers & { activeRiders: number }
  riders: (Numbers & { id: string; name: string; status: Status; daysWorked: number; perDay: number[] })[]
}
const weekday = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })

/** Hours the team worked each day. One series, so one colour and no legend. */
function HoursChart({ dates, perDay }: { dates: string[]; perDay: number[] }) {
  const most = Math.max(...perDay)
  const byMonth = dates.length > 7
  return (
    <figure className="chart">
      <figcaption><h2>Hours worked each day</h2><span className="note">Whole team</span></figcaption>
      <ol style={{ gridTemplateColumns: `repeat(${dates.length}, minmax(0, 1fr))` }}>
        {dates.map((d, i) => (
          <li key={d} tabIndex={0} aria-label={`${weekday(d)} ${shortDate(d)}: ${hours(perDay[i])} hours`}>
            <span className="tip" aria-hidden="true"><b>{hours(perDay[i])}</b> {weekday(d)} {shortDate(d)}</span>
            <span className="plot" aria-hidden="true">
              {perDay[i] > 0 && (!byMonth || perDay[i] === most) && <em>{hours(perDay[i])}</em>}
              <i style={{ height: perDay[i] ? `max(3px, ${(perDay[i] / most) * 82}%)` : 0 }} />
            </span>
            <small aria-hidden="true">{byMonth ? (i % 5 === 0 || i === dates.length - 1 ? Number(d.slice(8)) : '') : weekday(d)}</small>
          </li>
        ))}
      </ol>
    </figure>
  )
}

export function Summary({ team, onSignedOut }: { team: Team; onSignedOut: () => void }) {
  const [period, setPeriod] = useState<Period>('week')
  const [loaded, setLoaded] = useState<{ period: Period; data: Data } | null>(null)
  const [online, setOnline] = useState(true)
  const [fuelInputs, setFuelInputs] = useState<FuelInputs>(EMPTY_FUEL)

  useEffect(() => {
    setFuelInputs(readFuelInputs(team.teamId))
  }, [team.teamId])

  const updateFuel = (patch: Partial<FuelInputs>) => {
    const next = { ...fuelInputs, ...patch }
    setFuelInputs(next)
    writeFuelInputs(team.teamId, next)
  }

  useRefresh(
    useCallback(async (signal) => {
      const zone = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')
      setLoaded({ period, data: await load(`/api/summary?period=${period}&zone=${zone}&team=${team.teamId}`, signal) })
    }, [period, team.teamId]),
    useCallback((problem: unknown) => {
      setOnline(!problem)
      if (problem instanceof HttpError && problem.status === 401) onSignedOut()
    }, [onSignedOut]),
    60_000,
  )
  const data = loaded?.period === period ? loaded.data : null
  const riders = [...(data?.riders ?? [])].sort((a, b) => b.workedMs - a.workedMs || a.name.localeCompare(b.name))
  const most = Math.max(1, ...riders.map((r) => r.workedMs))

  const pricePerLitre = fuelInputs.price.trim() === '' ? Number.NaN : Number(fuelInputs.price)
  const kmPerLitre = fuelInputs.mileage.trim() === '' ? Number.NaN : Number(fuelInputs.mileage)
  const candidateFuel = { pricePerLitre, kmPerLitre }
  const activeFuel = isValidFuel(candidateFuel) ? candidateFuel : null
  const totalFuel = data && activeFuel ? fuelCost(data.totals.distanceM, activeFuel.pricePerLitre, activeFuel.kmPerLitre) : null

  const downloadCsv = () => {
    if (!data || riders.length === 0) return
    const csv = summaryToCsv({ period, riders, totals: data.totals, fuel: activeFuel })
    const endDate = data.dates.at(-1) ?? today(Date.now())
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = summaryFilename(team.teamName, period, endDate)
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="shell">
      <Nav page="summary" owner={team} />
      <main className="page wide">
        <div className="bar">
          <h1>Summary</h1>
          <div className="buttons">
            <div className="switch" role="group" aria-label="Period">
              {PERIODS.map(([id, name]) => (
                <button key={id} type="button" aria-pressed={period === id} onClick={() => setPeriod(id)}>{name}</button>
              ))}
            </div>
            <button type="button" disabled={!data || riders.length === 0} onClick={downloadCsv}>
              Download CSV
            </button>
          </div>
        </div>
        {!online && <p className="warning" role="status">Cannot reach the server. Trying again.</p>}
        {!data && online && <p className="note" role="status">Adding up the numbers…</p>}
        <div className="fuel" role="group" aria-label="Fuel estimate settings">
          <label>
            <span>Fuel price per litre</span>
            <input
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              placeholder="0.00"
              value={fuelInputs.price}
              onChange={(e) => updateFuel({ price: e.target.value })}
            />
          </label>
          <label>
            <span>Vehicle km / L</span>
            <input
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              placeholder="0.0"
              value={fuelInputs.mileage}
              onChange={(e) => updateFuel({ mileage: e.target.value })}
            />
          </label>
        </div>
        {data && (
          <>
            <dl className={totalFuel !== null ? 'tiles five' : 'tiles'}>
              <div><dt>Hours worked</dt><dd>{hours(data.totals.workedMs)}</dd><dd>{data.totals.activeRiders} of {riders.length} riders worked</dd></div>
              <div><dt>Distance</dt><dd>{kilometres(data.totals.distanceM)}</dd><dd>{miles(data.totals.distanceM)}, estimated</dd></div>
              <div><dt>Stops</dt><dd>{data.totals.stops}</dd><dd>{hours(data.totals.stopMs)} stopped</dd></div>
              <div><dt>Breaks</dt><dd>{hours(data.totals.breakMs)}</dd><dd>Not counted as worked</dd></div>
              {totalFuel !== null && (
                <div><dt>Est. fuel</dt><dd>{totalFuel.toFixed(2)}</dd><dd>Cost from GPS distance</dd></div>
              )}
            </dl>
            {data.dates.length > 1 && data.totals.workedMs > 0 && <HoursChart dates={data.dates} perDay={data.perDay} />}
            {data.totals.workedMs === 0 && <p className="note">Nobody has worked in this period yet.</p>}
            {riders.length > 0 && (
              <div className="scroll" tabIndex={0} role="region" aria-label="Each rider">
                <table>
                  <caption>Each rider</caption>
                  <thead>
                    <tr>
                      <th scope="col">Rider</th>
                      <th scope="col">Hours worked</th>
                      <th scope="col">Days</th>
                      <th scope="col">Average day</th>
                      <th scope="col">Distance</th>
                      <th scope="col">Riding</th>
                      <th scope="col">Stops</th>
                      <th scope="col">Stopped</th>
                      <th scope="col">Idle %</th>
                      <th scope="col">Breaks</th>
                      {activeFuel && <th scope="col">Est. fuel</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {riders.map((r) => {
                      const idle = idlePercent(r.ridingMs, r.stopMs)
                      const riderFuel = activeFuel ? fuelCost(r.distanceM, activeFuel.pricePerLitre, activeFuel.kmPerLitre) : null
                      return (
                        <tr key={r.id}>
                          <th scope="row">{r.name}<StatusTag status={r.status} /></th>
                          <td className="worked"><span>{hours(r.workedMs)}</span><i aria-hidden="true"><u style={{ width: `${(r.workedMs / most) * 100}%` }} /></i></td>
                          <td>{r.daysWorked}</td>
                          <td>{r.daysWorked ? hours(r.workedMs / r.daysWorked) : '–'}</td>
                          <td>{kilometres(r.distanceM)}</td>
                          <td>{hours(r.ridingMs)}</td>
                          <td>{r.stops}</td>
                          <td>{hours(r.stopMs)}</td>
                          <td>{idle !== null ? `${idle}%` : '–'}</td>
                          <td>{hours(r.breakMs)}</td>
                          {activeFuel && <td>{riderFuel !== null ? riderFuel.toFixed(2) : '–'}</td>}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="note">Hours are shown as hours:minutes, in your time zone. Distance is an estimate from GPS. A shift that runs past midnight counts its distance and stops on the day it began.</p>
          </>
        )}
      </main>
    </div>
  )
}
