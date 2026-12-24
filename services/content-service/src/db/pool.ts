import { Pool } from 'pg';

/**
 * Creates a PostgreSQL connection pool using DATABASE_URL from the environment.
 * Throws early if DATABASE_URL is missing so configuration mistakes are caught on startup.
 */
export function createPool(connectionString = process.env.DATABASE_URL): Pool {
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is required');
  }

  return new Pool({ connectionString });
}
