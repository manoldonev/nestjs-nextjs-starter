---
paths:
  - 'packages/db/**'
---

# Database (Drizzle + Postgres)

- The schema lives in `src/schema.ts`. After changing it, run `yarn db:generate` and commit the generated SQL in `migrations/`. Never edit a migration that has been applied anywhere.
- Tables are plural snake_case, columns snake_case, the primary key is `id` (UUID), a foreign key is `<table>_id`.
- Migrations run with the owner role from the deploy workflow; the API connects as a least-privilege role that cannot change the schema (`docs/deploy/setup.md`, step 3).
