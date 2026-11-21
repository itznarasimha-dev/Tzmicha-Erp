import { describe, it, expect, vi } from 'vitest';
import express, { Request, Response } from 'express';
import request from 'supertest';
import {
  validatePasswordComplexity,
  generateTotpSecret,
  computeTotpCode,
  verifyTotp,
  generateRecoveryCodes,
  sanitizeUserOutput,
  LOCKOUT_THRESHOLD,
  LOCKOUT_DURATION_MS,
  STEP_UP_VALIDITY_MS,
} from './lib/auth-security.js';
import { requireStepUpAuth } from './middleware/step-up.js';
import { errorHandler } from './middleware/errors.js';
import type { AuthContext } from './middleware/auth.js';

describe('Phase 3: Auth & Security Engine', () => {
  describe('Password Complexity Policy', () => {
    it('rejects passwords shorter than 10 characters', () => {
      const res = validatePasswordComplexity('Short1!');
      expect(res.valid).toBe(false);
      expect(res.errors).toContain('Password must be at least 10 characters long');
    });

    it('rejects passwords missing required character classes', () => {
      const noUpper = validatePasswordComplexity('alllowercase123!');
      expect(noUpper.valid).toBe(false);
      expect(noUpper.errors).toContain('Password must contain at least one uppercase letter');

      const noDigit = validatePasswordComplexity('AllLettersNoDigit!');
      expect(noDigit.valid).toBe(false);
      expect(noDigit.errors).toContain('Password must contain at least one digit');

      const noSpecial = validatePasswordComplexity('OnlyLettersAndDigits123');
      expect(noSpecial.valid).toBe(false);
      expect(noSpecial.errors).toContain('Password must contain at least one special character');
    });

    it('accepts compliant enterprise passwords', () => {
      const strong = validatePasswordComplexity('TzmichaEnterprise#2026!');
      expect(strong.valid).toBe(true);
      expect(strong.errors).toHaveLength(0);
    });
  });

  describe('TOTP MFA & Recovery Codes', () => {
    it('generates valid 32-character base32 secrets and 8 recovery codes', () => {
      const secret = generateTotpSecret();
      expect(secret).toMatch(/^[A-Z2-7]{20,}$/);

      const recovery = generateRecoveryCodes(8);
      expect(recovery).toHaveLength(8);
      expect(recovery[0]).toMatch(/^[0-9A-F]{5}-[0-9A-F]{5}$/);
    });

    it('verifies TOTP code within valid time window', () => {
      const secret = generateTotpSecret();
      const currentCounter = Math.floor(Date.now() / 1000 / 30);
      const code = computeTotpCode(secret, currentCounter);

      expect(verifyTotp(secret, code)).toBe(true);
      expect(verifyTotp(secret, '000000')).toBe(false);
      expect(verifyTotp(secret, '12345')).toBe(false);
    });
  });

  describe('Secret Field Sanitization', () => {
    it('strips all sensitive credentials from user objects', () => {
      const rawUser = {
        id: 'user-001',
        name: 'Suresh Kumar',
        email: 'suresh@tzmicha.com',
        role: 'admin',
        password_hash: '$2b$12$eX4mPl3H4sh...',
        mfa_secret: 'JBSWY3DPEHPK3PXP',
        recovery_codes: ['ABCD-1234', 'EFGH-5678'],
        token_hash: 'tok_live_secret_hash',
        profile: {
          department: 'Executive',
          password: 'SecretClearTextPassword',
        },
      };

      const sanitized = sanitizeUserOutput(rawUser);
      expect(sanitized.id).toBe('user-001');
      expect(sanitized.name).toBe('Suresh Kumar');
      expect((sanitized as any).password_hash).toBeUndefined();
      expect((sanitized as any).mfa_secret).toBeUndefined();
      expect((sanitized as any).recovery_codes).toBeUndefined();
      expect((sanitized as any).token_hash).toBeUndefined();
      expect((sanitized as any).profile.password).toBeUndefined();
      expect((sanitized as any).profile.department).toBe('Executive');
    });
  });

  describe('Step-Up Re-Authentication Middleware', () => {
    const mockAuth: AuthContext = {
      authUserId: 'auth-123',
      orgId: 'org-456',
      userId: 'u-789',
      employeeCode: 'EMP-01',
      name: 'Admin User',
      email: 'admin@erp.local',
      role: 'admin',
      roleName: 'System Administrator',
      roleTier: 1,
      isAdmin: true,
      permissions: new Set(['admin.all']),
      hrEmployeeId: null,
      warehouseId: null,
      org: {
        id: 'org-456',
        name: 'Tzmicha Enterprise',
        legalName: null,
        currency: 'INR',
        timezone: 'Asia/Kolkata',
      },
    };

    const app = express();
    app.use(express.json());

    // Inject mock auth
    app.use((req, _res, next) => {
      req.auth = mockAuth;
      next();
    });

    app.post('/api/sensitive/admin-action', requireStepUpAuth('user offboarding'), (_req, res) => {
      res.json({ success: true, message: 'Action executed' });
    });
    app.use(errorHandler);

    it('blocks sensitive actions with 403 step_up_required when unverified', async () => {
      const res = await request(app).post('/api/sensitive/admin-action');
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('step_up_required');
      expect(res.body.error.message).toContain('Step-up re-authentication required');
    });

    it('allows sensitive actions when X-Step-Up-Grant header is verified', async () => {
      const res = await request(app)
        .post('/api/sensitive/admin-action')
        .set('X-Step-Up-Grant', 'verified');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
