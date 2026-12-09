import { NextFunction, Request, Response } from 'express';
import { allowedClientOrigins } from '../config/env';
import { AppError } from '../utils/apiError';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Defense-in-depth CSRF check for cookie-based authentication:
 * When a browser sends an Origin header on a state-changing request,
 * verify it matches one of the configured CLIENT_URL origins.
 */
export function verifyCsrfOrigin(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const origin = req.get('origin');
  if (!origin) {
    next();
    return;
  }

  if (!allowedClientOrigins.includes(origin)) {
    next(new AppError('Cross-origin request rejected', 403, 'CSRF_ORIGIN_MISMATCH'));
    return;
  }

  next();
}
