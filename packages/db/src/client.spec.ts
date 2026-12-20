import { buildPoolConfig } from './client';

const base = 'postgres://u:p@db.example.com:5432/app';

describe('buildPoolConfig', () => {
  it('requires verified TLS in production', () => {
    const config = buildPoolConfig(base, 'production');
    expect(config.ssl).toEqual({ rejectUnauthorized: true });
  });

  it('strips sslmode so the URL cannot weaken the TLS setting', () => {
    const config = buildPoolConfig(
      `${base}?sslmode=require&channel_binding=require`,
      'production'
    );
    expect(config.connectionString).toBe(`${base}?channel_binding=require`);
    expect(config.ssl).toEqual({ rejectUnauthorized: true });
  });

  it.each(['disable', 'allow', 'prefer'])(
    'rejects sslmode=%s in production',
    (mode) => {
      expect(() =>
        buildPoolConfig(`${base}?sslmode=${mode}`, 'production')
      ).toThrow(/requires verified TLS/);
    }
  );

  it('connects without TLS locally unless the URL asks for it', () => {
    expect(buildPoolConfig(base, 'development').ssl).toBe(false);
    expect(
      buildPoolConfig(`${base}?sslmode=require`, 'development').ssl
    ).toEqual({ rejectUnauthorized: true });
  });
});
