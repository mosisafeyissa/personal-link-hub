import { Pool } from 'pg';

// Error messages and connection objects can contain credentials.
export function safeErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error &&
      typeof error.code === 'string' && /^[A-Z0-9_]{1,32}$/.test(error.code)) {
    return error.code;
  }
  return 'UNKNOWN';
}

export function createPool(connectionString: string): Pool {
  const pool = new Pool({ connectionString });
  pool.on('error', (error) => {
    console.error('PostgreSQL idle connection failed', { code: safeErrorCode(error) });
  });
  return pool;
}
