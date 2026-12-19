// Runs the same rules against a real TiDB. Used by the Database workflow on GitHub.
import { readFileSync } from 'node:fs'
import { after } from 'node:test'
import mysql from 'mysql2/promise'
import { storeContract } from './store.contract.ts'
import { sqlStore, type Run } from './sqlStore.ts'

const url = process.env.TEST_DATABASE_URL
if (!url) throw new Error('Set TEST_DATABASE_URL to an empty test database.')
const db = mysql.createPool({ uri: url, multipleStatements: true, connectionLimit: 5 })
after(() => db.end())

await db.query(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))
await db.query("INSERT IGNORE INTO teams (id, name, code) VALUES (1, 'Test team', 'K7MPQ4')")

const run: Run = async (sql, values = []) => {
  const [result] = await db.query(sql, values)
  return Array.isArray(result)
    ? { rows: result as Record<string, unknown>[], affected: 0 }
    : { rows: [], affected: (result as mysql.ResultSetHeader).affectedRows }
}
storeContract('tidb', sqlStore(run))
