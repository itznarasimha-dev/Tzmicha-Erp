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
// PRODUCTION SAFETY GUARD
// Refuses to run if NODE_ENV is production OR if target database host matches production
// -----------------------------------------------------------------------------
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
