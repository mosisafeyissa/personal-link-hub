import ExcelJS from 'exceljs';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { TokenVerifier } from '../src/clients/authClient';
import { seed } from '../src/seed';
import { ReportService } from '../src/services/reportService';
import { FakeClickRepository } from './fakeClickRepository';

const INTERNAL_KEY = 'test-internal-key';
const LINK_1 = '11111111-1111-4111-8111-111111111111';
const LINK_2 = '22222222-2222-4222-8222-222222222222';

const fakeVerifier: TokenVerifier = {
  async verify(token: string) {
    if (token === 'admin-token') return { userId: '00000000-0000-0000-0000-000000000001', role: 'admin' };
    if (token === 'editor-token') return { userId: '00000000-0000-0000-0000-000000000002', role: 'editor' };
    throw new Error('Invalid token');
  },
};

function binaryParser(res: request.Response, callback: (err: Error | null, body: Buffer) => void) {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer) => chunks.push(chunk));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
}

describe('report-service', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    const repo = new FakeClickRepository();
    const reportService = new ReportService(repo);
    app = createApp({ reportService, verifier: fakeVerifier, internalKey: INTERNAL_KEY });
  });

  async function seedSampleClicks() {
    const events = [
      { linkId: LINK_1, linkLabel: 'GitHub', clickedAt: '2026-12-01T10:00:00Z', country: 'ET', device: 'desktop' },
      { linkId: LINK_1, linkLabel: 'GitHub', clickedAt: '2026-12-01T23:30:00Z', country: 'ET', device: 'mobile' },
      { linkId: LINK_2, linkLabel: 'LinkedIn', clickedAt: '2026-12-02T09:00:00Z', country: 'US', device: 'desktop' },
    ];
    for (const ev of events) {
      await request(app).post('/clicks').set('X-Internal-Key', INTERNAL_KEY).send(ev).expect(201);
    }
  }

  it('GET /health returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('POST /clicks stores a valid click', async () => {
    const res = await request(app)
      .post('/clicks')
      .set('X-Internal-Key', INTERNAL_KEY)
      .send({ linkId: LINK_1, linkLabel: 'GitHub', clickedAt: '2026-12-01T10:00:00Z', country: 'ET', device: 'desktop' })
      .expect(201);

    expect(res.body.linkId).toBe(LINK_1);
    expect(res.body.country).toBe('ET');
  });

  it('POST /clicks returns 401 for missing X-Internal-Key', async () => {
    await request(app)
      .post('/clicks')
      .send({ linkId: LINK_1, linkLabel: 'GitHub', clickedAt: '2026-12-01T10:00:00Z', device: 'desktop' })
      .expect(401);
  });

  it('POST /clicks returns 401 for wrong X-Internal-Key', async () => {
    await request(app)
      .post('/clicks')
      .set('X-Internal-Key', 'wrong-key')
      .send({ linkId: LINK_1, linkLabel: 'GitHub', clickedAt: '2026-12-01T10:00:00Z', device: 'desktop' })
      .expect(401);
  });

  it('POST /clicks returns 400 for invalid payload', async () => {
    await request(app)
      .post('/clicks')
      .set('X-Internal-Key', INTERNAL_KEY)
      .send({ linkId: 'not-a-uuid', linkLabel: '', clickedAt: 'bad', device: '' })
      .expect(400);
  });

  it('POST /clicks defaults missing country to unknown', async () => {
    const res = await request(app)
      .post('/clicks')
      .set('X-Internal-Key', INTERNAL_KEY)
      .send({ linkId: LINK_1, linkLabel: 'GitHub', clickedAt: '2026-12-01T10:00:00Z', device: 'desktop' })
      .expect(201);

    expect(res.body.country).toBe('unknown');
  });

  it('GET /reports/clicks groups by day sorted ascending and total equals sum of rows', async () => {
    await seedSampleClicks();
    const res = await request(app)
      .get('/reports/clicks?groupBy=day')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);

    expect(res.body.rows.map((r: { key: string }) => r.key)).toEqual(['2026-12-01', '2026-12-02']);
    const sum = res.body.rows.reduce((acc: number, r: { clicks: number }) => acc + r.clicks, 0);
    expect(res.body.total).toBe(sum);
    expect(res.body.total).toBe(3);
  });

  it('GET /reports/clicks groups by link sorted descending and total equals sum of rows', async () => {
    await seedSampleClicks();
    const res = await request(app)
      .get('/reports/clicks?groupBy=link')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);

    expect(res.body.rows.map((r: { label: string; clicks: number }) => [r.label, r.clicks])).toEqual([
      ['GitHub', 2],
      ['LinkedIn', 1],
    ]);
    const sum = res.body.rows.reduce((acc: number, r: { clicks: number }) => acc + r.clicks, 0);
    expect(res.body.total).toBe(sum);
  });

  it('GET /reports/clicks groups by country sorted descending and total equals sum of rows', async () => {
    await seedSampleClicks();
    const res = await request(app)
      .get('/reports/clicks?groupBy=country')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);

    expect(res.body.rows.map((r: { key: string; clicks: number }) => [r.key, r.clicks])).toEqual([
      ['ET', 2],
      ['US', 1],
    ]);
    const sum = res.body.rows.reduce((acc: number, r: { clicks: number }) => acc + r.clicks, 0);
    expect(res.body.total).toBe(sum);
  });

  it('GET /reports/clicks groups by device sorted descending and total equals sum of rows', async () => {
    await seedSampleClicks();
    const res = await request(app)
      .get('/reports/clicks?groupBy=device')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);

    expect(res.body.rows.map((r: { key: string; clicks: number }) => [r.key, r.clicks])).toEqual([
      ['desktop', 2],
      ['mobile', 1],
    ]);
    const sum = res.body.rows.reduce((acc: number, r: { clicks: number }) => acc + r.clicks, 0);
    expect(res.body.total).toBe(sum);
  });

  it('GET /reports/clicks filters by from, to (inclusive whole day), linkId, country, and device', async () => {
    await seedSampleClicks();

    // Date-only "to=2026-12-01" must include 2026-12-01T23:30:00Z
    const dateRange = await request(app)
      .get('/reports/clicks?from=2026-12-01&to=2026-12-01&groupBy=day')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);
    expect(dateRange.body.total).toBe(2);

    const byLink = await request(app)
      .get(`/reports/clicks?linkId=${LINK_2}&groupBy=link`)
      .set('Authorization', 'Bearer admin-token')
      .expect(200);
    expect(byLink.body.total).toBe(1);

    const byCountry = await request(app)
      .get('/reports/clicks?country=ET&groupBy=country')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);
    expect(byCountry.body.total).toBe(2);

    const byDevice = await request(app)
      .get('/reports/clicks?device=mobile&groupBy=device')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);
    expect(byDevice.body.total).toBe(1);
  });

  it('GET /reports/clicks returns empty rows and 0 total when no clicks match', async () => {
    await seedSampleClicks();
    const res = await request(app)
      .get('/reports/clicks?country=ZZ')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);

    expect(res.body.rows).toEqual([]);
    expect(res.body.total).toBe(0);
  });

  it('GET /reports/clicks returns 400 for reversed dates, unknown groupBy, or malformed date', async () => {
    await request(app)
      .get('/reports/clicks?from=2026-12-10&to=2026-12-01')
      .set('Authorization', 'Bearer admin-token')
      .expect(400);

    await request(app)
      .get('/reports/clicks?groupBy=invalid')
      .set('Authorization', 'Bearer admin-token')
      .expect(400);

    await request(app)
      .get('/reports/clicks?from=not-a-date')
      .set('Authorization', 'Bearer admin-token')
      .expect(400);
  });

  it('rejects editor (403) and missing token (401) on report and export', async () => {
    await request(app).get('/reports/clicks').expect(401);
    await request(app).get('/reports/clicks').set('Authorization', 'Bearer editor-token').expect(403);
    await request(app).get('/reports/clicks/export?format=xlsx').expect(401);
    await request(app).get('/reports/clicks/export?format=pdf').set('Authorization', 'Bearer editor-token').expect(403);
  });

  it('GET /reports/clicks/export returns 400 for unknown format', async () => {
    await request(app)
      .get('/reports/clicks/export?format=csv')
      .set('Authorization', 'Bearer admin-token')
      .expect(400);
  });

  it('GET /reports/clicks/export?format=xlsx returns valid Excel matching JSON report', async () => {
    await seedSampleClicks();
    const jsonRes = await request(app)
      .get('/reports/clicks?groupBy=link')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);

    const xlsxRes = await request(app)
      .get('/reports/clicks/export?groupBy=link&format=xlsx')
      .set('Authorization', 'Bearer admin-token')
      .buffer(true)
      .parse(binaryParser)
      .expect(200);

    expect(xlsxRes.headers['content-type']).toContain(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    expect(xlsxRes.headers['content-disposition']).toContain('attachment; filename="click-report-');
    expect((xlsxRes.body as Buffer).length).toBeGreaterThan(0);
    expect((xlsxRes.body as Buffer).subarray(0, 2).toString()).toBe('PK');

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsxRes.body as Buffer);
    const sheet = wb.getWorksheet('Click Report');
    expect(sheet).toBeDefined();
    expect(sheet!.getRow(5).getCell(2).value).toBe(jsonRes.body.rows[0].label);
    expect(sheet!.getRow(5).getCell(3).value).toBe(jsonRes.body.rows[0].clicks);
    expect(sheet!.getRow(8).getCell(3).value).toBe(jsonRes.body.total);
  });

  it('GET /reports/clicks/export?format=pdf returns valid non-empty PDF with headers', async () => {
    await seedSampleClicks();
    const pdfRes = await request(app)
      .get('/reports/clicks/export?groupBy=link&format=pdf')
      .set('Authorization', 'Bearer admin-token')
      .buffer(true)
      .parse(binaryParser)
      .expect(200);

    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.headers['content-disposition']).toContain('attachment; filename="click-report-');
    expect((pdfRes.body as Buffer).length).toBeGreaterThan(0);
    expect((pdfRes.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
  });

  it('seed refuses to run when NODE_ENV=production', async () => {
    await expect(seed({ NODE_ENV: 'production' })).rejects.toThrow('NODE_ENV=production');
  });
});
