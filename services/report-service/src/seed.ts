import { runMigrations } from './db/migrate';
import { createPool } from './db/pool';
import { PostgresClickRepository } from './repositories/postgresClickRepository';

const SAMPLE_LINKS = [
  { id: '11111111-1111-4111-8111-111111111111', label: 'GitHub' },
  { id: '22222222-2222-4222-8222-222222222222', label: 'LinkedIn' },
  { id: '33333333-3333-4333-8333-333333333333', label: 'Portfolio' },
  { id: '44444444-4444-4444-8444-444444444444', label: 'YouTube' },
  { id: '55555555-5555-4555-8555-555555555555', label: 'Resume' },
];

const COUNTRIES = ['ET', 'US', 'DE', 'KE', 'unknown'];
const DEVICES = ['desktop', 'mobile', 'tablet'];

export async function seed(env: NodeJS.ProcessEnv = process.env): Promise<void> {
  if (env.NODE_ENV === 'production') {
    throw new Error('Refusing to run demo seed when NODE_ENV=production');
  }

  const pool = createPool(env.DATABASE_URL);
  await runMigrations(pool);
  const repo = new PostgresClickRepository(pool);

  const now = Date.now();
  const totalClicks = 500;

  for (let i = 0; i < totalClicks; i++) {
    const link = SAMPLE_LINKS[i % SAMPLE_LINKS.length];
    const country = COUNTRIES[(i * 3) % COUNTRIES.length];
    const device = DEVICES[(i * 7) % DEVICES.length];
    const daysAgo = i % 30;
    const hoursOffset = (i * 37) % 24;
    const clickedAt = new Date(now - (daysAgo * 24 + hoursOffset) * 3600 * 1000);

    await repo.insert({
      linkId: link.id,
      linkLabel: link.label,
      clickedAt,
      country,
      device,
    });
  }

  console.log(`Seeded ${totalClicks} synthetic clicks into report.clicks.`);
  await pool.end();
}

if (require.main === module) {
  seed().catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  });
}
