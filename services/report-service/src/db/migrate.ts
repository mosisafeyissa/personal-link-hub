import { Pool } from 'pg';

const CREATE_REPORT_SCHEMA_SQL = `
CREATE SCHEMA IF NOT EXISTS report;

CREATE TABLE IF NOT EXISTS report.clicks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id UUID NOT NULL,
  link_label TEXT NOT NULL,
  clicked_at TIMESTAMPTZ NOT NULL,
  country TEXT NOT NULL,
  device TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_report_clicks_clicked_at
  ON report.clicks (clicked_at);
`;

export async function runMigrations(db: Pool): Promise<void> {
  await db.query(CREATE_REPORT_SCHEMA_SQL);
}
