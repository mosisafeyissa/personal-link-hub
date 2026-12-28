# Final Integration Audit & Live Docker Demo (`main` @ `a061b31`)

- **Date:** 2026-12-28
- **Environment:** GitHub Codespace `laughing-space-barnacle-v45j54wjw7p2w7rr` on `main` (`a061b31`)
- **Admin login latency (`curl -w "%{time_total}"`):** `0.082604 s` (~83 ms, under 500 ms spec target)

## Containers Running on `main`

| Container | Status | Port |
|---|---|---|
| `db` (`postgres:16-alpine`) | Up (healthy) | `5432/tcp` |
| `auth-service` | Up (healthy) | `4001/tcp` |
| `content-service` | Up (healthy) | `4002/tcp` |
| `linkhub-service` | Up (healthy) | `4003/tcp` |
| `gateway` (`nginx:alpine`) | Up | `0.0.0.0:8080->80/tcp` |

*(Note: `report-service`, `notification-service`, `mailpit`, and `web` exist in the repository on `main`, but are not yet wired into `docker-compose.yml`, `gateway/nginx.conf`, or `.env.example` on `main`.)*

## Pass / Fail Table (`main` Live Scenario)

| Check | Result | Status |
|---|---|---|
| `docker compose up --build -d` & `nginx -t` | 5 containers healthy/up; `nginx -t` syntax ok | PASS |
| Health (`/api/auth/health`, `/api/content/health`, `/api/links/health`) | All 3 returned `{"status":"ok"}` | PASS |
| Admin login (`POST /api/auth/login`) | Token issued, `0.082604 s` | PASS |
| Create editor (`POST /api/users`) & editor login | `HTTP 201`, editor token issued | PASS |
| Editor `PUT /profile`, `POST /cv-items`, `POST /projects` | `200`, `201`, `201` | PASS |
| Links: create 3, move up, hide 1, `/go/{id}` `302` & hidden `404` | Visible count `3` (incl. 1 from `run.sh`), hidden `/go/{id}` -> `404` | PASS |
| Role checks (`editor GET /api/users -> 403`, `unauth -> 401`) | `403` and `401` | PASS |
| Restart `auth-service`, `content-service`, `linkhub-service` | Profile `Audit Owner` and `3` visible links persisted | PASS |
| Report / Notification / Mailpit / Web E2E flows | Skipped (not wired in `main`'s `docker-compose.yml` & `nginx.conf` yet) | SKIPPED (GAP) |
