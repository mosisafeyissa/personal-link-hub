import { Pool, PoolClient } from 'pg';
import { Direction, Link, LinkInput, LinkUpdate } from '../models/link';
import { LinkRepository } from './linkRepository';

const COLUMNS = 'id, label, url, position, hidden';

export class PostgresLinkRepository implements LinkRepository {
  constructor(private readonly pool: Pool) {}

  private async write<T>(operation: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    let discard = false;
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(42318, 1)');
      const result = await operation(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try { await client.query('ROLLBACK'); } catch { discard = true; }
      throw error;
    } finally {
      client.release(discard);
    }
  }

  async list(visibleOnly: boolean): Promise<Link[]> {
    const result = await this.pool.query<Link>(
      `SELECT ${COLUMNS} FROM linkhub.links ${visibleOnly ? 'WHERE NOT hidden' : ''} ORDER BY position`
    );
    return result.rows;
  }

  async findById(id: string): Promise<Link | null> {
    const result = await this.pool.query<Link>(
      `SELECT ${COLUMNS} FROM linkhub.links WHERE id = $1`, [id]
    );
    return result.rows[0] ?? null;
  }

  async create(input: LinkInput): Promise<Link> {
    return this.write(async (client) => {
      const result = await client.query<Link>(
        `INSERT INTO linkhub.links (label, url, position)
         SELECT $1, $2, COALESCE(MAX(position) + 1, 0) FROM linkhub.links
         RETURNING ${COLUMNS}`, [input.label, input.url]
      );
      return result.rows[0];
    });
  }

  async update(id: string, input: LinkUpdate): Promise<Link | null> {
    return this.write(async (client) => {
      const result = await client.query<Link>(
        `UPDATE linkhub.links SET label = COALESCE($2, label), url = COALESCE($3, url)
         WHERE id = $1 RETURNING ${COLUMNS}`,
        [id, input.label ?? null, input.url ?? null]
      );
      return result.rows[0] ?? null;
    });
  }

  async remove(id: string): Promise<boolean> {
    return this.write(async (client) => {
      const result = await client.query<{ position: number }>(
        'DELETE FROM linkhub.links WHERE id = $1 RETURNING position', [id]
      );
      if (!result.rows[0]) return false;
      await client.query(
        'UPDATE linkhub.links SET position = position - 1 WHERE position > $1',
        [result.rows[0].position]
      );
      return true;
    });
  }

  async move(id: string, direction: Direction): Promise<Link | null> {
    return this.write(async (client) => {
      const found = await client.query<Link>(
        `SELECT ${COLUMNS} FROM linkhub.links WHERE id = $1`, [id]
      );
      const link = found.rows[0];
      if (!link) return null;
      const target = link.position + (direction === 'up' ? -1 : 1);
      if (target < 0) return link;
      const neighbor = await client.query<{ id: string }>(
        'SELECT id FROM linkhub.links WHERE position = $1', [target]
      );
      if (!neighbor.rows[0]) return link;
      // The deferred unique constraint allows both positions to be swapped at commit.
      await client.query(
        'UPDATE linkhub.links SET position = $1 WHERE id = $2', [link.position, neighbor.rows[0].id]
      );
      const result = await client.query<Link>(
        `UPDATE linkhub.links SET position = $2 WHERE id = $1 RETURNING ${COLUMNS}`, [id, target]
      );
      return result.rows[0];
    });
  }

  async setHidden(id: string, hidden: boolean): Promise<Link | null> {
    return this.write(async (client) => {
      const result = await client.query<Link>(
        `UPDATE linkhub.links SET hidden = $2 WHERE id = $1 RETURNING ${COLUMNS}`, [id, hidden]
      );
      return result.rows[0] ?? null;
    });
  }
}
