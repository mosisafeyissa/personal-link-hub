export type GroupBy = 'day' | 'link' | 'country' | 'device';

export interface ClickEventInput {
  linkId: string;
  linkLabel: string;
  clickedAt: Date;
  country: string;
  device: string;
}

export interface ClickRecord extends ClickEventInput {
  id: string;
  createdAt: Date;
}

export interface ReportFilters {
  from?: string;
  to?: string;
  linkId?: string;
  country?: string;
  device?: string;
}

export interface ReportRow {
  key: string;
  label: string;
  clicks: number;
}

export interface ReportResult {
  groupBy: GroupBy;
  filters: ReportFilters;
  rows: ReportRow[];
  total: number;
}
