import { Pool } from 'pg';

const CREATE_NOTIFICATION_SCHEMA_SQL = `
CREATE SCHEMA IF NOT EXISTS notification;

CREATE TABLE IF NOT EXISTS notification.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'sent', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notification_messages_email_created
  ON notification.messages (email, created_at);
`;

export async function runMigrations(db: Pool): Promise<void> {
  await db.query(CREATE_NOTIFICATION_SCHEMA_SQL);
}
