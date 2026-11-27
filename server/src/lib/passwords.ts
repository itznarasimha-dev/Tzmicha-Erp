import crypto from 'node:crypto'

const KEY_LEN = 64

/** Hash a user password with a random 16-byte salt using Node's built-in scrypt KDF. */
export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(plain, salt, KEY_LEN).toString('hex')
  return `scrypt$${salt}$${derived}`
}

/** Verify a candidate password against a stored `scrypt$<salt>$<hash>` digest in constant time. */
export function verifyPassword(plain: string, storedHash: string | null | undefined): boolean {
  if (!plain || !storedHash) return false
  const parts = storedHash.split('$')
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false
  const [, salt, hexDigest] = parts
  if (!salt || !hexDigest) return false
  const expected = Buffer.from(hexDigest, 'hex')
  const actual = crypto.scryptSync(plain, salt, expected.length)
  if (actual.length !== expected.length) return false
  return crypto.timingSafeEqual(actual, expected)
}
