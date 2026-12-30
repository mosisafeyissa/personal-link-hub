# Link Hub Service (C4)

Ordered link management and public `/go/{id}` redirect service with asynchronous click reporting.

- **Component ID:** C4
- **Owner:** Mitiku Tadesse
- **Kind:** New component (reuses `express`, `pg`)

## Responsibilities

- Maintain an ordered list of links (`position >= 0`) with contiguous positions on create, move (`up`/`down`), and delete.
- Support hiding and showing links (`hidden` flag) without losing position order.
- Resolve `GET /go/:id` with HTTP `302` (`Location`) for visible links and `404` for hidden or unknown links.
- Emit click events asynchronously to `report-service` without blocking or failing visitor redirects when `report-service` is down.

## Provided Interface

| Method | Service Path | Role Allowed | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Liveness check (`{"status":"ok"}`) |
| `GET` | `/links` | Public | List visible links in position order |
| `GET` | `/links/all` | `admin`, `editor` | List all links including hidden ones |
| `POST` | `/links` | `admin`, `editor` | Append a visible link |
| `PUT` | `/links/:id` | `admin`, `editor` | Update a link's label or URL |
| `DELETE` | `/links/:id` | `admin`, `editor` | Delete a link and close the position gap |
| `POST` | `/links/:id/move` | `admin`, `editor` | Move a link one position (`up` or `down`) |
| `PATCH` | `/links/:id/visibility` | `admin`, `editor` | Set `hidden` (`true` / `false`) |
| `GET` | `/go/:id` | Public | Redirect (`302`) to visible link URL and report click |

**Matching Gateway Paths (`http://localhost:8080`):**
- `GET /api/links/health` -> `/health`
- `GET, POST /api/links` -> `/links`
- `/api/links/*` -> `/links/*` (`/api/links/all`, `/api/links/{id}`, `/api/links/{id}/move`, `/api/links/{id}/visibility`)
- `GET /go/{id}` -> `/go/{id}`

## Required Interface

- **Authentication Service (`AUTH_SERVICE_URL`):** Calls `POST /auth/verify` to authenticate `admin`/`editor` writes and `GET /links/all`.
- **Report Service (`REPORT_SERVICE_URL`):** Sends `POST /clicks` with `X-Internal-Key: <INTERNAL_KEY>` after a `302` redirect.
- **PostgreSQL (`pg`):** Stores links in `linkhub.links` using advisory transaction locks (`pg_advisory_xact_lock`) for safe ordering.

## Configuration

| Variable | Required / Default | Meaning |
|---|---|---|
| `PORT` | Default `4003` | HTTP listening port |
| `DATABASE_URL` | Required | PostgreSQL connection string |
| `INTERNAL_KEY` | Required | Shared secret sent in `X-Internal-Key` to `report-service` |
| `AUTH_SERVICE_URL` | Default `http://auth-service:4001` | Base URL of `auth-service` |
| `REPORT_SERVICE_URL` | Default `http://report-service:4006` | Base URL of `report-service` |
| `REQUEST_TIMEOUT_MS` | Default `2000` | HTTP timeout for upstream auth/report calls |

## Data

- **Schema:** `linkhub`
- **Table:** `linkhub.links` (`id`, `label` 1–60 chars, `url`, `position` unique deferrable `>= 0`, `hidden` default `false`)

## Run

**With Docker Compose (from repository root):**

```bash
docker compose up --build -d linkhub-service
```

**Locally with npm:**

```bash
cd services/linkhub-service
npm ci
npm run dev      # tsx watch src/index.ts
npm run build    # tsc -> dist/
npm start        # node dist/index.js
```

## Tests

```bash
cd services/linkhub-service
npm test
```

- **Real test count:** `28 passed | 1 skipped` across 6 test files (`tests/clients.test.ts`: 4, `tests/clientSecurity.test.ts`: 2, `tests/linkValidation.test.ts`: 11, `tests/pool.test.ts`: 1, `tests/routes.test.ts`: 10; `tests/postgres.test.ts`: 1 skipped when `DATABASE_URL` is unset).
- **Coverage:** Link validation, ordering/move/visibility/delete routes, upstream timeout and redirect-stripping security, and PostgreSQL integration (when `DATABASE_URL` is provided).

## Contract

- **OpenAPI specification:** [openapi.yaml](openapi.yaml)
- **Error format:** `{"error":{"code":"...","message":"..."}}` (`VALIDATION_ERROR` 400, `UNAUTHORIZED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `PROVIDER_ERROR` 502, `INTERNAL_ERROR` 500).
- **Design decisions:**
  - Click reporting is fire-and-forget with a short timeout (`REQUEST_TIMEOUT_MS`) so visitor redirects succeed even when `report-service` is stopped.
  - `DEFERRED` unique constraint + advisory lock prevent race conditions when swapping positions.

## Limitations and Ideas

- Clicks occurring while `report-service` is offline are dropped rather than queued in a retry buffer.
- Country detection relies on upstream proxy headers (`cf-ipcountry` / `x-country`) and defaults to `unknown` locally.
