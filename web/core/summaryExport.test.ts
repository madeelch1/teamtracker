import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fuelCost, idlePercent, isValidFuel, summaryFilename, summaryToCsv } from './summaryExport.ts'

test('fuelCost calculates cost from distance, price per litre, and km per litre', () => {
  assert.equal(fuelCost(0, 280, 40), 0)
  assert.ok(Math.abs(fuelCost(20_000, 280, 40)! - 140) < 1e-9)
  assert.ok(Math.abs(fuelCost(15_500, 275.5, 35)! - (15.5 / 35) * 275.5) < 1e-9)
})

test('fuelCost returns null for zero, negative, non-finite, or overflowing inputs', () => {
  assert.equal(fuelCost(10_000, 0, 40), null)
  assert.equal(fuelCost(10_000, -100, 40), null)
  assert.equal(fuelCost(10_000, 280, 0), null)
  assert.equal(fuelCost(10_000, 280, -5), null)
  assert.equal(fuelCost(-100, 280, 40), null)
  assert.equal(fuelCost(10_000, Number.NaN, 40), null)
  assert.equal(fuelCost(10_000, 280, Number.POSITIVE_INFINITY), null)
  assert.equal(fuelCost(Number.MAX_VALUE, 1e10, 1), null)
  assert.ok(Object.is(fuelCost(-0, 280, 40), 0))
})

test('idlePercent computes rounded integer percentage and handles zero-time edge case', () => {
  assert.equal(idlePercent(0, 0), null)
  assert.equal(idlePercent(3_600_000, 0), 0)
  assert.equal(idlePercent(0, 3_600_000), 100)
  assert.equal(idlePercent(3_000_000, 1_000_000), 25)
  assert.equal(idlePercent(2_000_000, 1_000_000), 33)
  assert.equal(idlePercent(1_000_000, 2_000_000), 67)
  assert.equal(idlePercent(-1, 1000), null)
})

test('summaryToCsv formats header, riders, and team total without fuel settings', () => {
  const csv = summaryToCsv({
    period: 'week',
    riders: [
      {
        name: 'Ali',
        status: 'on_duty',
        workedMs: 5 * 3_600_000,
        daysWorked: 2,
        distanceM: 42_500,
        ridingMs: 3 * 3_600_000,
        stops: 4,
        stopMs: 1 * 3_600_000,
        breakMs: 30 * 60_000,
      },
      {
        name: 'Bilal',
        status: 'off_duty',
        workedMs: 0,
        daysWorked: 0,
        distanceM: 0,
        ridingMs: 0,
        stops: 0,
        stopMs: 0,
        breakMs: 0,
      },
    ],
    totals: {
      workedMs: 5 * 3_600_000,
      distanceM: 42_500,
      ridingMs: 3 * 3_600_000,
      stops: 4,
      stopMs: 1 * 3_600_000,
      breakMs: 30 * 60_000,
    },
  })

  assert.ok(csv.startsWith('\uFEFF'), 'includes UTF-8 BOM')
  const lines = csv.slice(1).split('\r\n')
  assert.deepEqual(lines, [
    'Rider,Status,Hours Worked,Days,Avg Day,Distance (km),Riding,Stops,Stopped,Idle %,Breaks',
    'Ali,On duty,5:00,2,2:30,42.5,3:00,4,1:00,25%,0:30',
    'Bilal,Off duty,0:00,0,,0.0,0:00,0,0:00,,0:00',
    'Team Total,,5:00,,,42.5,3:00,4,1:00,25%,0:30',
  ])
})

