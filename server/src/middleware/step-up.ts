import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors.js';
import { STEP_UP_VALIDITY_MS } from '../lib/auth-security.js';

export function requireStepUpAuth(actionPurpose: string = 'sensitive_action') {
  return (req: Request, _res: Response, next: NextFunction) => {
    const auth = req.auth;
    if (!auth) {
      throw AppError.unauthorized();
    }

    // Check for step-up grant timestamp on request or header
    const stepUpHeader = req.headers['x-step-up-grant'];
    const stepUpTimestamp = (req as any).stepUpAt ? new Date((req as any).stepUpAt).getTime() : 0;
    const now = Date.now();

    const isHeaderValid = Boolean(stepUpHeader && stepUpHeader === 'verified');
    const isTimestampValid = stepUpTimestamp > 0 && now - stepUpTimestamp < STEP_UP_VALIDITY_MS;

    if (!isHeaderValid && !isTimestampValid) {
      throw new AppError(
        403,
        'step_up_required',
        `Step-up re-authentication required for ${actionPurpose}. Please confirm your credentials.`,
      );
    }

    next();
  };
}
