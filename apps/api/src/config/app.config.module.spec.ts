import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AppConfigService } from './app.config.service';

const PRODUCTION_ENV = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgres://app:secret@db.example.com/app',
  ORIGIN_VERIFY_SECRET: 's'.repeat(32),
  CORS_ORIGINS: 'https://app.example.com',
};

describe('AppConfigModule', () => {
  const originalEnv = process.env;
  const originalCwd = process.cwd();
  let rootDir: string;

  // AppConfigModule looks for env files in the working directory and two levels
  // up, so the specs run in a directory that has none of the developer's files.
  beforeEach(() => {
    rootDir = mkdtempSync(join(tmpdir(), 'app-config-'));
    const workDir = join(rootDir, 'apps', 'api');
    mkdirSync(workDir, { recursive: true });
    process.chdir(workDir);
  });

  afterEach(() => {
    process.chdir(originalCwd);
    rmSync(rootDir, { recursive: true });
    process.env = originalEnv;
  });

  // ConfigModule.forRoot() validates the env when the module file is loaded, so
  // each case sets the env first and then loads a fresh copy.
  async function load(env: Record<string, string>): Promise<AppConfigService> {
    process.env = { ...env };
    jest.resetModules();
    // Not import(): it stays a real ES import, which has a module cache of its own.
    const { Test } =
      jest.requireActual<typeof import('@nestjs/testing')>('@nestjs/testing');
    const { AppConfigModule } = jest.requireActual<
      typeof import('./app.config.module')
    >('./app.config.module');
    const { AppConfigServiceKey } = jest.requireActual<
      typeof import('./app.config.service')
    >('./app.config.service');
    const moduleRef = await Test.createTestingModule({
      imports: [AppConfigModule],
    }).compile();
    const config = moduleRef.get<AppConfigService>(AppConfigServiceKey, {
      strict: false,
    });
    await moduleRef.close();
    return config;
  }

  it('gives the values of an env file to the app', async () => {
    writeFileSync(
      '.env',
      [
        ...Object.entries(PRODUCTION_ENV).map(
          ([key, value]) => `${key}=${value}`
        ),
        'PORT=4555',
        'THROTTLE_LIMIT=7',
      ].join('\n')
    );

    const config = await load({});

    expect(config.isProduction).toBe(true);
    expect(config.port).toBe(4555);
    expect(config.databaseUrl).toBe(PRODUCTION_ENV.DATABASE_URL);
    expect(config.originVerifySecret).toBe(PRODUCTION_ENV.ORIGIN_VERIFY_SECRET);
    expect(config.corsOrigins).toEqual([PRODUCTION_ENV.CORS_ORIGINS]);
    expect(config.throttle.limit).toBe(7);
  });

  it('prefers the environment over .env.local, and .env.local over .env', async () => {
    writeFileSync('.env', 'PORT=4555\nAPP_NAME=from-env\n');
    writeFileSync('.env.local', 'PORT=4556\nAPP_NAME=from-env-local\n');

    const config = await load({ PORT: '4557' });

    expect(config.port).toBe(4557);
    expect(config.appName).toBe('from-env-local');
  });

  it('writes only the values of the env file to process.env, as written', async () => {
    writeFileSync('.env', 'THROTTLE_LIMIT=007\n');

    await load({});

    expect(process.env).toEqual({ THROTTLE_LIMIT: '007' });
  });

  it('refuses a bad value in an env file', async () => {
    writeFileSync('.env', 'PORT=none\n');

    await expect(load({ NODE_ENV: 'development' })).rejects.toThrow(
      'Validation failed: PORT: '
    );
  });
});
