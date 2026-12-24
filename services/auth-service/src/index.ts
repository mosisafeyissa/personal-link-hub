import { createApp } from './app';
import { runMigrations } from './db/migrate';
import { createPool } from './db/pool';
import { PostgresUserRepository } from './repositories/postgresUserRepository';
import { AuthService } from './services/authService';
import { BcryptPasswordHasher } from './services/passwordHasher';
import { JwtTokenService } from './services/tokenService';

async function start(): Promise<void> {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    console.error('JWT_SECRET environment variable is required');
    process.exit(1);
  }

  const port = Number(process.env.PORT) || 4001;
  const pool = createPool();

  await runMigrations(pool);

  const userRepo = new PostgresUserRepository(pool);
  const passwordHasher = new BcryptPasswordHasher();
  const tokenService = new JwtTokenService(jwtSecret);
  const authService = new AuthService(userRepo, passwordHasher, tokenService);

  await authService.seedInitialAdmin(
    process.env.ADMIN_EMAIL,
    process.env.ADMIN_PASSWORD
  );

  const app = createApp({ authService, tokenService });

  app.listen(port, () => {
    console.log(`auth-service listening on port ${port}`);
  });
}

start().catch((error) => {
  console.error('Failed to start auth-service:', error);
  process.exit(1);
});
