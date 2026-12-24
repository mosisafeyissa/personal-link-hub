import { createApp } from './app';
import { HttpTokenVerifier } from './clients/authClient';
import { HttpClickReporter } from './clients/clickClient';
import { loadConfig } from './config';
import { runMigrations } from './db/migrate';
import { createPool, safeErrorCode } from './db/pool';
import { PostgresLinkRepository } from './repositories/postgresLinkRepository';
import { LinkService } from './services/linkService';

async function start(): Promise<void> {
  const config = loadConfig();
  const pool = createPool(config.databaseUrl);
  try {
    await runMigrations(pool);
  } catch (error) {
    await pool.end();
    throw error;
  }
  const app = createApp({
    links: new LinkService(new PostgresLinkRepository(pool)),
    verifier: new HttpTokenVerifier(config.authServiceUrl, config.requestTimeoutMs),
    clicks: new HttpClickReporter(config.reportServiceUrl, config.internalKey, config.requestTimeoutMs),
  });
  const server = app.listen(config.port, () => console.log(`linkhub-service listening on port ${config.port}`));
  const shutdown = () => {
    server.close(() => { void pool.end().then(() => process.exit(0)); });
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

start().catch((error) => {
  console.error('Failed to start linkhub-service', { code: safeErrorCode(error) });
  process.exitCode = 1;
});
