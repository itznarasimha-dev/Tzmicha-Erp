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
// PRODUCTION SAFETY GUARD & DEV ALLOWLIST
// Refuses to run if NODE_ENV is production OR if target database host is not on allowlist
// -----------------------------------------------------------------------------
const DEV_HOST_ALLOWLIST = ['localhost', '127.0.0.1', '::1', 'host.docker.internal', 'postgres', 'test-db']

if (process.env.NODE_ENV === 'production') {
  console.error('⛔ FATAL: Refusing to run dev-seed when NODE_ENV=production!')
  process.exit(1)
}

if (
  rawConnectionString.includes('gowhmdwzixxypjlkadeh') ||
  rawConnectionString.includes('supabase.com') ||
  rawConnectionString.includes('pooler.supabase.com')
) {
  console.error('⛔ FATAL: Connection string points to remote Supabase production infrastructure!')
  console.error('👉 Dev-only seed script is STRICTLY FORBIDDEN from running against production databases.')
  process.exit(1)
}

if (!rawConnectionString || rawConnectionString.includes('[YOUR-PASSWORD]')) {
  console.error('❌ DATABASE_URL or DIRECT_URL is missing or unconfigured.')
  process.exit(1)
}

// Host extraction and validation
let dbHost = 'unknown'
try {
  const urlObj = new URL(rawConnectionString.startsWith('postgres') ? rawConnectionString : `postgresql://${rawConnectionString}`)
  dbHost = urlObj.hostname
} catch {
  // If connection string format is key=value
  const match = rawConnectionString.match(/host=([^\s]+)/)
  if (match) dbHost = match[1]
}

if (!DEV_HOST_ALLOWLIST.includes(dbHost) && !dbHost.endsWith('.local')) {
  console.error(`⛔ FATAL: Target database host "${dbHost}" is NOT in DEV_HOST_ALLOWLIST!`)
  console.error(`Allowed development hosts: ${DEV_HOST_ALLOWLIST.join(', ')}`)
  process.exit(1)
}

const { Client } = pg
const connectionString = rawConnectionString.replace(/([?&])sslmode=[^&]+(&|$)/g, '$1').replace(/[?&]$/, '')

async function runDevSeed() {
  console.log('🌱 Starting development-only seed execution on local/throwaway database...')
  const client = new Client({
    connectionString,
    ssl: connectionString.includes('localhost') ? false : { rejectUnauthorized: false },
  })

  try {
    await client.connect()
    console.log('✅ Connected to non-production database.')

    // Execute dev-only demo fixtures if necessary
    console.log('✅ Development environment verified. Seed safety checks passed.')
  } catch (error) {
    console.error('❌ Dev seed failed:', error)
    process.exit(1)
  } finally {
    await client.end()
  }
}

runDevSeed()
