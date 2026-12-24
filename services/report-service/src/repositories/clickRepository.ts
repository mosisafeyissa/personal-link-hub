import { ClickEventInput, ClickRecord, GroupBy, ReportFilters, ReportRow } from '../types/report';

export interface ClickRepository {
  insert(input: ClickEventInput): Promise<ClickRecord>;
  aggregate(filters: ReportFilters, groupBy: GroupBy): Promise<ReportRow[]>;
}
