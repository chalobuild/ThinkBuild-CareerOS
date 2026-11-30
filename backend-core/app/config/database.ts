import { Pool } from 'pg';
import { Kysely, PostgresDialect } from 'kysely';

import type { PlatformDatabase, TenantDatabase } from '../database';
import { config } from '../config/config';

function createDatabaseConnection<DB>(
  connectionString: string
): Kysely<DB> {
  const pool = new Pool({
    connectionString,

    min: config.DB_POOL_MIN,

    max: config.DB_POOL_MAX,

    idleTimeoutMillis: config.DB_IDLE_TIMEOUT,

    connectionTimeoutMillis: config.DB_CONNECTION_TIMEOUT,
  });

  pool.on('error', (error) => {
    console.error('PostgreSQL pool error:', error);
  });

  return new Kysely<DB>({
    dialect: new PostgresDialect({
      pool,
    }),
  });
}

export const platformDb = createDatabaseConnection<PlatformDatabase>(
  config.PLATFORM_DATABASE_URL
);

export function createTenantDatabaseConnection(
  connectionString: string
): Kysely<TenantDatabase> {
  if (!connectionString.trim()) {
    throw new Error('A tenant database connection string is required');
  }

  return createDatabaseConnection<TenantDatabase>(connectionString);
}