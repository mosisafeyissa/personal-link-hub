import { Pool } from 'pg';

const CREATE_USERS_SQL = `
CREATE SCHEMA IF NOT EXISTS auth;

CREATE TABLE IF NOT EXISTS auth.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'editor')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

/**
 * Runs startup SQL migrations so the auth schema and users table exist
 * before the service accepts requests.
 */
export async function runMigrations(db: Pool): Promise<void> {
  await db.query(CREATE_USERS_SQL);
}
