import { createApp } from './app';
import { HttpTokenVerifier } from './clients/authClient';
import { loadConfig } from './config';
import { runMigrations } from './db/migrate';
import { createPool } from './db/pool';
import { PostgresClickRepository } from './repositories/postgresClickRepository';
import { ReportService } from './services/reportService';

async function start(): Promise<void> {
  const config = loadConfig();
  const pool = createPool(config.databaseUrl);

  await runMigrations(pool);

  const repo = new PostgresClickRepository(pool);
  const reportService = new ReportService(repo);
  const verifier = new HttpTokenVerifier(config.authServiceUrl, config.requestTimeoutMs);

  const app = createApp({
    reportService,
    verifier,
    internalKey: config.internalKey,
  });

  app.listen(config.port, () => {
    console.log(`report-service listening on port ${config.port}`);
  });
}

start().catch((error) => {
  console.error('Failed to start report-service:', error);
  process.exit(1);
});
