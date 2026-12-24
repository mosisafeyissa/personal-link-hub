export interface Config {
  port: number;
  databaseUrl: string;
  authServiceUrl: string;
  internalKey: string;
  requestTimeoutMs: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  if (!env.AUTH_SERVICE_URL) throw new Error('AUTH_SERVICE_URL is required');
  if (!env.INTERNAL_KEY) throw new Error('INTERNAL_KEY is required');

  const port = env.PORT ? Number(env.PORT) : 4006;
  if (!Number.isSafeInteger(port) || port <= 0 || port > 65535) {
    throw new Error('PORT must be a valid port number');
  }

  const requestTimeoutMs = env.REQUEST_TIMEOUT_MS ? Number(env.REQUEST_TIMEOUT_MS) : 2000;

  return {
    port,
    databaseUrl: env.DATABASE_URL,
    authServiceUrl: env.AUTH_SERVICE_URL.replace(/\/+$/, ''),
    internalKey: env.INTERNAL_KEY,
    requestTimeoutMs,
  };
}