test('summaryToCsv includes Est. Fuel column when fuel settings are configured', () => {
  const csv = summaryToCsv({
    period: 'today',
    riders: [
      {
        name: 'Sana',
        status: 'on_break',
        workedMs: 3_600_000,
        daysWorked: 1,
        distanceM: 20_000,
        ridingMs: 2_700_000,
        stops: 2,
        stopMs: 900_000,
        breakMs: 600_000,
      },
    ],
    totals: {
      workedMs: 3_600_000,
      distanceM: 20_000,
      ridingMs: 2_700_000,
      stops: 2,
      stopMs: 900_000,
      breakMs: 600_000,
    },
    fuel: { pricePerLitre: 280, kmPerLitre: 40 },
  })

  const lines = csv.slice(1).split('\r\n')
  assert.deepEqual(lines, [
    'Rider,Status,Hours Worked,Days,Avg Day,Distance (km),Riding,Stops,Stopped,Idle %,Breaks,Est. Fuel',
    'Sana,On a break,1:00,1,1:00,20.0,0:45,2,0:15,25%,0:10,140.00',
    'Team Total,,1:00,,,20.0,0:45,2,0:15,25%,0:10,140.00',
  ])
})

test('summaryToCsv keeps Est. Fuel column aligned when a row has negative distance', () => {
  const csv = summaryToCsv({
    period: 'today',
    riders: [
      {
        name: 'BadGPS',
        status: 'no_signal',
        workedMs: 3_600_000,
        daysWorked: 1,
        distanceM: -100,
        ridingMs: 0,
        stops: 0,
        stopMs: 0,
        breakMs: 0,
      },
    ],
    totals: {
      workedMs: 3_600_000,
      distanceM: 0,
      ridingMs: 0,
      stops: 0,
      stopMs: 0,
      breakMs: 0,
    },
    fuel: { pricePerLitre: 280, kmPerLitre: 40 },
  })

  const lines = csv.slice(1).split('\r\n')
  assert.deepEqual(lines, [
    'Rider,Status,Hours Worked,Days,Avg Day,Distance (km),Riding,Stops,Stopped,Idle %,Breaks,Est. Fuel',
    "BadGPS,No signal,1:00,1,1:00,'-0.1,0:00,0,0:00,,0:00,",
    'Team Total,,1:00,,,0.0,0:00,0,0:00,,0:00,0.00',
  ])
})

test('isValidFuel validates finite positive fuel configuration', () => {
  assert.equal(isValidFuel(null), false)
  assert.equal(isValidFuel(undefined), false)
  assert.equal(isValidFuel({ pricePerLitre: 0, kmPerLitre: 40 }), false)
  assert.equal(isValidFuel({ pricePerLitre: 280, kmPerLitre: 0 }), false)
  assert.equal(isValidFuel({ pricePerLitre: -1, kmPerLitre: 40 }), false)
  assert.equal(isValidFuel({ pricePerLitre: Number.NaN, kmPerLitre: 40 }), false)
  assert.equal(isValidFuel({ pricePerLitre: 280, kmPerLitre: Number.POSITIVE_INFINITY }), false)
  assert.equal(isValidFuel({ pricePerLitre: 280, kmPerLitre: 40 }), true)
})

test('summaryToCsv handles empty riders list', () => {
  const csv = summaryToCsv({
    period: 'month',
    riders: [],
    totals: { workedMs: 0, distanceM: 0, ridingMs: 0, stops: 0, stopMs: 0, breakMs: 0 },
  })

  const lines = csv.slice(1).split('\r\n')
  assert.deepEqual(lines, [
    'Rider,Status,Hours Worked,Days,Avg Day,Distance (km),Riding,Stops,Stopped,Idle %,Breaks',
    'Team Total,,0:00,,,0.0,0:00,0,0:00,,0:00',
  ])
})

