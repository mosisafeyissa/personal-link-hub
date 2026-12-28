import { AppError } from '../errors/appError';
import { EmailProvider } from '../providers/emailProvider';
import { MessageRecord, MessageRepository } from '../repositories/messageRepository';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RATE_LIMIT_MAX = 3;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const SEND_TIMEOUT_MS = 2500;

export interface ContactResult {
  stored: boolean;
  emailed: boolean;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Email send timed out')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export class NotificationService {
  constructor(
    private readonly repo: MessageRepository,
    private readonly emailProvider: EmailProvider,
    private readonly ownerEmail: string,
    private readonly sendTimeoutMs = SEND_TIMEOUT_MS
  ) {}

  async submitContact(body: unknown): Promise<ContactResult> {
    if (!body || typeof body !== 'object') {
      throw new AppError('VALIDATION_ERROR', 400, 'Request body must be a JSON object');
    }

    const { name, email, message, website } = body as Record<string, unknown>;

    if (typeof name !== 'string' || name.trim().length < 1 || name.trim().length > 100) {
      throw new AppError('VALIDATION_ERROR', 400, 'name must be between 1 and 100 characters');
    }
    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      throw new AppError('VALIDATION_ERROR', 400, 'A valid email is required');
    }
    if (typeof message !== 'string' || message.trim().length < 1 || message.trim().length > 2000) {
      throw new AppError('VALIDATION_ERROR', 400, 'message must be between 1 and 2000 characters');
    }

    // Hidden spam trap: pretend success without storing or sending anything
    if (typeof website === 'string' && website.trim().length > 0) {
      return { stored: true, emailed: true };
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanMessage = message.trim();

    const since = new Date(Date.now() - RATE_LIMIT_WINDOW_MS);
    const recentCount = await this.repo.countRecentByEmail(cleanEmail, since);
    if (recentCount >= RATE_LIMIT_MAX) {
      throw new AppError('RATE_LIMITED', 429, 'Too many submissions; please try again later');
    }

    const record = await this.repo.insert({
      name: cleanName,
      email: cleanEmail,
      message: cleanMessage,
      status: 'pending',
    });

    try {
      await withTimeout(
        this.emailProvider.send(
          this.ownerEmail,
          `New contact message from ${cleanName}`,
          cleanMessage,
          cleanEmail
        ),
        this.sendTimeoutMs
      );
      await this.repo.updateStatus(record.id, 'sent');
      return { stored: true, emailed: true };
    } catch (error) {
      await this.repo.updateStatus(record.id, 'failed');
      const reason = error instanceof Error ? error.message : 'Unknown mail error';
      console.error('Failed to send contact email', { messageId: record.id, reason });
      return { stored: true, emailed: false };
    }
  }

  async listMessages(rawLimit: unknown): Promise<MessageRecord[]> {
    let limit = 50;
    if (rawLimit !== undefined && rawLimit !== '') {
      const parsed = Number(rawLimit);
      if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > 200) {
        throw new AppError('VALIDATION_ERROR', 400, 'limit must be an integer between 1 and 200');
      }
      limit = parsed;
    }

    return this.repo.listNewestFirst(limit);
  }
}
