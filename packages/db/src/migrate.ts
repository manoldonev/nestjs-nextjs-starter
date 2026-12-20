import path from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { createDb } from './client';

const DEFAULT_LOCAL_URL = 'postgres://starter:starter@localhost:5432/starter';

async function main() {
  const url =
    process.env.DATABASE_URL ??
    (process.env.NODE_ENV === 'production' ? undefined : DEFAULT_LOCAL_URL);
  if (!url) {
    throw new Error('DATABASE_URL is not set');
  }
  const { db, pool } = createDb(url, process.env.NODE_ENV, { max: 1 });
  try {
    await migrate(db, {
      migrationsFolder: path.join(__dirname, '..', 'migrations'),
    });
    console.log('Migrations applied');
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
