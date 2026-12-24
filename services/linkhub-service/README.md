# C4 Link Hub Service

The service stores ordered links in PostgreSQL, exposes public links, manages links for admins and editors, and redirects visitors while reporting clicks to C6.

## Structure

- `src/routes` and `src/controllers` connect HTTP requests to the service.
- `src/services` validates inputs and applies link rules.
- `src/repositories` defines the storage interface and PostgreSQL implementation.
- `src/clients` calls C2 token verification and C6 click intake.
- `src/middleware` checks bearer tokens, and `src/app.ts` handles JSON errors.
- `migrations` contains the startup schema migration.
- `tests` contains unit, HTTP and optional PostgreSQL tests.
- `openapi.yaml` describes the provided interface.

## Database and ordering

The service owns only `linkhub.links`. Each row has a UUID, label, URL, zero-based position and hidden flag. New links are visible and appended. Hidden links retain their position. Deleting a link closes the gap. Moving swaps adjacent positions and does nothing at either boundary.

Writes acquire a transaction-scoped advisory lock shared by all service instances. A deferred unique constraint permits position swaps within the transaction. The migration runs at startup under the same lock. The database user needs permission to create the schema and table on first startup.

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string, required |
| `INTERNAL_KEY` | Shared C6 key sent as `X-Internal-Key`, required |
| `PORT` | HTTP port, default `4003` |
| `AUTH_SERVICE_URL` | C2 base URL, default `http://auth-service:4001` |
| `REPORT_SERVICE_URL` | C6 base URL, default `http://report-service:4006` |
| `REQUEST_TIMEOUT_MS` | HTTP client timeout, default `2000` |

Set the base URLs to reachable service addresses for your environment. C2 receives `POST /auth/verify` with `{ "token": "..." }`. C6 receives `POST /clicks` with `linkId`, `linkLabel`, `clickedAt`, `country` and `device`. The country comes from `X-Country-Code` or `X-Country`, and defaults to `unknown`. Device is inferred from the user agent as `mobile`, `tablet`, `desktop` or `unknown`. No IP address is sent. Configure a trusted gateway to replace client-supplied country headers if accurate country data is needed.

Click delivery is best effort. The redirect does not wait for C6, and a failed request is logged. There is no durable retry queue, so a failed request may lose a click.

Both upstream clients reject HTTP redirects and have a configurable timeout. This prevents forwarding tokens or the internal key to a redirected origin.

## Integration handoff

### C2 authentication

C4 calls the direct C2 base URL with `POST /auth/verify`, JSON content type and body `{ "token": "<JWT>" }`. C2's OpenAPI contract and route make this endpoint public and require no `X-Internal-Key`. Success is 200 with `{ "userId": "<UUID>", "role": "admin" | "editor" }`. An invalid or expired token returns 401. C4 returns 502 if C2 is unavailable or returns an invalid response.

### C6 click intake

The shared specification defines `POST /clicks` with `linkId`, `linkLabel`, `clickedAt`, `country` and `device`, authenticated with `X-Internal-Key`. C4 sends an ISO timestamp and the configured `INTERNAL_KEY` as that header. Confirm the final payload constraints, accepted device values and shared key with M5 when C6 is available. No C6 OpenAPI contract was present at review time.

### Gateway and Compose

M1 or the integration owner must add the C4 container to root Compose using `./services/linkhub-service`, port `4003`, a PostgreSQL `DATABASE_URL`, `AUTH_SERVICE_URL=http://auth-service:4001`, `REPORT_SERVICE_URL` pointing to the agreed C6 base URL, and `INTERNAL_KEY` shared with C6. Wait for the database health check before starting C4. Keep the key in environment configuration.

Suggested gateway mappings for M1 to confirm with M6

| Gateway path | C4 upstream path |
| --- | --- |
| `/api/links` | `http://linkhub-service:4003/links` |
| `/api/links/...` | `http://linkhub-service:4003/links/...` |
| `/api/links/health` | `http://linkhub-service:4003/health` |
| `/api/go/...` | `http://linkhub-service:4003/go/...` |

Use exact matches for `/api/links` and the health path, and prefix mappings for the remaining paths. The current commented gateway example strips the `/links` prefix. Its C6 example uses port 4005 while C4 defaults to 4006. M1 and M5 must agree on the C6 port and set `REPORT_SERVICE_URL` explicitly. If country accuracy is required, M1 should replace client-supplied country headers with trusted values at the gateway.

## Run locally

Use Node.js 22 and PostgreSQL. In this directory, run `npm ci`, then set the environment variables. For example, in PowerShell, using your own local database and key

```powershell
$env:DATABASE_URL = "postgres://user:password@localhost:5432/linkhub"
$env:INTERNAL_KEY = "local-development-key"
$env:AUTH_SERVICE_URL = "http://localhost:4001"
$env:REPORT_SERVICE_URL = "http://localhost:4006"
npm run dev
```

Use a real C2 token in `Authorization: Bearer <token>` for management requests. Public requests use `GET /links` and `GET /go/{id}`. The latter returns a 302 for visible links and 404 for hidden or missing links.

For a production build, run `npm run build` followed by `npm start`.

## Tests

Run `npm run typecheck`, `npm run build` and `npm test`. Unit and HTTP tests use an in-memory repository and mock the external clients. Client security tests also use local HTTP servers. To test PostgreSQL ordering, set `TEST_DATABASE_URL` to a dedicated disposable PostgreSQL database with an empty `linkhub.links` table and run `npm test`. The test creates the schema if needed and removes its own test links afterward. Never point it at a shared or production database.

## Docker

Build from this directory with `docker build -t linkhub-service .`. Run the image with `DATABASE_URL`, `INTERNAL_KEY`, `AUTH_SERVICE_URL` and `REPORT_SERVICE_URL` set to addresses reachable from the container. Publish port 4003 or set `PORT` to match your environment.
