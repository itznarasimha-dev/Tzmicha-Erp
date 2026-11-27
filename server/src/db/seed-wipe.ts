import dns from 'node:dns'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'
import dotenv from 'dotenv'

try {
  dns.setDefaultResultOrder('ipv4first')
} catch {}

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const envPath = path.resolve(__dirname, '../../.env')
dotenv.config({ path: envPath })

const rawConnectionString = process.env.DIRECT_URL || process.env.DATABASE_URL || ''

// -----------------------------------------------------------------------------
// SAFETY GUARD: Refuses to run if NODE_ENV is production OR if target is Codebase A
// -----------------------------------------------------------------------------
const DEV_HOST_ALLOWLIST = ['localhost', '127.0.0.1', '::1', 'host.docker.internal', 'postgres', 'test-db']

if (process.env.NODE_ENV === 'production') {
  console.error('⛔ FATAL: Refusing to run seed-wipe when NODE_ENV=production!')
  process.exit(1)
}

if (rawConnectionString.includes('gowhmdwzixxypjlkadeh')) {
  console.error('⛔ FATAL: Connection string points to Codebase A (gowhmdwzixxypjlkadeh) which is strictly OFF LIMITS!')
  process.exit(1)
}

// Host extraction and validation
let dbHost = 'unknown'
try {
  const urlObj = new URL(rawConnectionString.startsWith('postgres') ? rawConnectionString : `postgresql://${rawConnectionString}`)
  dbHost = urlObj.hostname
} catch {
  const match = rawConnectionString.match(/host=([^\s]+)/)
  if (match) dbHost = match[1]
}

if (!DEV_HOST_ALLOWLIST.includes(dbHost) && !dbHost.endsWith('.local') && !rawConnectionString.includes('rajvoyfumzdkuqmrnjig')) {
  console.error(`⛔ FATAL: Target database host "${dbHost}" is NOT in DEV_HOST_ALLOWLIST!`)
  process.exit(1)
}

const { Client } = pg
const connectionString = rawConnectionString.replace(/([?&])sslmode=[^&]+(&|$)/g, '$1').replace(/[?&]$/, '')

async function runSeedWipe() {
  console.log('🧹 Starting safe wipe of test data tagged with is_test_data = true...')
  const client = new Client({
    connectionString,
    ssl: connectionString.includes('localhost') ? false : { rejectUnauthorized: false },
  })

  try {
    await client.connect()
    console.log('✅ Connected to target database.')

    await client.query('BEGIN')

    // Delete in reverse FK dependency order
    const wipeQueries = [
      `DELETE FROM erp.store_keeper_tasks WHERE metadata->>'is_test_data' = 'true'`,
      `DELETE FROM erp.stock_movements WHERE remarks LIKE '%[DEV-TEST]%' OR metadata->>'is_test_data' = 'true'`,
      `DELETE FROM erp.product_batches WHERE batch_number LIKE 'TEST-%' OR metadata->>'is_test_data' = 'true'`,
      `DELETE FROM erp.inward_receipts WHERE receipt_number LIKE 'TEST-%' OR notes LIKE '%[DEV-TEST]%'`,
      `DELETE FROM erp.files WHERE metadata->>'is_test_data' = 'true'`,
    ]

    for (const q of wipeQueries) {
      try {
        const res = await client.query(q)
        console.log(`Cleaned: ${res.rowCount} row(s) deleted.`)
      } catch (err: any) {
        console.warn(`Note on wipe query: ${err.message}`)
      }
    }

    await client.query('COMMIT')
    console.log('✅ Seed wipe completed cleanly.')
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('❌ Seed wipe failed:', error)
    process.exit(1)
  } finally {
    await client.end()
  }
}

runSeedWipe()
