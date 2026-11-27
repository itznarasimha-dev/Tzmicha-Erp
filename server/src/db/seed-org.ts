import dns from 'node:dns'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'
import dotenv from 'dotenv'
import { hashPassword } from '../lib/passwords.js'

try {
  dns.setDefaultResultOrder('ipv4first')
} catch {}

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '../../.env') })

const rawUrl = (process.env.DIRECT_URL || process.env.DATABASE_URL || '').trim().replace(/^["']|["']$/g, '')
if (!rawUrl || rawUrl.includes('[YOUR-PASSWORD]')) {
  console.error('DATABASE_URL or DIRECT_URL is missing in backend/.env.')
  process.exit(1)
}

const connectionString = rawUrl.replace(/([?&])sslmode=[^&]+(&|$)/g, '$1').replace(/[?&]$/, '')

async function seedFullOrganization() {
  const client = new pg.Client({
    connectionString,
    ssl: connectionString.includes('localhost') ? false : { rejectUnauthorized: false },
  })

  try {
    await client.connect()
    const seedPath = path.resolve(__dirname, '../../../supabase/seed/full_organization_seed.sql')
    let sql = fs.readFileSync(seedPath, 'utf-8')

    // Optionally override initial password hash if SEED_INITIAL_PASSWORD is provided in environment
    const customPassword = process.env.SEED_INITIAL_PASSWORD?.trim()
    if (customPassword) {
      const freshHash = hashPassword(customPassword)
      sql = sql.replace(/scrypt\$[a-f0-9]+\$[a-f0-9]+/g, freshHash)
    }

    await client.query(sql)
    console.log('Full organization, employees, roles, credentials, and operational DB records seeded successfully.')
  } catch (error) {
    console.error('Organization seed failed:', error)
    process.exit(1)
  } finally {
    await client.end()
  }
}

seedFullOrganization()
