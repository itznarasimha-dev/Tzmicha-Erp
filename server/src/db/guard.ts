/**
 * Database Safety Guard
 * 
 * Enforces strict project allowlist verification before any database migration,
 * seed, reset, or write operation can proceed.
 */

import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const ALLOWED_PROJECT_REFS = ['rajvoyfumzdkuqmrnjig'];
export const BLOCKED_PROJECT_REFS = ['gowhmdwzixxypjlkadeh'];

export interface DatabaseGuardInfo {
  projectRef: string;
  host: string;
  database: string;
  connectionString: string;
}

export function verifyDatabaseGuard(): DatabaseGuardInfo {
  let rawConnectionString = (process.env.DIRECT_URL || process.env.DATABASE_URL || '').trim();
  if (
    (rawConnectionString.startsWith('"') && rawConnectionString.endsWith('"')) ||
    (rawConnectionString.startsWith("'") && rawConnectionString.endsWith("'"))
  ) {
    rawConnectionString = rawConnectionString.slice(1, -1).trim();
  }

  if (!rawConnectionString) {
    console.error('❌ FATAL: No DATABASE_URL or DIRECT_URL defined in server/.env.');
    process.exit(1);
  }

  // Extract host and project ref from Supabase pooler / direct connection string
  // Format: postgresql://postgres.[project-ref]:[password]@[host]:[port]/[database]
  let projectRef = '';
  let host = '';
  let database = 'postgres';

  try {
    const url = new URL(rawConnectionString.replace(/sslmode=[^&]+(&|$)/g, ''));
    host = url.hostname;
    database = url.pathname.replace(/^\//, '') || 'postgres';

    const username = decodeURIComponent(url.username || '');
    if (username.startsWith('postgres.')) {
      projectRef = username.replace('postgres.', '');
    } else if (url.hostname.includes('.supabase.')) {
      projectRef = url.hostname.split('.')[0];
    } else {
      // Fallback check against SUPABASE_URL
      const supabaseUrl = process.env.SUPABASE_URL || '';
      const match = supabaseUrl.match(/https:\/\/([^.]+)\.supabase\.co/);
      if (match) {
        projectRef = match[1];
      }
    }
  } catch (err) {
    console.error('❌ FATAL: Failed to parse database connection URL:', err);
    process.exit(1);
  }

  // 1. Check against blocked list (Codebase A)
  if (BLOCKED_PROJECT_REFS.includes(projectRef)) {
    console.error('\n🚨 CRITICAL SECURITY ALERT: ATTEMPT TO CONNECT TO CODEBASE A PROJECT!');
    console.error(`Project Ref '${projectRef}' is OFF LIMITS. Execution permanently halted.\n`);
    process.exit(1);
  }

  // 2. Check against allowed list (Codebase B Mumbai)
  if (!ALLOWED_PROJECT_REFS.includes(projectRef)) {
    console.error('\n❌ DATABASE ACCESS REFUSED: PROJECT REF NOT ON ALLOWLIST!');
    console.error(`Detected Project Ref: '${projectRef}'`);
    console.error(`Allowed Project Refs:  [${ALLOWED_PROJECT_REFS.join(', ')}]`);
    console.error('Stopping immediately to prevent accidental mutations.\n');
    process.exit(1);
  }

  console.log('============================================================');
  console.log('🔒 DATABASE SAFETY GUARD VERIFIED');
  console.log(`Project Ref: ${projectRef} [VERIFIED ALLOWED]`);
  console.log(`Host:        ${host}`);
  console.log(`Database:    ${database}`);
  console.log(`Target:      Codebase B (Tzmicha ERP)`);
  console.log('Codebase A:  gowhmdwzixxypjlkadeh [OFF LIMITS - BLOCKED]');
  console.log('============================================================\n');

  const connectionString = rawConnectionString.replace(/([?&])sslmode=[^&]+(&|$)/g, '$1').replace(/[?&]$/, '');

  return {
    projectRef,
    host,
    database,
    connectionString,
  };
}
