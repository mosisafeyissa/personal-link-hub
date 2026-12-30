# Cross-Service Integration Tests

Shell-based integration suite ([run.sh](run.sh)) using `curl` and `jq` against the running `nginx` gateway (`http://localhost:8080`) and Mailpit API (`http://127.0.0.1:8025`).

## Flows Checked

1. **Auth & Role Enforcement:** Logs in as `admin`, creates an `editor`, verifies `editor` receives `403` and unauthenticated requests receive `401` on `/api/users`, `/api/report/clicks`, and `/api/notify/messages`.
2. **Content & Link Hub:** `editor` updates `/api/content/profile` and creates a link (`POST /api/links`).
3. **Click Reporting (`flow a`):** Hits `GET /go/{id}` (`302`) and polls `GET /api/report/clicks?groupBy=link` until the click is recorded and `total === sum(rows)`.
4. **Fault Tolerance (`flow d`):** Stops `report-service` and verifies `GET /go/{id}` still returns `302`, then restarts `report-service`.
5. **Contact & Mailpit (`flow b`):** Submits `POST /api/notify/contact` (`201`), verifies the message in Mailpit (`ReplyTo`) and `GET /api/notify/messages`.
6. **Web SSR (`flow e`):** Fetches `GET /` and verifies the created profile name is rendered.

## How to Run

Start the stack first (`cp .env.example .env && docker compose up --build -d`), then run from the repository root:

```bash
REQUIRE_ALL=1 bash tests/integration/run.sh
```

**Environment Variables:**
- `BASE_URL` (default `http://localhost:8080`)
- `MAILPIT_URL` (default `http://127.0.0.1:8025`)
- `REQUIRE_ALL` (`0` skips optional services if absent; `1` fails if any service is missing — used in CI)
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` (loaded automatically from `.env` if present)
