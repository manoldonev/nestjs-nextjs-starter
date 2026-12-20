---
paths:
  - 'apps/web/**'
---

# Web (Next.js)

- Components are Server Components by default. Add `'use client'` only for event handlers, React state or effects, browser-only APIs, or a library that needs the client.
- Type every prop; no `any`.
- Give each route segment that fetches data a `loading.tsx` and an `error.tsx`.
- Call the API at `process.env.NEXT_PUBLIC_API_URL`. The API allows the web origin through `CORS_ORIGINS`; a new external origin also goes in the CSP `connect-src` in `next.config.ts`.
- `yarn workspace @starter/web build:vinext` builds the Cloudflare Workers version. Check new Next.js APIs against vinext's compatibility list (https://vinext.dev/compatibility). `yarn build` must stay green for the Vercel fallback.
- Use `next/image` for images and `next/link` for internal links. Use accessible markup: labels on inputs, alt text on images, real buttons for actions.
