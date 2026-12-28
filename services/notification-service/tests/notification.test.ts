import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { TokenVerifier } from '../src/clients/authClient';
import { AppError } from '../src/errors/appError';
import { EmailProvider } from '../src/providers/emailProvider';
import { NotificationService } from '../src/services/notificationService';
import { FakeMessageRepository } from './fakeMessageRepository';

const OWNER_EMAIL = 'owner@example.com';

const fakeVerifier: TokenVerifier = {
  async verify(token: string) {
    if (token === 'admin-token') return { userId: '00000000-0000-0000-0000-000000000001', role: 'admin' };
    if (token === 'editor-token') return { userId: '00000000-0000-0000-0000-000000000002', role: 'editor' };
    throw new AppError('UNAUTHORIZED', 401, 'Invalid token');
  },
};

describe('notification-service', () => {
  let repo: FakeMessageRepository;
  let sentEmails: Array<{ to: string; subject: string; body: string; replyTo?: string }>;
  let shouldFailSend: boolean;
  let sendDelayMs: number;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    repo = new FakeMessageRepository();
    sentEmails = [];
    shouldFailSend = false;
    sendDelayMs = 0;

    const fakeEmailProvider: EmailProvider = {
      async send(to, subject, body, replyTo) {
        if (sendDelayMs > 0) {
          await new Promise((r) => setTimeout(r, sendDelayMs));
        }
        if (shouldFailSend) {
          throw new Error('connect ECONNREFUSED 127.0.0.1:1025');
        }
        sentEmails.push({ to, subject, body, replyTo });
        return { id: 'msg-1' };
      },
    };

    const notificationService = new NotificationService(repo, fakeEmailProvider, OWNER_EMAIL, 200);
    app = createApp({ notificationService, verifier: fakeVerifier });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('valid submission stores and sends', async () => {
    const res = await request(app)
      .post('/contact')
      .send({ name: 'Abebe', email: 'abebe@example.com', message: 'Hello there' })
      .expect(201);

    expect(res.body).toEqual({ stored: true, emailed: true });
    expect(repo.rows).toHaveLength(1);
    expect(sentEmails).toHaveLength(1);
  });

  it('the e-mail goes to OWNER_EMAIL with the right replyTo, subject and body', async () => {
    await request(app)
      .post('/contact')
      .send({ name: 'Abebe', email: 'abebe@example.com', message: 'Project inquiry' })
      .expect(201);

    expect(sentEmails[0]).toEqual({
      to: OWNER_EMAIL,
      subject: 'New contact message from Abebe',
      body: 'Project inquiry',
      replyTo: 'abebe@example.com',
    });
  });

  it('empty name returns 400', async () => {
    const res = await request(app)
      .post('/contact')
      .send({ name: '   ', email: 'a@example.com', message: 'Hi' })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('name over 100 characters returns 400', async () => {
    const res = await request(app)
      .post('/contact')
      .send({ name: 'a'.repeat(101), email: 'a@example.com', message: 'Hi' })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('invalid email returns 400', async () => {
    const res = await request(app)
      .post('/contact')
      .send({ name: 'Abebe', email: 'not-an-email', message: 'Hi' })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('empty message returns 400', async () => {
    const res = await request(app)
      .post('/contact')
      .send({ name: 'Abebe', email: 'a@example.com', message: '   ' })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('message over 2000 characters returns 400', async () => {
    const res = await request(app)
      .post('/contact')
      .send({ name: 'Abebe', email: 'a@example.com', message: 'm'.repeat(2001) })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('whitespace is trimmed on name, email, and message', async () => {
    await request(app)
      .post('/contact')
      .send({ name: '  Abebe  ', email: '  ABEBE@Example.com ', message: '  Hello  ' })
      .expect(201);

    expect(repo.rows[0].name).toBe('Abebe');
    expect(repo.rows[0].email).toBe('abebe@example.com');
    expect(repo.rows[0].message).toBe('Hello');
  });

  it('honeypot filled stores and sends nothing and still returns 201', async () => {
    const res = await request(app)
      .post('/contact')
      .send({ name: 'Bot', email: 'bot@example.com', message: 'Spam', website: 'http://spam.test' })
      .expect(201);

    expect(res.body).toEqual({ stored: true, emailed: true });
    expect(repo.rows).toHaveLength(0);
    expect(sentEmails).toHaveLength(0);
  });

  it('fourth submission in an hour from the same email returns 429', async () => {
    for (let i = 0; i < 3; i++) {
      await request(app)
        .post('/contact')
        .send({ name: 'Abebe', email: 'same@example.com', message: `Msg ${i}` })
        .expect(201);
    }

    const res = await request(app)
      .post('/contact')
      .send({ name: 'Abebe', email: 'same@example.com', message: 'Msg 4' })
      .expect(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });

  it('the same email in a different case counts as the same for rate limiting', async () => {
    await request(app).post('/contact').send({ name: 'A', email: 'User@Example.com', message: '1' }).expect(201);
    await request(app).post('/contact').send({ name: 'A', email: 'user@example.com', message: '2' }).expect(201);
    await request(app).post('/contact').send({ name: 'A', email: 'USER@EXAMPLE.COM', message: '3' }).expect(201);
    await request(app).post('/contact').send({ name: 'A', email: 'uSeR@eXaMpLe.CoM', message: '4' }).expect(429);
  });

  it('a different email is not limited', async () => {
    for (let i = 0; i < 3; i++) {
      await request(app).post('/contact').send({ name: 'A', email: 'one@example.com', message: `${i}` }).expect(201);
    }
    await request(app).post('/contact').send({ name: 'B', email: 'two@example.com', message: 'ok' }).expect(201);
  });

  it('provider failure stores status failed and returns emailed=false', async () => {
    shouldFailSend = true;
    const res = await request(app)
      .post('/contact')
      .send({ name: 'Abebe', email: 'abebe@example.com', message: 'Hello' })
      .expect(201);

    expect(res.body).toEqual({ stored: true, emailed: false });
    expect(repo.rows[0].status).toBe('failed');
  });

  it('status becomes sent on success', async () => {
    await request(app)
      .post('/contact')
      .send({ name: 'Abebe', email: 'abebe@example.com', message: 'Hello' })
      .expect(201);

    expect(repo.rows[0].status).toBe('sent');
  });

  it('the message body is not written to logs on failure', async () => {
    shouldFailSend = true;
    const secretBody = 'SUPER_PRIVATE_VISITOR_TEXT';
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    await request(app)
      .post('/contact')
      .send({ name: 'Abebe', email: 'abebe@example.com', message: secretBody })
      .expect(201);

    const logged = JSON.stringify(errSpy.mock.calls);
    expect(logged).not.toContain(secretBody);
  });

  it('GET /messages as admin returns 200 newest first', async () => {
    await request(app).post('/contact').send({ name: 'First', email: 'a@example.com', message: 'First msg' }).expect(201);
    await request(app).post('/contact').send({ name: 'Second', email: 'b@example.com', message: 'Second msg' }).expect(201);

    const res = await request(app)
      .get('/messages')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);

    expect(res.body).toHaveLength(2);
    expect(res.body[0].name).toBe('Second');
    expect(res.body[1].name).toBe('First');
  });

  it('GET /messages limit query parameter works', async () => {
    await request(app).post('/contact').send({ name: '1', email: 'a@example.com', message: '1' }).expect(201);
    await request(app).post('/contact').send({ name: '2', email: 'b@example.com', message: '2' }).expect(201);
    await request(app).post('/contact').send({ name: '3', email: 'c@example.com', message: '3' }).expect(201);

    const res = await request(app)
      .get('/messages?limit=2')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);

    expect(res.body).toHaveLength(2);
  });

  it('GET /messages as editor returns 403', async () => {
    await request(app)
      .get('/messages')
      .set('Authorization', 'Bearer editor-token')
      .expect(403);
  });

  it('GET /messages without token returns 401', async () => {
    await request(app).get('/messages').expect(401);
  });

  it('GET /messages with invalid token returns 401', async () => {
    await request(app)
      .get('/messages')
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);
  });

  it('GET /messages with invalid limit returns 400', async () => {
    await request(app)
      .get('/messages?limit=500')
      .set('Authorization', 'Bearer admin-token')
      .expect(400);
  });

  it('GET /health returns ok', async () => {
    const res = await request(app).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('slow or unreachable SMTP times out quickly without crashing', async () => {
    sendDelayMs = 5000;
    const res = await request(app)
      .post('/contact')
      .send({ name: 'Abebe', email: 'abebe@example.com', message: 'Hello' })
      .expect(201);

    expect(res.body).toEqual({ stored: true, emailed: false });
    expect(repo.rows[0].status).toBe('failed');
  });
});
