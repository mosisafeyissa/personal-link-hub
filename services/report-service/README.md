# Report Service (C6)

Click intake, SQL-aggregated analytics reporting, and Excel/PDF export service for Personal Link Hub.

- **Component ID:** C6
- **Owner:** Nardos Bisrat
- **Kind:** New component (reuses `express`, `pg`, `exceljs`, `pdfkit`)

## Responsibilities

- Accept internal click events (`POST /clicks`) authenticated via `X-Internal-Key` without storing IP addresses or personal data.
- Aggregate clicks in PostgreSQL (`GROUP BY`) by `day`, `link`, `country`, or `device` with inclusive date and dimension filters.
- Stream formatted Excel (`.xlsx`) and PDF (`.pdf`) report downloads matching the JSON query totals.
- Restrict all reporting and export endpoints to the `admin` role.

## Provided Interface

| Method | Service Path | Role Allowed | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Liveness check (`{"status":"ok"}`) |
| `POST` | `/clicks` | Internal (`X-Internal-Key`) | Store one click event (`201`); never exposed on gateway |
| `GET` | `/reports/clicks` | `admin` | Query aggregated clicks (`groupBy`, `from`, `to`, `linkId`, `country`, `device`) |
| `GET` | `/reports/clicks/export` | `admin` | Download report as `format=xlsx` or `format=pdf` |

**Matching Gateway Paths (`http://localhost:8080`):**
- `GET /api/report/health` -> `/health`
- `GET /api/report/clicks` -> `/reports/clicks`
- `GET /api/report/export` -> `/reports/clicks/export`
- `POST /clicks` is **not** routed through the gateway.

## Required Interface

- **Authentication Service (`AUTH_SERVICE_URL`):** Calls `POST /auth/verify` to validate bearer tokens and enforce the `admin` role.
- **PostgreSQL (`pg`):** Stores and aggregates click rows in `report.clicks`.

## Configuration

| Variable | Required / Default | Meaning |
|---|---|---|
| `PORT` | Default `4006` | HTTP listening port |
| `DATABASE_URL` | Required | PostgreSQL connection string |
| `AUTH_SERVICE_URL` | Required | Base URL of `auth-service` |
| `INTERNAL_KEY` | Required | Expected value of `X-Internal-Key` on `POST /clicks` |
| `REQUEST_TIMEOUT_MS` | Default `2000` | Timeout for `auth-service` verification calls |

## Data

- **Schema:** `report`
- **Table:** `report.clicks` (`id`, `link_id`, `link_label`, `clicked_at`, `country`, `device`, `created_at`), indexed by `idx_report_clicks_clicked_at` on `clicked_at`.

## Run

**With Docker Compose (from repository root):**

```bash
docker compose up --build -d report-service
```

**Locally with npm:**

```bash
cd services/report-service
npm ci
npm run dev      # tsx watch src/index.ts
npm run build    # tsc -> dist/
npm start        # node dist/index.js
```

**Synthetic demo seed (`src/seed.ts`):**

```bash
cd services/report-service
DATABASE_URL=postgres://... npm run seed
```

*(Refuses to run if `NODE_ENV=production`.)*

## Tests

```bash
cd services/report-service
npm test
```

- **Real test count:** `18 passed` across 1 test file (`tests/report.test.ts`).
- **Coverage:** Internal key `401`, click payload validation, `country` defaulting to `unknown`, all `groupBy` options and filters, reversed/malformed date `400`, `403`/`401` role enforcement, `total === sum(rows)`, `xlsx` content verification via `exceljs`, `pdf` export headers, and `NODE_ENV=production` seed guard (no database required).

## Contract

- **OpenAPI specification:** [openapi.yaml](openapi.yaml)
- **Error format:** `{"error":{"code":"...","message":"..."}}` (`VALIDATION_ERROR` 400, `UNAUTHORIZED` 401, `FORBIDDEN` 403).
- **Design decisions:**
  - `ClickRepository` interface isolates PostgreSQL `GROUP BY` queries from HTTP routes and export builders.
  - Both `.xlsx` and `.pdf` files are generated in memory and streamed directly with `Content-Disposition: attachment`.

## Limitations and Ideas

- Does not deduplicate rapid repeated clicks from the same visitor session (intentional to avoid tracking cookies or IPs).
- Pre-aggregated daily rollups could be added if click volume grows beyond direct `GROUP BY` queries.
