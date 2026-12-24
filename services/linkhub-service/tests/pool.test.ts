import { describe, expect, it, vi } from 'vitest';
import { createPool, safeErrorCode } from '../src/db/pool';

describe('PostgreSQL pool errors', () => {
  it('logs only a sanitized code for idle connection errors', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const pool = createPool('postgres://test:secret@localhost/test');
    try {
      pool.emit('error', Object.assign(new Error('postgres://test:secret@localhost/test'), { code: 'ECONNRESET' }));
      expect(log).toHaveBeenCalledWith('PostgreSQL idle connection failed', { code: 'ECONNRESET' });
      expect(safeErrorCode({ code: 'postgres://secret' })).toBe('UNKNOWN');
    } finally {
      log.mockRestore();
      await pool.end();
    }
  });
});
