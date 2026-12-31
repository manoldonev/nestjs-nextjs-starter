import { z } from 'zod';

const LOCAL_DATABASE_URL = 'postgres://starter:starter@localhost:5432/starter';

const booleanString = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'production', 'test'])
      .default('development'),
    APP_NAME: z.string().default('starter-api'),
    RENDER_GIT_COMMIT: z.string().optional(),
    PORT: z.coerce.number().int().positive().default(3000),
    WEB_URL: z.url().default('http://localhost:3001'),
    CORS_ORIGINS: z.string().optional(),
    DATABASE_URL: z.string().optional(),
    ORIGIN_VERIFY_SECRET: z.string().optional(),
    ENABLE_SWAGGER: booleanString,
    THROTTLE_TTL_MS: z.coerce.number().int().positive().default(60_000),
    THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') {
      return;
    }
    if (!env.DATABASE_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['DATABASE_URL'],
        message: 'is required in production',
      });
    }
    if (!env.ORIGIN_VERIFY_SECRET || env.ORIGIN_VERIFY_SECRET.length < 32) {
      ctx.addIssue({
        code: 'custom',
        path: ['ORIGIN_VERIFY_SECRET'],
        message: 'must be at least 32 characters in production',
      });
    }
    const origins = parseOrigins(env.CORS_ORIGINS);
    if (origins.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['CORS_ORIGINS'],
        message: 'is required in production',
      });
    }
    if (origins.some((origin) => origin.includes('*'))) {
      ctx.addIssue({
        code: 'custom',
        path: ['CORS_ORIGINS'],
        message: 'must not contain a wildcard in production',
      });
    }
  })
  .transform((env) => ({
    ...env,
    DATABASE_URL: env.DATABASE_URL ?? LOCAL_DATABASE_URL,
    CORS_ORIGINS: env.CORS_ORIGINS ?? env.WEB_URL,
  }));

export type Env = z.output<typeof envSchema>;

export function parseOrigins(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

// AppConfigModule runs validate() at boot; a bad env throws and stops the boot.
export const validationSchema = {
  validate: (config: Record<string, unknown>) => {
    const result = envSchema.safeParse(config);
    if (result.success) {
      return result.data;
    }
    const errorMessages = result.error.issues.map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join('.') : 'root';
      return `${path}: ${issue.message}`;
    });
    throw new Error(`Validation failed: ${errorMessages.join(', ')}`);
  },
};
