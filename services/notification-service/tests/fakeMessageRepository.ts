import crypto from 'crypto';
import {
  CreateMessageInput,
  MessageRecord,
  MessageRepository,
  MessageStatus,
} from '../src/repositories/messageRepository';

export class FakeMessageRepository implements MessageRepository {
  public rows: MessageRecord[] = [];
  private seq = 0;

  async insert(input: CreateMessageInput): Promise<MessageRecord> {
    this.seq += 1;
    const record: MessageRecord = {
      id: crypto.randomUUID(),
      ...input,
      createdAt: new Date(Date.now() + this.seq),
    };
    this.rows.push(record);
    return record;
  }

  async updateStatus(id: string, status: MessageStatus): Promise<void> {
    const found = this.rows.find((r) => r.id === id);
    if (found) {
      found.status = status;
    }
  }

  async listNewestFirst(limit: number): Promise<MessageRecord[]> {
    return [...this.rows]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  async countRecentByEmail(email: string, since: Date): Promise<number> {
    const target = email.toLowerCase();
    return this.rows.filter(
      (r) => r.email.toLowerCase() === target && r.createdAt.getTime() >= since.getTime()
    ).length;
  }
}
