import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Pool } from 'pg';

export async function runMigrations(pool: Pool): Promise<void> {
  const sql = await readFile(resolve(__dirname, '../../migrations/001_create_links.sql'), 'utf8');
  const client = await pool.connect();
  let discard = false;
  try {
    await client.query('BEGIN');
    // The same lock protects startup DDL and link mutations across replicas.
    await client.query('SELECT pg_advisory_xact_lock(42318, 1)');
    await client.query(sql);
    await client.query('COMMIT');
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch { discard = true; }
    throw error;
  } finally {
    client.release(discard);
  }
}
