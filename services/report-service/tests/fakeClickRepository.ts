import crypto from 'crypto';
import { ClickRepository } from '../src/repositories/clickRepository';
import { ClickEventInput, ClickRecord, GroupBy, ReportFilters, ReportRow } from '../src/types/report';

export class FakeClickRepository implements ClickRepository {
  private rows: ClickRecord[] = [];

  async insert(input: ClickEventInput): Promise<ClickRecord> {
    const record: ClickRecord = {
      id: crypto.randomUUID(),
      ...input,
      createdAt: new Date(),
    };
    this.rows.push(record);
    return record;
  }

  async aggregate(filters: ReportFilters, groupBy: GroupBy): Promise<ReportRow[]> {
    const filtered = this.rows.filter((row) => {
      if (filters.from && row.clickedAt.getTime() < new Date(filters.from).getTime()) return false;
      if (filters.to && row.clickedAt.getTime() > new Date(filters.to).getTime()) return false;
      if (filters.linkId && row.linkId !== filters.linkId) return false;
      if (filters.country && row.country !== filters.country) return false;
      if (filters.device && row.device !== filters.device) return false;
      return true;
    });

    const map = new Map<string, ReportRow>();
    for (const row of filtered) {
      let key: string;
      let label: string;
      switch (groupBy) {
        case 'day':
          key = row.clickedAt.toISOString().slice(0, 10);
          label = key;
          break;
        case 'link':
          key = row.linkId;
          label = row.linkLabel;
          break;
        case 'country':
          key = row.country;
          label = row.country;
          break;
        case 'device':
          key = row.device;
          label = row.device;
          break;
      }

      const existing = map.get(key);
      if (existing) {
        existing.clicks += 1;
      } else {
        map.set(key, { key, label, clicks: 1 });
      }
    }

    const result = Array.from(map.values());
    if (groupBy === 'day') {
      result.sort((a, b) => a.key.localeCompare(b.key));
    } else {
      result.sort((a, b) => b.clicks - a.clicks || a.label.localeCompare(b.label));
    }
    return result;
  }
}
