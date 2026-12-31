import { registerAs } from '@nestjs/config';
import { getEnvVar } from './config.helpers';
import { parseOrigins } from './envValidation';

export const appConfigLoader = registerAs('app', () => {
  return {
    get appName() {
      return getEnvVar('APP_NAME', 'starter-api');
    },

    get nodeEnv() {
      return getEnvVar('NODE_ENV', 'development');
    },

    get isProduction() {
      return this.nodeEnv === 'production';
    },

    /** Render sets it: https://render.com/docs/environment-variables */
    get commit() {
      return getEnvVar('RENDER_GIT_COMMIT');
    },

    get port() {
      return getEnvVar('PORT', 3000);
    },

    get webUrl() {
      return getEnvVar('WEB_URL', 'http://localhost:3001');
    },

    get corsOrigins(): string[] {
      return parseOrigins(getEnvVar('CORS_ORIGINS', this.webUrl));
    },

    get databaseUrl() {
      return getEnvVar(
        'DATABASE_URL',
        'postgres://starter:starter@localhost:5432/starter'
      );
    },

    get originVerifySecret() {
      return getEnvVar('ORIGIN_VERIFY_SECRET');
    },

    get swaggerEnabled() {
      return !this.isProduction || getEnvVar('ENABLE_SWAGGER', false);
    },

    get throttle() {
      return {
        ttlMs: getEnvVar('THROTTLE_TTL_MS', 60_000),
        limit: getEnvVar('THROTTLE_LIMIT', 100),
      };
    },
  };
});
