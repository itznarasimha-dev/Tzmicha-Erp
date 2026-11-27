import crypto from 'crypto';

export interface PasswordPolicyResult {
  valid: boolean;
  errors: string[];
}

export const LOCKOUT_THRESHOLD = 5;
export const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes
export const STEP_UP_VALIDITY_MS = 15 * 60 * 1000; // 15 minutes

/**
 * Validates enterprise password complexity:
 * - Minimum 10 characters
 * - At least one uppercase letter
 * - At least one lowercase letter
 * - At least one number
 * - At least one special symbol
 */
export function validatePasswordComplexity(password: string): PasswordPolicyResult {
  const errors: string[] = [];
  if (!password || password.length < 10) {
    errors.push('Password must be at least 10 characters long');
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one digit');
  }
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }
  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Generates an RFC 6238 compatible TOTP Base32 secret
 */
export function generateTotpSecret(): string {
  const bytes = crypto.randomBytes(20);
  const base32Chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let secret = '';
  for (let i = 0; i < bytes.length; i++) {
    secret += base32Chars[bytes[i] % 32];
  }
  return secret;
}

/**
 * Generates 8 one-time alphanumeric emergency recovery codes
 */
export function generateRecoveryCodes(count: number = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const raw = crypto.randomBytes(5).toString('hex').toUpperCase();
    codes.push(`${raw.slice(0, 5)}-${raw.slice(5, 10)}`);
  }
  return codes;
}

/**
 * Computes standard RFC 6238 TOTP code for a secret and timestamp counter
 */
export function computeTotpCode(secret: string, counter: number): string {
  // Decode base32 secret
  const base32Chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of secret.toUpperCase()) {
    const val = base32Chars.indexOf(c);
    if (val === -1) continue;
    bits += val.toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.substring(i, i + 8), 2));
  }
  const key = Buffer.from(bytes);

  // Buffer counter (8 bytes big endian)
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigInt64BE(BigInt(counter), 0);

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const codeInt =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const code = (codeInt % 1_000_000).toString().padStart(6, '0');
  return code;
}

/**
 * Verifies a 6-digit TOTP code with +/- 1 time-step drift tolerance
 */
export function verifyTotp(secret: string, inputCode: string, timeMs: number = Date.now()): boolean {
  if (!secret || !inputCode || inputCode.length !== 6) return false;
  const currentStep = Math.floor(timeMs / 1000 / 30);
  for (const stepOffset of [-1, 0, 1]) {
    const expected = computeTotpCode(secret, currentStep + stepOffset);
    if (expected === inputCode) return true;
  }
  return false;
}

/**
 * Strips confidential/security fields from API outputs
 */
export function sanitizeUserOutput<T extends Record<string, any>>(userObj: T): Partial<T> {
  const sensitiveKeys = new Set([
    'password',
    'password_hash',
    'mfa_secret',
    'recovery_codes',
    'token_hash',
    'jwt_secret',
  ]);

  const sanitized: Record<string, any> = {};
  for (const [key, value] of Object.entries(userObj)) {
    if (sensitiveKeys.has(key.toLowerCase())) continue;
    if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
      sanitized[key] = sanitizeUserOutput(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized as Partial<T>;
}
