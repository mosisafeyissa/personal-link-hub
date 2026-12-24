export interface Config {
  port: number;
  databaseUrl: string;
  authServiceUrl: string;
  reportServiceUrl: string;
  internalKey: string;
  requestTimeoutMs: number;
}

function positiveInteger(value: string | undefined, fallback: number, name: string): number {
  if (value === undefined) return fallback;
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }
  return number;
}

function serviceUrl(value: string, name: string): string {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.search || url.hash) {
    throw new Error(`${name} must be an HTTP or HTTPS base URL`);
  }
  return value.replace(/\/+$/, '');
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  if (!env.INTERNAL_KEY) throw new Error('INTERNAL_KEY is required');
  const port = positiveInteger(env.PORT, 4003, 'PORT');
  if (port > 65535) throw new Error('PORT must be at most 65535');
  return {
    port,
    databaseUrl: env.DATABASE_URL,
    authServiceUrl: serviceUrl(env.AUTH_SERVICE_URL || 'http://auth-service:4001', 'AUTH_SERVICE_URL'),
    reportServiceUrl: serviceUrl(env.REPORT_SERVICE_URL || 'http://report-service:4006', 'REPORT_SERVICE_URL'),
    internalKey: env.INTERNAL_KEY,
    requestTimeoutMs: positiveInteger(env.REQUEST_TIMEOUT_MS, 2000, 'REQUEST_TIMEOUT_MS'),
  };
}
