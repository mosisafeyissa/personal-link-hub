export type MessageStatus = 'pending' | 'sent' | 'failed';

export interface MessageRecord {
  id: string;
  name: string;
  email: string;
  message: string;
  status: MessageStatus;
  createdAt: Date;
}

export interface CreateMessageInput {
  name: string;
  email: string;
  message: string;
  status: MessageStatus;
}

export interface MessageRepository {
  insert(input: CreateMessageInput): Promise<MessageRecord>;
  updateStatus(id: string, status: MessageStatus): Promise<void>;
  listNewestFirst(limit: number): Promise<MessageRecord[]>;
  countRecentByEmail(email: string, since: Date): Promise<number>;
}
