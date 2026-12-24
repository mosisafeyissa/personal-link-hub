# report-service (C6)

Click intake, filtered analytics reporting, and Excel/PDF export service for Personal Link Hub.

## Environment Variables

- `PORT` (default `4006`)
- `DATABASE_URL` (required) — PostgreSQL connection string (uses schema `report`)
- `AUTH_SERVICE_URL` (required) — e.g. `http://auth-service:4001`
- `INTERNAL_KEY` (required) — shared secret for `POST /clicks` (`X-Internal-Key`)

## Scripts

- `npm run dev` — start with `tsx watch`
- `npm run build` — compile TypeScript to `dist/`
- `npm run typecheck` — run `tsc --noEmit`
- `npm test` — run unit and route tests with Vitest
- `npm run seed` — insert 500 synthetic clicks over the last 30 days (refuses to run when `NODE_ENV=production`)

## Running the Demo Seed

```bash
DATABASE_URL="postgres://linkhub:linkhub-dev-password@localhost:5432/linkhub" npm run seed
```
