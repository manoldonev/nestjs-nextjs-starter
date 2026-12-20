import { envSchema } from './envValidation';

const productionEnv = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgres://app:secret@db.example.com/app?sslmode=require',
  ORIGIN_VERIFY_SECRET: 'x'.repeat(32),
  CORS_ORIGINS: 'https://app.example.com',
};

describe('envSchema', () => {
  it('fills local defaults outside production', () => {
    const env = envSchema.parse({});
    expect(env.NODE_ENV).toBe('development');
    expect(env.DATABASE_URL).toContain('localhost');
    expect(env.CORS_ORIGINS).toBe('http://localhost:3001');
    expect(env.ENABLE_SWAGGER).toBe(false);
  });

  it('accepts a complete production env', () => {
    expect(envSchema.safeParse(productionEnv).success).toBe(true);
  });

  it.each(['DATABASE_URL', 'ORIGIN_VERIFY_SECRET', 'CORS_ORIGINS'])(
    'requires %s in production',
    (key) => {
      const result = envSchema.safeParse({
        ...productionEnv,
        [key]: undefined,
      });
      expect(result.success).toBe(false);
      expect(result.error?.issues.map((i) => i.path[0])).toContain(key);
    }
  );

  it('rejects a short origin secret in production', () => {
    const result = envSchema.safeParse({
      ...productionEnv,
      ORIGIN_VERIFY_SECRET: 'short',
    });
    expect(result.success).toBe(false);
  });

  it('rejects wildcard CORS origins in production', () => {
    const result = envSchema.safeParse({
      ...productionEnv,
      CORS_ORIGINS: 'https://app.example.com, *',
    });
    expect(result.success).toBe(false);
  });
});
