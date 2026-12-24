import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpTokenVerifier } from '../src/clients/authClient';
import { HttpClickReporter } from '../src/clients/clickClient';

afterEach(() => { vi.unstubAllGlobals(); });

const userId = '00000000-0000-0000-0000-000000000001';

describe('HTTP clients', () => {
  it('uses the existing auth verify contract', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ userId, role: 'editor' })));
    vi.stubGlobal('fetch', fetchMock);
    expect(await new HttpTokenVerifier('http://auth', 1000).verify('token')).toEqual({ userId, role: 'editor' });
    expect(fetchMock).toHaveBeenCalledWith('http://auth/auth/verify', expect.objectContaining({
      method: 'POST', redirect: 'error', body: JSON.stringify({ token: 'token' }),
    }));
  });

  it('fails closed when auth rejects or is unavailable', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(new Response(JSON.stringify({ userId, role: 'other' })))
      .mockResolvedValueOnce(new Response('invalid json'))
      .mockResolvedValueOnce(new Response(JSON.stringify({ userId: 'not-a-uuid', role: 'admin' })))
      .mockResolvedValueOnce(new Response(null, { status: 503 }));
    vi.stubGlobal('fetch', fetchMock);
    const client = new HttpTokenVerifier('http://auth', 1000);
    await expect(client.verify('bad')).rejects.toMatchObject({ statusCode: 401 });
    await expect(client.verify('token')).rejects.toMatchObject({ statusCode: 502 });
    await expect(client.verify('token')).rejects.toMatchObject({ statusCode: 502 });
    await expect(client.verify('token')).rejects.toMatchObject({ statusCode: 502 });
    await expect(client.verify('token')).rejects.toMatchObject({ statusCode: 502 });
    await expect(client.verify('token')).rejects.toMatchObject({ statusCode: 502 });
  });

  it('sends the internal key and reports failures', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(null, { status: 201 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }));
    vi.stubGlobal('fetch', fetchMock);
    const client = new HttpClickReporter('http://report', 'test-key', 1000);
    const event = { linkId: 'id', linkLabel: 'Site', clickedAt: '2026-01-01T00:00:00Z', country: 'unknown', device: 'unknown' };
    await client.report(event);
    expect(fetchMock).toHaveBeenCalledWith('http://report/clicks', expect.objectContaining({
      method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/json', 'X-Internal-Key': 'test-key' },
      body: JSON.stringify(event),
    }));
    await expect(client.report(event)).rejects.toThrow('503');
  });

  it('cancels unused upstream response bodies', async () => {
    const cancelAuth = vi.fn();
    const cancelClick = vi.fn();
    const response = (status: number, cancel: () => void) =>
      new Response(new ReadableStream({ cancel }), { status });
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(response(401, cancelAuth))
      .mockResolvedValueOnce(response(201, cancelClick)));
    await expect(new HttpTokenVerifier('http://auth', 1000).verify('bad'))
      .rejects.toMatchObject({ statusCode: 401 });
    await new HttpClickReporter('http://report', 'test-key', 1000).report({
      linkId: 'id', linkLabel: 'Site', clickedAt: '2026-01-01T00:00:00Z', country: 'unknown', device: 'unknown',
    });
    expect(cancelAuth).toHaveBeenCalledOnce();
    expect(cancelClick).toHaveBeenCalledOnce();
  });
});
