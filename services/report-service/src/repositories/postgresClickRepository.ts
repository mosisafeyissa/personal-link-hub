import { Pool } from 'pg';
import { ClickRepository } from './clickRepository';
import { ClickEventInput, ClickRecord, GroupBy, ReportFilters, ReportRow } from '../types/report';

interface ClickDbRow {
  id: string;
  link_id: string;
  link_label: string;
  clicked_at: Date;
  country: string;
  device: string;
  created_at: Date;
}

export class PostgresClickRepository implements ClickRepository {
  constructor(private readonly db: Pool) {}

  async insert(input: ClickEventInput): Promise<ClickRecord> {
    const result = await this.db.query<ClickDbRow>(
      `INSERT INTO report.clicks (link_id, link_label, clicked_at, country, device)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, link_id, link_label, clicked_at, country, device, created_at`,
      [input.linkId, input.linkLabel, input.clickedAt, input.country, input.device]
    );
    const row = result.rows[0];
    return {
      id: row.id,
      linkId: row.link_id,
      linkLabel: row.link_label,
      clickedAt: row.clicked_at,
      country: row.country,
      device: row.device,
      createdAt: row.created_at,
    };
  }

  async aggregate(filters: ReportFilters, groupBy: GroupBy): Promise<ReportRow[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.from) {
      params.push(filters.from);
      conditions.push(`clicked_at >= $${params.length}`);
    }
    if (filters.to) {
      params.push(filters.to);
      conditions.push(`clicked_at <= $${params.length}`);
    }
    if (filters.linkId) {
      params.push(filters.linkId);
      conditions.push(`link_id = $${params.length}`);
    }
    if (filters.country) {
      params.push(filters.country);
      conditions.push(`country = $${params.length}`);
    }
    if (filters.device) {
      params.push(filters.device);
      conditions.push(`device = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    let keyExpr: string;
    let labelExpr: string;
    let orderBy: string;

    switch (groupBy) {
      case 'day':
        keyExpr = "TO_CHAR(clicked_at AT TIME ZONE 'UTC', 'YYYY-MM-DD')";
        labelExpr = keyExpr;
        orderBy = 'key ASC';
        break;
      case 'link':
        keyExpr = 'link_id::text';
        labelExpr = 'MAX(link_label)';
        orderBy = 'clicks DESC, label ASC';
        break;
      case 'country':
        keyExpr = 'country';
        labelExpr = 'country';
        orderBy = 'clicks DESC, key ASC';
        break;
      case 'device':
        keyExpr = 'device';
        labelExpr = 'device';
        orderBy = 'clicks DESC, key ASC';
        break;
    }

    const sql = `
      SELECT ${keyExpr} AS key, ${labelExpr} AS label, COUNT(*)::int AS clicks
      FROM report.clicks
      ${whereClause}
      GROUP BY ${keyExpr}
      ORDER BY ${orderBy}
    `;

    const result = await this.db.query<ReportRow>(sql, params);
    return result.rows;
  }
}
