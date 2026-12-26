import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';

const SECRET = 's'.repeat(32);
const ALLOWED_ORIGIN = 'https://app.example.com';

const LOCAL_ENV = {
  NODE_ENV: 'development',
  CORS_ORIGINS: ALLOWED_ORIGIN,
  // No test reaches the database: the pool connects on its first query.
  DATABASE_URL: 'postgres://app:secret@127.0.0.1:1/app',
};
const PRODUCTION_ENV = {
  ...LOCAL_ENV,
  NODE_ENV: 'production',
  ORIGIN_VERIFY_SECRET: SECRET,
};

// The whole app, started once for each environment: here only what exists when
// the parts are in place together. The branches of the origin lock and the rules
// of the env have specs of their own; the headers, CORS and the docs do not.
describe('applyAppSecurity', () => {
  const originalEnv = process.env;
  const originalCwd = process.cwd();
  let rootDir: string;
  let app: INestApplication | undefined;
  let baseUrl: string;

  // AppConfigModule looks for env files in the working directory and two levels
  // up, so the specs run in a directory that has none of the developer's files.
  // It reads the env when app.module is loaded, so each start sets the env first
  // and then loads a fresh copy of the modules.
  async function boot(env: Record<string, string>): Promise<void> {
    rootDir = mkdtempSync(join(tmpdir(), 'app-security-'));
    const workDir = join(rootDir, 'apps', 'api');
    mkdirSync(workDir, { recursive: true });
    process.chdir(workDir);
    process.env = { ...env };
    jest.resetModules();
    // Not import(): it stays a real ES import, which has a module cache of its own.
    const { Test } =
      jest.requireActual<typeof import('@nestjs/testing')>('@nestjs/testing');
    const { AppModule } =
      jest.requireActual<typeof import('../app.module')>('../app.module');
    const { applyAppSecurity } =
      jest.requireActual<typeof import('./app-security')>('./app-security');

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    applyAppSecurity(app);
    await app.listen(0, '127.0.0.1');
    const { port } = (app.getHttpServer() as Server).address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  }

  async function shutDown(): Promise<void> {
    await app?.close();
    app = undefined;
    process.env = originalEnv;
    process.chdir(originalCwd);
    rmSync(rootDir, { recursive: true });
  }

  function get(
    path: string,
    headers: Record<string, string> = {}
  ): Promise<Response> {
    return fetch(`${baseUrl}${path}`, { headers });
  }

  // A start takes under 1 s, but the first one also compiles the app: that took
  // over 5 s without a cache on a busy machine.
  const START_TIMEOUT_MS = 30_000;

  describe('outside production', () => {
    beforeAll(() => boot(LOCAL_ENV), START_TIMEOUT_MS);
    afterAll(shutDown);

    it('sends the strict policy on an API route, and a policy of its own on the docs', async () => {
      const api = await get('/api/health/live');
      const docs = await get('/api/docs');

      expect(api.headers.get('content-security-policy')).toMatch(
        /^default-src 'none';.*frame-ancestors 'none'/
      );
      expect(docs.status).toBe(200);
      expect(docs.headers.get('content-security-policy')).toMatch(
        /^default-src 'self';.*frame-ancestors 'none'.*style-src 'self' 'unsafe-inline'/
      );
    });

    it('allows an origin of CORS_ORIGINS with credentials, and no other', async () => {
      const allowed = await get('/api/health/live', { origin: ALLOWED_ORIGIN });
      const other = await get('/api/health/live', {
        origin: 'https://evil.example.com',
      });

      expect(allowed.headers.get('access-control-allow-origin')).toBe(
        ALLOWED_ORIGIN
      );
      expect(allowed.headers.get('access-control-allow-credentials')).toBe(
        'true'
      );
      expect(other.headers.has('access-control-allow-origin')).toBe(false);
    });

    it('answers 400 to an unknown field', async () => {
      const response = await fetch(`${baseUrl}/api/notes`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: 'A note', bogus: 1 }),
      });

      expect(response.status).toBe(400);
    });
  });

  describe('in production', () => {
    beforeAll(() => boot(PRODUCTION_ENV), START_TIMEOUT_MS);
    afterAll(shutDown);

    it('refuses a request that did not come through Cloudflare', async () => {
      const direct = await get('/api');
      const throughCloudflare = await get('/api', {
        'x-origin-verify': SECRET,
      });

      expect(direct.status).toBe(403);
      expect(throughCloudflare.status).toBe(200);
    });

    it('serves no docs by default', async () => {
      const response = await get('/api/docs', { 'x-origin-verify': SECRET });

      expect(response.status).toBe(404);
    });
  });

  describe('in production with the docs enabled', () => {
    beforeAll(
      () => boot({ ...PRODUCTION_ENV, ENABLE_SWAGGER: 'true' }),
      START_TIMEOUT_MS
    );
    afterAll(shutDown);

    // Fails when the lock is registered after the docs: Swagger then answers
    // first.
    it('refuses the docs to a request that did not come through Cloudflare', async () => {
      const direct = await get('/api/docs');
      const throughCloudflare = await get('/api/docs', {
        'x-origin-verify': SECRET,
      });

      expect(direct.status).toBe(403);
      expect(throughCloudflare.status).toBe(200);
    });
  });
});
