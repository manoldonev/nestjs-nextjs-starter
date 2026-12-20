import { bindings, defineConfig, defineWorker } from 'cf/config';

const webDomain = process.env.WEB_DOMAIN;

export default defineConfig({
  worker: defineWorker({
    name: 'starter-web',
    entrypoint: 'vinext/server/fetch-handler',
    compatibilityDate: '2026-12-20',
    // With a custom domain set, the workers.dev URL is switched off so all
    // traffic passes through the zone's WAF and rate limiting.
    ...(webDomain ? { domains: [webDomain] } : {}),
    assets: {
      htmlHandling: 'none',
      notFoundHandling: 'none',
      runWorkerFirst: ['/*', '!/_next/static/*', '!/*/_next/static/*'],
    },
    env: {
      ASSETS: bindings.assets(),
    },
  }),
});