test('summaryToCsv escapes commas, quotes, newlines, and neutralizes formula injection', () => {
  const csv = summaryToCsv({
    period: 'week',
    riders: [
      {
        name: 'Khan, "Fast" Rider',
        status: 'no_signal',
        workedMs: 0,
        daysWorked: 0,
        distanceM: 0,
        ridingMs: 0,
        stops: 0,
        stopMs: 0,
        breakMs: 0,
      },
      {
        name: '=SUM(A1)',
        status: 'off_duty',
        workedMs: 0,
        daysWorked: 0,
        distanceM: 0,
        ridingMs: 0,
        stops: 0,
        stopMs: 0,
        breakMs: 0,
      },
      {
        name: '+1+1',
        status: 'off_duty',
        workedMs: 0,
        daysWorked: 0,
        distanceM: 0,
        ridingMs: 0,
        stops: 0,
        stopMs: 0,
        breakMs: 0,
      },
      {
        name: '-cmd',
        status: 'off_duty',
        workedMs: 0,
        daysWorked: 0,
        distanceM: 0,
        ridingMs: 0,
        stops: 0,
        stopMs: 0,
        breakMs: 0,
      },
      {
        name: '@risk',
        status: 'off_duty',
        workedMs: 0,
        daysWorked: 0,
        distanceM: 0,
        ridingMs: 0,
        stops: 0,
        stopMs: 0,
        breakMs: 0,
      },
      {
        name: 'Ali\nKhan',
        status: 'off_duty',
        workedMs: 0,
        daysWorked: 0,
        distanceM: 0,
        ridingMs: 0,
        stops: 0,
        stopMs: 0,
        breakMs: 0,
      },
      {
        name: '\n=1+1',
        status: 'off_duty',
        workedMs: 0,
        daysWorked: 0,
        distanceM: 0,
        ridingMs: 0,
        stops: 0,
        stopMs: 0,
        breakMs: 0,
      },
      {
        name: '\t=1+1',
        status: 'off_duty',
        workedMs: 0,
        daysWorked: 0,
        distanceM: 0,
        ridingMs: 0,
        stops: 0,
        stopMs: 0,
        breakMs: 0,
      },
      {
        name: ' =1+1',
        status: 'off_duty',
        workedMs: 0,
        daysWorked: 0,
        distanceM: 0,
        ridingMs: 0,
        stops: 0,
        stopMs: 0,
        breakMs: 0,
      },
      {
        name: '|calc',
        status: 'off_duty',
        workedMs: 0,
        daysWorked: 0,
        distanceM: 0,
        ridingMs: 0,
        stops: 0,
        stopMs: 0,
        breakMs: 0,
      },
    ],
    totals: { workedMs: 0, distanceM: 0, ridingMs: 0, stops: 0, stopMs: 0, breakMs: 0 },
  })

  const lines = csv.slice(1).split('\r\n')
  assert.equal(lines[1], '"Khan, ""Fast"" Rider",No signal,0:00,0,,0.0,0:00,0,0:00,,0:00')
  assert.equal(lines[2], "'=SUM(A1),Off duty,0:00,0,,0.0,0:00,0,0:00,,0:00")
  assert.equal(lines[3], "'+1+1,Off duty,0:00,0,,0.0,0:00,0,0:00,,0:00")
  assert.equal(lines[4], "'-cmd,Off duty,0:00,0,,0.0,0:00,0,0:00,,0:00")
  assert.equal(lines[5], "'@risk,Off duty,0:00,0,,0.0,0:00,0,0:00,,0:00")
  assert.equal(lines[6], '"Ali\nKhan",Off duty,0:00,0,,0.0,0:00,0,0:00,,0:00')
  assert.equal(lines[7], '"\'\n=1+1",Off duty,0:00,0,,0.0,0:00,0,0:00,,0:00')
  assert.equal(lines[8], "'\t=1+1,Off duty,0:00,0,,0.0,0:00,0,0:00,,0:00")
  assert.equal(lines[9], "' =1+1,Off duty,0:00,0,,0.0,0:00,0,0:00,,0:00")
  assert.equal(lines[10], "'|calc,Off duty,0:00,0,,0.0,0:00,0,0:00,,0:00")
})

test('summaryFilename creates a sanitized lowercase slug', () => {
  assert.equal(summaryFilename('Alpha', 'week', '2026-12-20'), 'teamtracker-alpha-week-2026-12-20.csv')
  assert.equal(
    summaryFilename('  North Zone / Team #1!  ', 'month', '2026-12-20'),
    'teamtracker-north-zone-team-1-month-2026-12-20.csv',
  )
  assert.equal(summaryFilename('---', 'today', '2026-12-20'), 'teamtracker-team-today-2026-12-20.csv')
})
