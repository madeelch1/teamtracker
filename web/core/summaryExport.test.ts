import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fuelCost, fuelFrom, isValidFuel, readFuelInputs, stoppedPercent, summaryFilename, summaryToCsv } from './summaryExport.ts'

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

test('stoppedPercent computes rounded integer percentage and handles zero-time edge case', () => {
  assert.equal(stoppedPercent(0, 0), null)
  assert.equal(stoppedPercent(3_600_000, 0), 0)
  assert.equal(stoppedPercent(0, 3_600_000), 100)
  assert.equal(stoppedPercent(3_000_000, 1_000_000), 25)
  assert.equal(stoppedPercent(2_000_000, 1_000_000), 33)
  assert.equal(stoppedPercent(1_000_000, 2_000_000), 67)
  assert.equal(stoppedPercent(-1, 1000), null)
})

test('summaryToCsv formats header, riders, and team total without fuel settings', () => {
  const csv = summaryToCsv({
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
    'Rider,Status,Hours Worked,Days,Avg Day,Distance (km),Riding,Stops,Stopped,Stopped %,Breaks',
    'Ali,On duty,5:00,2,2:30,42.5,3:00,4,1:00,25%,0:30',
    'Bilal,Off duty,0:00,0,,0.0,0:00,0,0:00,,0:00',
    'Team Total,,5:00,,,42.5,3:00,4,1:00,25%,0:30',
  ])
})

test('summaryToCsv includes Est. Fuel column when fuel settings are configured', () => {
  const csv = summaryToCsv({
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
    'Rider,Status,Hours Worked,Days,Avg Day,Distance (km),Riding,Stops,Stopped,Stopped %,Breaks,Est. Fuel',
    'Sana,On a break,1:00,1,1:00,20.0,0:45,2,0:15,25%,0:10,140.00',
    'Team Total,,1:00,,,20.0,0:45,2,0:15,25%,0:10,140.00',
  ])
})

test('summaryToCsv keeps Est. Fuel column aligned when a row has negative distance', () => {
  const csv = summaryToCsv({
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
    'Rider,Status,Hours Worked,Days,Avg Day,Distance (km),Riding,Stops,Stopped,Stopped %,Breaks,Est. Fuel',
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
    riders: [],
    totals: { workedMs: 0, distanceM: 0, ridingMs: 0, stops: 0, stopMs: 0, breakMs: 0 },
  })

  const lines = csv.slice(1).split('\r\n')
  assert.deepEqual(lines, [
    'Rider,Status,Hours Worked,Days,Avg Day,Distance (km),Riding,Stops,Stopped,Stopped %,Breaks',
    'Team Total,,0:00,,,0.0,0:00,0,0:00,,0:00',
  ])
})

test('summaryToCsv escapes commas, quotes, newlines, and neutralizes formula injection', () => {
  const csv = summaryToCsv({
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

const row = (o = {}) => ({
  name: 'Falcon', status: 'off_duty' as const, workedMs: 0, daysWorked: 0, distanceM: 0, ridingMs: 0, stops: 0, stopMs: 0, breakMs: 0, ...o,
})
const cells = (csv: string) => csv.slice(1).split('\r\n').map((line) => line.split(','))

test('every row has the same number of cells, with and without fuel', () => {
  for (const fuel of [null, { pricePerLitre: 280, kmPerLitre: 40 }]) {
    const table = cells(summaryToCsv({ riders: [row(), row({ distanceM: 5000, daysWorked: 1 })], totals: row(), fuel }))
    assert.deepEqual([...new Set(table.map((r) => r.length))], [fuel ? 12 : 11])
  }
})

test('fuel settings that cannot be used leave the column out', () => {
  for (const fuel of [undefined, { pricePerLitre: 0, kmPerLitre: 40 }, { pricePerLitre: 280, kmPerLitre: Number.NaN }])
    assert.ok(!summaryToCsv({ riders: [row()], totals: row(), fuel }).includes('Fuel'))
})

test('a month of work is written in hours, not days', () => {
  assert.equal(cells(summaryToCsv({ riders: [row({ workedMs: 150.5 * 3_600_000, daysWorked: 20 })], totals: row() }))[1][2], '150:30')
})

test('each status is written in words', () => {
  const statuses = ['on_duty', 'on_break', 'no_signal', 'off_duty'] as const
  const table = cells(summaryToCsv({ riders: statuses.map((status) => ({ ...row(), status })), totals: row() }))
  assert.deepEqual(table.slice(1, 5).map((r) => r[1]), ['On duty', 'On a break', 'No signal', 'Off duty'])
})

test('names in Urdu and other scripts are kept, in the file and in its name', () => {
  assert.equal(cells(summaryToCsv({ riders: [row({ name: 'شاہین' })], totals: row() }))[1][0], 'شاہین')
  assert.equal(summaryFilename('لاہور رائیڈرز', 'week', '2026-12-20'), 'teamtracker-لاہور-رائیڈرز-week-2026-12-20.csv')
  assert.equal(summaryFilename('Équipe Nord', 'week', '2026-12-20'), 'teamtracker-équipe-nord-week-2026-12-20.csv')
  assert.equal(summaryFilename('../a\\b:c*?"<>|', 'week', '2026-12-20'), 'teamtracker-a-b-c-week-2026-12-20.csv')
})

test('saved fuel settings are read back, and damaged ones are ignored', () => {
  assert.deepEqual(readFuelInputs('{"price":"280.5","mileage":"40"}'), { price: '280.5', mileage: '40' })
  assert.deepEqual(readFuelInputs('{"price":280,"mileage":"40"}'), { price: '', mileage: '40' })
  for (const bad of [null, '', 'not json', 'null', '5', '[]', '{}']) assert.deepEqual(readFuelInputs(bad), { price: '', mileage: '' }, String(bad))
})

test('typed fuel settings count only when both are numbers above zero', () => {
  assert.deepEqual(fuelFrom({ price: '280.5', mileage: ' 40 ' }), { pricePerLitre: 280.5, kmPerLitre: 40 })
  for (const [price, mileage] of [['', ''], ['280', ''], ['', '40'], ['0', '40'], ['280', '0'], ['-1', '40'], ['abc', '40'], ['  ', '40']])
    assert.equal(fuelFrom({ price, mileage }), null, `${price} and ${mileage}`)
})
