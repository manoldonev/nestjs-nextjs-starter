import { createDb } from './client';
import { notes } from './schema';

const DEFAULT_LOCAL_URL = 'postgres://starter:starter@localhost:5432/starter';

async function main() {
  const url = process.env.DATABASE_URL ?? DEFAULT_LOCAL_URL;
  const { db, pool } = createDb(url, process.env.NODE_ENV, { max: 1 });
  try {
    const existing = await db.$count(notes);
    if (existing > 0) {
      console.log(`Seed skipped: notes already has ${existing} rows`);
      return;
    }
    await db.insert(notes).values([
      { title: 'Hello', body: 'Your first note, created by the seed script.' },
      { title: 'Next step', body: 'Replace this table with your own schema.' },
    ]);
    console.log('Seed complete');
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
