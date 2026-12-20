import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema';

export type Database = NodePgDatabase<typeof schema>;

export interface DbHandle {
  db: Database;
  pool: Pool;
}

export function buildPoolConfig(
  databaseUrl: string,
  nodeEnv: string | undefined
): PoolConfig {
  const url = new URL(databaseUrl);
  const sslmode = url.searchParams.get('sslmode');
  // pg lets sslmode in the URL override the ssl option, so the URL is stripped
  // and TLS is decided here, in one place.
  url.searchParams.delete('sslmode');

  if (nodeEnv === 'production') {
    if (sslmode === 'disable' || sslmode === 'allow' || sslmode === 'prefer') {
      throw new Error(
        `DATABASE_URL sets sslmode=${sslmode}; production requires verified TLS`
      );
    }
    return {
      connectionString: url.toString(),
      ssl: { rejectUnauthorized: true },
    };
  }

  const wantsTls =
    sslmode !== null && !['disable', 'allow', 'prefer'].includes(sslmode);
  return {
    connectionString: url.toString(),
    ssl: wantsTls ? { rejectUnauthorized: true } : false,
  };
}

export function createDb(
  databaseUrl: string,
  nodeEnv: string | undefined = process.env.NODE_ENV,
  poolOptions: Omit<PoolConfig, 'connectionString' | 'ssl'> = {}
): DbHandle {
  const pool = new Pool({
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ...poolOptions,
    ...buildPoolConfig(databaseUrl, nodeEnv),
  });
  return { db: drizzle(pool, { schema }), pool };
}
