import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { HttpTokenVerifier } from '../src/clients/authClient';
import { HttpClickReporter } from '../src/clients/clickClient';
import { AppError } from '../src/errors/appError';
import { LinkService } from '../src/services/linkService';
import { FakeLinkRepository } from './fakeLinkRepository';

const auth = 'Bearer editor-token';

function setup() {
  const verifier = {
    verify: vi.fn(async (token: string) => {
      if (token === 'editor-token') return { userId: 'editor-id', role: 'editor' as const };
      if (token === 'admin-token') return { userId: 'admin-id', role: 'admin' as const };
      throw new AppError('UNAUTHORIZED', 401, 'Invalid or expired token');
    }),
  };
  const clicks = { report: vi.fn(async () => {}) };
  const app = createApp({ links: new LinkService(new FakeLinkRepository()), verifier, clicks });
  return { app, verifier, clicks };
}

describe('Link API', () => {
  let context: ReturnType<typeof setup>;
  beforeEach(() => { context = setup(); });

  it('serves health and public links without authentication', async () => {
    await request(context.app).get('/health').expect(200, { status: 'ok' });
    await request(context.app).get('/links').expect(200, []);
    expect(context.verifier.verify).not.toHaveBeenCalled();
  });

  it('requires a valid bearer token for every management route', async () => {
    const id = '00000000-0000-0000-0000-000000000001';
    for (const call of [
      request(context.app).get('/links/all'),
      request(context.app).post('/links'),
      request(context.app).put(`/links/${id}`),
      request(context.app).delete(`/links/${id}`),
      request(context.app).post(`/links/${id}/move`),
      request(context.app).patch(`/links/${id}/visibility`),
    ]) {
      const response = await call.expect(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    }
    await request(context.app).get('/links/all').set('Authorization', 'Bearer bad').expect(401);
    await request(context.app).get('/links/all').set('Authorization', 'Bearer admin-token').expect(200);
  });

  it('creates, edits, orders, hides and deletes links', async () => {
    const create = (label: string) => request(context.app).post('/links').set('Authorization', auth)
      .send({ label, url: `https://example.com/${label}` }).expect(201);
    const a = (await create('a')).body;
    const b = (await create('b')).body;
    const c = (await create('c')).body;
    expect([a.position, b.position, c.position]).toEqual([0, 1, 2]);
    expect(a.hidden).toBe(false);
    const move = (id: string, direction: string) => request(context.app).post(`/links/${id}/move`)
      .set('Authorization', auth).send({ direction }).expect(200);
    expect((await move(a.id, 'up')).body.position).toBe(0);
    expect((await move(c.id, 'down')).body.position).toBe(2);
    expect((await move(c.id, 'up')).body.position).toBe(1);
    await request(context.app).patch(`/links/${c.id}/visibility`).set('Authorization', auth)
      .send({ hidden: true }).expect(200);
    const publicLinks = (await request(context.app).get('/links').expect(200)).body;
    expect(publicLinks.map((link: { id: string }) => link.id)).toEqual([a.id, b.id]);
    await request(context.app).get(`/go/${c.id}`).expect(404);
    const all = (await request(context.app).get('/links/all').set('Authorization', auth).expect(200)).body;
    expect(all.map((link: { id: string }) => link.id)).toEqual([a.id, c.id, b.id]);
    await request(context.app).put(`/links/${b.id}`).set('Authorization', auth)
      .send({ label: 'updated', url: 'http://example.org' }).expect(200);
    const partial = await request(context.app).put(`/links/${b.id}`).set('Authorization', auth)
      .send({ label: 'renamed' }).expect(200);
    expect(partial.body).toMatchObject({ label: 'renamed', url: 'http://example.org' });
    await request(context.app).put(`/links/${b.id}`).set('Authorization', auth)
      .send({}).expect(400);
    await request(context.app).delete(`/links/${a.id}`).set('Authorization', auth).expect(204);
    const remaining = (await request(context.app).get('/links/all').set('Authorization', auth)).body;
    expect(remaining.map((link: { position: number }) => link.position)).toEqual([0, 1]);
    await request(context.app).patch(`/links/${c.id}/visibility`).set('Authorization', auth)
      .send({ hidden: false }).expect(200);
    await request(context.app).get('/links').expect(200).expect((res) => expect(res.body).toHaveLength(2));
  });

  it('returns shared validation and not-found errors', async () => {
    const invalid = await request(context.app).post('/links').set('Authorization', auth)
      .send({ label: 'bad', url: 'javascript:alert(1)' }).expect(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
    await request(context.app).post('/links').set('Authorization', auth)
      .type('application/json').send('{').expect(400);
    await request(context.app).get('/go/not-a-uuid').expect(404);
    const malformed = await request(context.app).get('/go/%ZZ').expect(400);
    expect(malformed.body.error.code).toBe('VALIDATION_ERROR');
    await request(context.app).post('/links').set('Authorization', auth)
      .send({ label: 'a' + String.fromCharCode(0), url: 'https://example.com' }).expect(400);
    await request(context.app).delete('/links/00000000-0000-0000-0000-000000000001')
      .set('Authorization', auth).expect(404);
  });

  it('rejects invalid movement and visibility values', async () => {
    const id = (await request(context.app).post('/links').set('Authorization', auth)
      .send({ label: 'Site', url: 'https://example.com' }).expect(201)).body.id;
    for (const direction of ['left', null, 1]) {
      const response = await request(context.app).post(`/links/${id}/move`)
        .set('Authorization', auth).send({ direction }).expect(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }
    for (const hidden of ['false', null, 0]) {
      const response = await request(context.app).patch(`/links/${id}/visibility`)
        .set('Authorization', auth).send({ hidden }).expect(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('handles unsupported encodings and oversized JSON as validation errors', async () => {
    for (const headers of [
      { 'Content-Type': 'application/json; charset=iso-8859-1' },
      { 'Content-Type': 'application/json', 'Content-Encoding': 'unsupported' },
    ]) {
      const response = await request(context.app).post('/links').set(headers)
        .set('Authorization', auth).send('{}').expect(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }
    const oversized = await request(context.app).post('/links').set('Authorization', auth)
      .send({ label: 'x'.repeat(110000), url: 'https://example.com' }).expect(400);
    expect(oversized.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('keeps unrelated server errors as 500', async () => {
    const links = new LinkService(new FakeLinkRepository());
    vi.spyOn(links, 'list').mockRejectedValueOnce(Object.assign(new Error('failure'), { type: 'other' }));
    const app = createApp({ links, verifier: context.verifier, clicks: context.clicks });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const response = await request(app).get('/links').expect(500);
      expect(response.body.error.code).toBe('INTERNAL_ERROR');
    } finally { log.mockRestore(); }
  });

  it('redirects immediately even while reporting is pending', async () => {
    context.clicks.report.mockImplementation(() => new Promise<void>(() => {}));
    const link = (await request(context.app).post('/links').set('Authorization', auth)
      .send({ label: 'Site', url: 'https://example.com' }).expect(201)).body;
    await request(context.app).get(`/go/${link.id}`).set('X-Country-Code', 'ET')
      .set('User-Agent', 'iPhone Mobile').expect(302).expect('Location', 'https://example.com');
    expect(context.clicks.report).toHaveBeenCalledOnce();
    expect(context.clicks.report).toHaveBeenCalledWith({
      linkId: link.id, linkLabel: 'Site', clickedAt: expect.any(String), country: 'ET', device: 'mobile',
    });
  });

  it('redirects on reporting failure and never reports hidden links', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      context.clicks.report.mockRejectedValueOnce(new Error('offline'));
      const link = (await request(context.app).post('/links').set('Authorization', auth)
        .send({ label: 'Site', url: 'https://example.com' }).expect(201)).body;
      await request(context.app).get(`/go/${link.id}`).expect(302);
      await request(context.app).patch(`/links/${link.id}/visibility`).set('Authorization', auth)
        .send({ hidden: true }).expect(200);
      await request(context.app).get(`/go/${link.id}`).expect(404);
      expect(context.clicks.report).toHaveBeenCalledOnce();
      expect(log).toHaveBeenCalled();
    } finally { log.mockRestore(); }
  });

  it('fails closed on auth outages and redirects through report outages', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi.fn().mockRejectedValue(new Error('offline'));
    vi.stubGlobal('fetch', fetchMock);
    const links = new LinkService(new FakeLinkRepository());
    const link = await links.create({ label: 'Site', url: 'https://example.com' });
    const app = createApp({
      links,
      verifier: new HttpTokenVerifier('http://auth', 1000),
      clicks: new HttpClickReporter('http://report', 'test-key', 1000),
    });
    try {
      const response = await request(app).get('/links/all').set('Authorization', auth).expect(502);
      expect(response.body.error.code).toBe('PROVIDER_ERROR');
      await request(app).get(`/go/${link.id}`).expect(302).expect('Location', 'https://example.com');
      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      vi.unstubAllGlobals();
      log.mockRestore();
    }
  });
});
