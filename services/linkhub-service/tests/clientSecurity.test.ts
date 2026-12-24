import { createServer, Server } from 'node:http';
import { describe, expect, it } from 'vitest';
import { HttpTokenVerifier } from '../src/clients/authClient';
import { HttpClickReporter } from '../src/clients/clickClient';

const event = {
  linkId: '00000000-0000-0000-0000-000000000001',
  linkLabel: 'Site',
  clickedAt: '2026-01-01T00:00:00Z',
  country: 'unknown',
  device: 'unknown',
};

async function listen(server: Server): Promise<string> {
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing server address');
  return `http://127.0.0.1:${address.port}`;
}

async function close(server: Server): Promise<void> {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
}

describe('upstream communication', () => {
  it('rejects redirects without sending tokens or keys to the target', async () => {
    let hits = 0;
    const target = createServer((_req, res) => { hits++; res.end('unexpected'); });
    const targetUrl = await listen(target);
    const origin = createServer((_req, res) => {
      res.writeHead(307, { Location: targetUrl });
      res.end();
    });
    try {
      const originUrl = await listen(origin);
      await expect(new HttpTokenVerifier(originUrl, 1000).verify('test-token'))
        .rejects.toMatchObject({ code: 'PROVIDER_ERROR', statusCode: 502 });
      await expect(new HttpClickReporter(originUrl, 'test-key', 1000).report(event)).rejects.toThrow();
      expect(hits).toBe(0);
    } finally {
      await close(origin);
      await close(target);
    }
  });

  it('times out stalled providers', async () => {
    const server = createServer(() => {});
    const url = await listen(server);
    try {
      await expect(new HttpTokenVerifier(url, 100).verify('test-token'))
        .rejects.toMatchObject({ code: 'PROVIDER_ERROR', statusCode: 502 });
      await expect(new HttpClickReporter(url, 'test-key', 100).report(event)).rejects.toThrow();
    } finally { await close(server); }
  });
});
