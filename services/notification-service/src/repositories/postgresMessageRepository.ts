import { Pool } from 'pg';
import {
  CreateMessageInput,
  MessageRecord,
  MessageRepository,
  MessageStatus,
} from './messageRepository';

interface MessageRow {
  id: string;
  name: string;
  email: string;
  message: string;
  status: MessageStatus;
  created_at: Date;
}

function mapRow(row: MessageRow): MessageRecord {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    message: row.message,
    status: row.status,
    createdAt: row.created_at,
  };
}

export class PostgresMessageRepository implements MessageRepository {
  constructor(private readonly db: Pool) {}

  async insert(input: CreateMessageInput): Promise<MessageRecord> {
    const result = await this.db.query<MessageRow>(
      `INSERT INTO notification.messages (name, email, message, status)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, message, status, created_at`,
      [input.name, input.email, input.message, input.status]
    );
    return mapRow(result.rows[0]);
  }

  async updateStatus(id: string, status: MessageStatus): Promise<void> {
    await this.db.query(
      'UPDATE notification.messages SET status = $1 WHERE id = $2',
      [status, id]
    );
  }

  async listNewestFirst(limit: number): Promise<MessageRecord[]> {
    const result = await this.db.query<MessageRow>(
      `SELECT id, name, email, message, status, created_at
       FROM notification.messages
       ORDER BY created_at DESC
       LIMIT $1`,
      [limit]
    );
    return result.rows.map(mapRow);
  }

  async countRecentByEmail(email: string, since: Date): Promise<number> {
    const result = await this.db.query<{ count: number }>(
      `SELECT COUNT(*)::int AS count
       FROM notification.messages
       WHERE LOWER(email) = LOWER($1) AND created_at >= $2`,
      [email, since]
    );
    return result.rows[0].count;
  }
}
