import type { Request, Response } from 'express';
import { createOriginLock } from './origin-lock.middleware';

const secret = 's'.repeat(32);

function run(
  lock: ReturnType<typeof createOriginLock>,
  path: string,
  headers: Record<string, string> = {}
) {
  const req = { path, headers } as unknown as Request;
  const res = {
    statusCode: 200,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json: jest.fn(),
  };
  const next = jest.fn();
  lock(req, res as unknown as Response, next);
  return { next, status: res.statusCode };
}

describe('createOriginLock', () => {
  const lock = createOriginLock({ enabled: true, secret });

  it('passes requests that carry the shared secret', () => {
    const { next } = run(lock, '/api/health', { 'x-origin-verify': secret });
    expect(next).toHaveBeenCalled();
  });

  it('refuses requests without the header', () => {
    const { next, status } = run(lock, '/api/health');
    expect(next).not.toHaveBeenCalled();
    expect(status).toBe(403);
  });

  it('refuses requests with a wrong header', () => {
    const { next, status } = run(lock, '/api/notes', {
      'x-origin-verify': 'wrong',
    });
    expect(next).not.toHaveBeenCalled();
    expect(status).toBe(403);
  });

  it('lets the liveness probe through without the header', () => {
    expect(run(lock, '/api/health/live').next).toHaveBeenCalled();
  });

  it('does nothing when disabled', () => {
    const open = createOriginLock({ enabled: false });
    expect(run(open, '/api/notes').next).toHaveBeenCalled();
  });

  it('fails fast when enabled without a secret', () => {
    expect(() => createOriginLock({ enabled: true })).toThrow();
  });
});
