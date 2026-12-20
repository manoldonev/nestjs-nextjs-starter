import { createHash, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export const ORIGIN_VERIFY_HEADER = 'x-origin-verify';

// Render's health checker calls the origin directly, so it can never carry the
// header Cloudflare adds. The liveness probe returns a constant and touches no data.
export const ORIGIN_LOCK_EXEMPT_PATHS: readonly string[] = ['/api/health/live'];

export interface OriginLockOptions {
  enabled: boolean;
  secret?: string;
  exemptPaths?: readonly string[];
}

const digest = (value: string) => createHash('sha256').update(value).digest();

export function createOriginLock({
  enabled,
  secret,
  exemptPaths = ORIGIN_LOCK_EXEMPT_PATHS,
}: OriginLockOptions) {
  if (enabled && !secret) {
    throw new Error('Origin lock is enabled but ORIGIN_VERIFY_SECRET is empty');
  }
  const expected = secret ? digest(secret) : undefined;

  return (req: Request, res: Response, next: NextFunction) => {
    if (!enabled || exemptPaths.includes(req.path)) {
      next();
      return;
    }
    const provided = req.headers[ORIGIN_VERIFY_HEADER];
    if (
      typeof provided === 'string' &&
      expected &&
      timingSafeEqual(digest(provided), expected)
    ) {
      next();
      return;
    }
    res.status(403).json({ statusCode: 403, message: 'Forbidden' });
  };
}
