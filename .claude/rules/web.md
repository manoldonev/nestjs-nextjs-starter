---
paths:
  - 'apps/web/**'
---

# Web (Next.js)

- Components are Server Components by default. Add `'use client'` only for event handlers, React state or effects, browser-only APIs, or a library that needs the client.
- Type every prop; no `any`.
- Give each route segment that fetches data a `loading.tsx` and an `error.tsx`.
- Call the API at `process.env.NEXT_PUBLIC_API_URL`. The API allows the web origin through `CORS_ORIGINS`; a new external origin also goes in the CSP `connect-src` in `next.config.ts`.
- The website runs on Vercel with a plain `next build`. A merge to `main` goes live by itself after a green CI (`DEPLOY.md`, step 10). A new variable of the website goes into Vercel too, and one that starts with `NEXT_PUBLIC_` is readable by everybody.
- Use `next/image` for images and `next/link` for internal links. Use accessible markup: labels on inputs, alt text on images, real buttons for actions.
