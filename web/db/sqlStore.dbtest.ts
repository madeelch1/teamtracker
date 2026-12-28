// Runs the same rules against a real TiDB, twice: a new database, and one upgraded from version 1.
// Used by the Database workflow on GitHub.
import { readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import mysql from 'mysql2/promise'
import { storeContract } from './store.contract.ts'
import { sqlStore, type Run } from './sqlStore.ts'

const url = process.env.TEST_DATABASE_URL
if (!url) throw new Error('Set TEST_DATABASE_URL to an empty test server.')
const read = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8')

async function open(name: string) {
  const admin = await mysql.createConnection({ uri: url })
  await admin.query(`DROP DATABASE IF EXISTS ${name}`)
  await admin.query(`CREATE DATABASE ${name}`)
  await admin.end()
  const db = mysql.createPool({ uri: url, database: name, multipleStatements: true, connectionLimit: 5 })
  after(() => db.end())
  const run: Run = async (sql, values = []) => {
    const [result] = await db.query(sql, values)
    return Array.isArray(result)
      ? { rows: result as Record<string, unknown>[], affected: 0 }
      : { rows: [], affected: (result as mysql.ResultSetHeader).affectedRows }
  }
  return { db, store: sqlStore(run) }
}

const fresh = await open('fresh')
await fresh.db.query(read('./schema.sql'))

const upgraded = await open('upgraded')
await upgraded.db.query(read('./upgrades/version-1.sql'))
await upgraded.db.query(`
  INSERT INTO teams (id, name, code) VALUES (1, 'Karachi Riders', 'OLDONE');
  INSERT INTO riders (id, team_id, name, code_hash) VALUES ('r1', 1, 'Tango', 'old-code');
  INSERT INTO shifts (id, rider_id, started_at, ended_at) VALUES ('s1', 'r1', 100, 200);`)
for (let i = 0; i < 2; i++) {
  await upgraded.db.query(read('./upgrades/2026-12-20-version-2.sql'))
  await upgraded.db.query(read('./upgrades/version-2.sql'))
  // Someone who signed in before teams had owners
  await upgraded.db.query("INSERT IGNORE INTO teams (id, name, code) VALUES (9, 'Early team', 'EARLY9')")
  await upgraded.db.query("INSERT IGNORE INTO owners (id, google_sub, email, team_id) VALUES ('early', 'early-sub', 'early@example.com', 9)")
  await upgraded.db.query(read('./upgrades/2026-12-20-teams-and-summary.sql'))
  await upgraded.db.query(read('./upgrades/2026-12-24-base-and-sense.sql'))
  await upgraded.db.query(read('./upgrades/2026-12-24-automatic-start.sql'))
  await upgraded.db.query(read('./upgrades/2026-12-25-real-times.sql'))
  await upgraded.db.query(read('./upgrades/2026-12-28-keep-removed-riders.sql'))
  await upgraded.db.query(read('./schema.sql'))
}
await upgraded.db.query("UPDATE teams SET is_public = 1, claim_email = 'owner@example.com' WHERE id = 1")

// Tests start only once both databases are ready, because the connections close when the tests end.
storeContract('new tidb', fresh.store)

test('upgrade keeps riders, codes and shifts, and hands the team to its owner once', async () => {
  const { store } = upgraded
  assert.equal((await store.demoTeams())[0]?.name, 'Karachi Riders')
  const joined = await store.claimCode('OLDONE', 'old-code', 'sealed', 'phone')
  assert.equal(joined?.name, 'Tango')
  assert.deepEqual(await store.history('r1'), [{ id: 's1', kind: 'work', startedAt: 100, endedAt: 200 }])
  const sign = (sub: string, id: number) =>
    store.signIn({ sub, email: 'owner@example.com' }, { ownerId: `owner-${sub}`, team: { id, name: 'Other', code: `C${id}` } })
  assert.equal((await store.ownerTeam(await sign('a', 50), null))?.id, 1)
  assert.equal((await store.ownerTeam(await sign('b', 51), null))?.id, 51)
  assert.deepEqual((await store.teams('early')).map((t) => t.id), [9])
  assert.equal((await store.ownerTeam('early', null))?.name, 'Early team')
  assert.equal((await store.riders(1))[0].codeSealed, 'sealed')
})
storeContract('upgraded tidb', upgraded.store)
