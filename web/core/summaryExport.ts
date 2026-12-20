// The summary as a spreadsheet, and what the fuel may have cost.
import { hours, STATUS_WORDS } from './format.ts'
import type { Status } from './rules.ts'

/** As typed, so a half-written number is not lost. */
export type FuelInputs = { price: string; mileage: string }
export type FuelConfig = {
  pricePerLitre: number
  kmPerLitre: number
}

type SummaryRow = {
  name: string
  status: Status
  workedMs: number
  daysWorked: number
  distanceM: number
  ridingMs: number
  stops: number
  stopMs: number
  breakMs: number
}

type SummaryTotals = {
  workedMs: number
  distanceM: number
  ridingMs: number
  stops: number
  stopMs: number
  breakMs: number
}

type SummaryCsvInput = {
  riders: SummaryRow[]
  totals: SummaryTotals
  fuel?: FuelConfig | null
}

/** Estimated fuel cost from distance in metres, price per litre, and vehicle km/L. */
export function fuelCost(distanceM: number, pricePerLitre: number, kmPerLitre: number): number | null {
  if (
    !Number.isFinite(distanceM) ||
    !Number.isFinite(pricePerLitre) ||
    !Number.isFinite(kmPerLitre) ||
    distanceM < 0 ||
    pricePerLitre <= 0 ||
    kmPerLitre <= 0
  ) {
    return null
  }
  const cost = (distanceM / 1000 / kmPerLitre) * pricePerLitre
  return Number.isFinite(cost) ? cost || 0 : null
}

/** Check whether fuel settings contain finite positive price and mileage values. */
export function isValidFuel(fuel: FuelConfig | null | undefined): fuel is FuelConfig {
  return (
    fuel != null &&
    Number.isFinite(fuel.pricePerLitre) &&
    Number.isFinite(fuel.kmPerLitre) &&
    fuel.pricePerLitre > 0 &&
    fuel.kmPerLitre > 0
  )
}

/** Settings kept in the browser. Damaged ones count as empty. */
export function readFuelInputs(saved: string | null): FuelInputs {
  let found: Record<string, unknown> | null = null
  try {
    found = JSON.parse(saved ?? 'null')
  } catch {
    // Not ours, or damaged
  }
  const text = (v: unknown) => (typeof v === 'string' ? v : '')
  return { price: text(found?.price), mileage: text(found?.mileage) }
}

/** The typed settings as numbers, or null until both can be used. */
export function fuelFrom({ price, mileage }: FuelInputs): FuelConfig | null {
  const fuel = { pricePerLitre: Number(price), kmPerLitre: Number(mileage) }
  return isValidFuel(fuel) ? fuel : null
}

/** Rounded integer percentage of stopped time out of total riding + stopped time. */
export function stoppedPercent(ridingMs: number, stopMs: number): number | null {
  if (!Number.isFinite(ridingMs) || !Number.isFinite(stopMs) || ridingMs < 0 || stopMs < 0) return null
  const total = ridingMs + stopMs
  if (total <= 0) return null
  return Math.round((stopMs / total) * 100)
}

function csvCell(raw: string): string {
  const safe = /^(?:[\t\r\n]|[\s\uFEFF]*[=+\-@|])/.test(raw) ? `'${raw}` : raw
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

function formatFuelCell(distanceM: number, fuel: FuelConfig | null | undefined): string[] {
  if (!fuel) return []
  const cost = fuelCost(distanceM, fuel.pricePerLitre, fuel.kmPerLitre)
  return cost === null ? [''] : [cost.toFixed(2)]
}

/** Format summary table rows and team totals as a UTF-8 BOM RFC 4180 CSV string. */
export function summaryToCsv({ riders, totals, fuel }: SummaryCsvInput): string {
  const activeFuel = isValidFuel(fuel) ? fuel : null
  const headers = [
    'Rider',
    'Status',
    'Hours Worked',
    'Days',
    'Avg Day',
    'Distance (km)',
    'Riding',
    'Stops',
    'Stopped',
    'Stopped %',
    'Breaks',
    ...(activeFuel ? ['Est. Fuel'] : []),
  ]

  const riderRows = riders.map((r) => {
    const stopped = stoppedPercent(r.ridingMs, r.stopMs)
    return [
      r.name,
      STATUS_WORDS[r.status],
      hours(r.workedMs),
      String(r.daysWorked),
      r.daysWorked > 0 ? hours(r.workedMs / r.daysWorked) : '',
      (r.distanceM / 1000).toFixed(1),
      hours(r.ridingMs),
      String(r.stops),
      hours(r.stopMs),
      stopped !== null ? `${stopped}%` : '',
      hours(r.breakMs),
      ...formatFuelCell(r.distanceM, activeFuel),
    ]
  })

  const totalStopped = stoppedPercent(totals.ridingMs, totals.stopMs)
  const totalRow = [
    'Team Total',
    '',
    hours(totals.workedMs),
    '',
    '',
    (totals.distanceM / 1000).toFixed(1),
    hours(totals.ridingMs),
    String(totals.stops),
    hours(totals.stopMs),
    totalStopped !== null ? `${totalStopped}%` : '',
    hours(totals.breakMs),
    ...formatFuelCell(totals.distanceM, activeFuel),
  ]

  const lines = [headers, ...riderRows, totalRow].map((row) => row.map(csvCell).join(','))
  return `\uFEFF${lines.join('\r\n')}`
}

/** Keeps letters of every script, such as Urdu. */
function slugPart(value: string, fallback: string): string {
  const cleaned = value.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '')
  return cleaned || fallback
}

/** Build a sanitized lowercase CSV filename for a team's summary export. */
export function summaryFilename(teamName: string, period: string, endDate: string): string {
  return `teamtracker-${slugPart(teamName, 'team')}-${slugPart(period, 'summary')}-${slugPart(endDate, 'date')}.csv`
}
