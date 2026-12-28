export interface Config {
  port: number;
  databaseUrl: string;
  authServiceUrl: string;
  smtpHost: string;
  smtpPort: number;
  mailFrom: string;
  ownerEmail: string;
  requestTimeoutMs: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  if (!env.AUTH_SERVICE_URL) throw new Error('AUTH_SERVICE_URL is required');
  if (!env.SMTP_HOST) throw new Error('SMTP_HOST is required');
  if (!env.SMTP_PORT) throw new Error('SMTP_PORT is required');
  if (!env.MAIL_FROM) throw new Error('MAIL_FROM is required');
  if (!env.OWNER_EMAIL) throw new Error('OWNER_EMAIL is required');

  const port = env.PORT ? Number(env.PORT) : 4004;
  if (!Number.isSafeInteger(port) || port <= 0 || port > 65535) {
    throw new Error('PORT must be a valid port number');
  }

  const smtpPort = Number(env.SMTP_PORT);
  if (!Number.isSafeInteger(smtpPort) || smtpPort <= 0 || smtpPort > 65535) {
    throw new Error('SMTP_PORT must be a valid port number');
  }

  return {
    port,
    databaseUrl: env.DATABASE_URL,
    authServiceUrl: env.AUTH_SERVICE_URL.replace(/\/+$/, ''),
    smtpHost: env.SMTP_HOST,
    smtpPort,
    mailFrom: env.MAIL_FROM,
    ownerEmail: env.OWNER_EMAIL,
    requestTimeoutMs: env.REQUEST_TIMEOUT_MS ? Number(env.REQUEST_TIMEOUT_MS) : 2000,
  };
}
