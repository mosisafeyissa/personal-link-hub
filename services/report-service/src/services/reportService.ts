import { AppError } from '../errors/appError';
import { ClickRepository } from '../repositories/clickRepository';
import { ClickRecord, GroupBy, ReportFilters, ReportResult } from '../types/report';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_GROUP_BY = new Set<GroupBy>(['day', 'link', 'country', 'device']);

function parseDateFilter(value: unknown, bound: 'start' | 'end', fieldName: string): string | undefined {
  if (value === undefined || value === '') return undefined;
  if (typeof value !== 'string') {
    throw new AppError('VALIDATION_ERROR', 400, `${fieldName} must be an ISO date string`);
  }

  const normalized = DATE_ONLY_REGEX.test(value)
    ? `${value}${bound === 'start' ? 'T00:00:00.000Z' : 'T23:59:59.999Z'}`
    : value;

  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError('VALIDATION_ERROR', 400, `${fieldName} is not a valid ISO date`);
  }

  return parsed.toISOString();
}

export class ReportService {
  constructor(private readonly repo: ClickRepository) {}

  async recordClick(body: unknown): Promise<ClickRecord> {
    if (!body || typeof body !== 'object') {
      throw new AppError('VALIDATION_ERROR', 400, 'Request body must be a JSON object');
    }

    const { linkId, linkLabel, clickedAt, country, device } = body as Record<string, unknown>;

    if (typeof linkId !== 'string' || !UUID_REGEX.test(linkId)) {
      throw new AppError('VALIDATION_ERROR', 400, 'linkId must be a valid UUID');
    }
    if (typeof linkLabel !== 'string' || linkLabel.trim().length === 0) {
      throw new AppError('VALIDATION_ERROR', 400, 'linkLabel is required');
    }
    if (typeof clickedAt !== 'string') {
      throw new AppError('VALIDATION_ERROR', 400, 'clickedAt must be an ISO timestamp');
    }
    const parsedDate = new Date(clickedAt);
    if (Number.isNaN(parsedDate.getTime())) {
      throw new AppError('VALIDATION_ERROR', 400, 'clickedAt is not a valid ISO timestamp');
    }

    if (country !== undefined && typeof country !== 'string') {
      throw new AppError('VALIDATION_ERROR', 400, 'country must be a string');
    }
    if (typeof device !== 'string' || device.trim().length === 0) {
      throw new AppError('VALIDATION_ERROR', 400, 'device is required');
    }

    const normalizedCountry =
      typeof country === 'string' && country.trim().length > 0 ? country.trim() : 'unknown';

    return this.repo.insert({
      linkId,
      linkLabel: linkLabel.trim(),
      clickedAt: parsedDate,
      country: normalizedCountry,
      device: device.trim(),
    });
  }

  async getReport(query: Record<string, unknown>): Promise<ReportResult> {
    const rawGroupBy = query.groupBy ?? 'day';
    if (typeof rawGroupBy !== 'string' || !VALID_GROUP_BY.has(rawGroupBy as GroupBy)) {
      throw new AppError(
        'VALIDATION_ERROR',
        400,
        'groupBy must be one of: day, link, country, device'
      );
    }
    const groupBy = rawGroupBy as GroupBy;

    const from = parseDateFilter(query.from, 'start', 'from');
    const to = parseDateFilter(query.to, 'end', 'to');

    if (from && to && new Date(from).getTime() > new Date(to).getTime()) {
      throw new AppError('VALIDATION_ERROR', 400, 'from must not be after to');
    }

    const linkId = typeof query.linkId === 'string' && query.linkId.trim() ? query.linkId.trim() : undefined;
    if (linkId && !UUID_REGEX.test(linkId)) {
      throw new AppError('VALIDATION_ERROR', 400, 'linkId must be a valid UUID');
    }

    const country = typeof query.country === 'string' && query.country.trim() ? query.country.trim() : undefined;
    const device = typeof query.device === 'string' && query.device.trim() ? query.device.trim() : undefined;

    const filters: ReportFilters = {
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      ...(linkId ? { linkId } : {}),
      ...(country ? { country } : {}),
      ...(device ? { device } : {}),
    };

    const rows = await this.repo.aggregate(filters, groupBy);
    const total = rows.reduce((sum, row) => sum + row.clicks, 0);

    return { groupBy, filters, rows, total };
  }
}
