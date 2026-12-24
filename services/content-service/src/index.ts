import { createApp } from './app';
import { runMigrations } from './db/migrate';
import { createPool } from './db/pool';
import { PostgresContentRepository } from './repositories/postgresContentRepository';
import { ContentService } from './services/contentService';
import { HttpTokenVerifier } from './services/tokenVerifier';

async function start(): Promise<void> {
  const authServiceUrl = process.env.AUTH_SERVICE_URL;
  if (!authServiceUrl) {
    console.error('AUTH_SERVICE_URL environment variable is required');
    process.exit(1);
  }

  const port = Number(process.env.PORT) || 4002;
  const pool = createPool();

  await runMigrations(pool);

  const contentRepo = new PostgresContentRepository(pool);
  const contentService = new ContentService(contentRepo);
  const tokenVerifier = new HttpTokenVerifier(authServiceUrl);

  const app = createApp({ contentService, tokenVerifier });

  app.listen(port, () => {
    console.log(`content-service listening on port ${port}`);
  });
}

start().catch((error) => {
  console.error('Failed to start content-service:', error);
  process.exit(1);
});
