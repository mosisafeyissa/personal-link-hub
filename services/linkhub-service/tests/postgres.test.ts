import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import { runMigrations } from '../src/db/migrate';
import { PostgresLinkRepository } from '../src/repositories/postgresLinkRepository';

// Opt in only with a dedicated test database. Never point this at production.
describe.skipIf(!process.env.TEST_DATABASE_URL)('PostgreSQL link ordering', () => {
  let pool: Pool;
  let repo: PostgresLinkRepository;
  beforeAll(async () => {
    pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL });
    await runMigrations(pool);
    repo = new PostgresLinkRepository(pool);
  });
  afterAll(async () => { await pool?.end(); });

  it('preserves contiguous positions through concurrent inserts, swaps, moves and deletion', async () => {
    const ids: string[] = [];
    try {
      // Boundary assertions require an empty, disposable test database.
      expect(await repo.list(false)).toHaveLength(0);
      const results = await Promise.allSettled(['a', 'b', 'c', 'd', 'e'].map(async (label) => {
        const link = await repo.create({ label, url: 'https://example.com' });
        ids.push(link.id);
        return link;
      }));
      const links = results.map((result) => {
        if (result.status === 'rejected') throw result.reason;
        return result.value;
      });
      const ordered = links.sort((a, b) => a.position - b.position);
      expect(ordered.map((link) => link.position)).toEqual([0, 1, 2, 3, 4]);
      const [a, b, c, d, e] = ordered;
      const order = async () => (await repo.list(false)).map((link) => link.id);
      const positions = async () => (await repo.list(false)).map((link) => link.position);
      expect((await repo.move(a.id, 'up'))?.position).toBe(0);
      expect((await repo.move(e.id, 'down'))?.position).toBe(4);
      expect((await repo.move(a.id, 'down'))?.position).toBe(1);
      expect(await order()).toEqual([b.id, a.id, c.id, d.id, e.id]);
      await repo.move(a.id, 'up');
      const moves = await Promise.allSettled(Array.from({ length: 4 }, () => repo.move(e.id, 'up')));
      expect(moves.every((result) => result.status === 'fulfilled')).toBe(true);
      expect(await order()).toEqual([e.id, a.id, b.id, c.id, d.id]);
      expect(await positions()).toEqual([0, 1, 2, 3, 4]);
      await repo.setHidden(e.id, true);
      expect((await repo.list(true)).some((link) => link.id === e.id)).toBe(false);
      await repo.remove(b.id);
      await repo.remove(e.id);
      await repo.remove(d.id);
      expect(await order()).toEqual([a.id, c.id]);
      expect(await positions()).toEqual([0, 1]);
    } finally {
      for (const id of ids) await repo.remove(id);
    }
  });
});
