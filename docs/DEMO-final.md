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

---

# Full Stack Live Docker Demo (`feature/wire-all`)

- **Date:** 2026-12-29
- **Environment:** GitHub Codespace `literate-goggles-j6gpg69pq4qhp4wp` on `feature/wire-all`
- **Admin login latency (`curl -w "%{time_total}"`):** `0.091032 s` (~91 ms, under 500 ms spec target)

## Containers Running (`docker compose ps` — All 9 Containers)

| Container | Image / Service | Status | Ports |
|---|---|---|---|
| `personal-link-hub-db-1` | `postgres:16-alpine` (`db`) | Up (healthy) | `5432/tcp` |
| `personal-link-hub-mailpit-1` | `axllent/mailpit` (`mailpit`) | Up (healthy) | `1025/tcp, 1110/tcp, 127.0.0.1:8025->8025/tcp` |
| `personal-link-hub-auth-service-1` | `auth-service` | Up (healthy) | `4001/tcp` |
| `personal-link-hub-content-service-1` | `content-service` | Up (healthy) | `4002/tcp` |
| `personal-link-hub-linkhub-service-1` | `linkhub-service` | Up (healthy) | `4003/tcp` |
| `personal-link-hub-report-service-1` | `report-service` | Up (healthy) | `4006/tcp` |
| `personal-link-hub-notification-service-1` | `notification-service` | Up (healthy) | `4004/tcp` |
| `personal-link-hub-web-1` | `web` | Up (healthy) | `3000/tcp` |
| `personal-link-hub-gateway-1` | `nginx:alpine` (`gateway`) | Up | `0.0.0.0:8080->80/tcp, [::]:8080->80/tcp` |

## Pass / Fail Table (`feature/wire-all` Live Scenario)

| Check | Result | Status |
|---|---|---|
| `docker compose config` & `nginx -t` | Config valid; `nginx: configuration file /etc/nginx/nginx.conf test is successful` | PASS |
| `REQUIRE_ALL=1 bash tests/integration/run.sh` | All flows (auth, content, linkhub, report, notification, Mailpit, web) passed, exit 0 | PASS |
| Health checks (`/api/auth/health`, `/api/content/health`, `/api/links/health`, `/api/report/health`, `/api/notify/health`, `/healthz`) | All 6 returned HTTP `200` `{"status":"ok"}` | PASS |
| Admin login (`POST /api/auth/login`, timed) | Token `<jwt>` issued in `0.091032 s` | PASS |
| Create editor (`POST /api/users`) & editor login | HTTP `201`, editor `<jwt>` issued | PASS |
| Editor `PUT /api/content/profile`, `POST /api/content/cv-items`, `POST /api/content/projects` | `200`, `201`, `201` | PASS |
| Links: create 3, `POST /move` up, `PATCH /visibility` hidden | `200`, `200` | PASS |
| Public site `GET /` & `/go/{id}` (`302`) & hidden `/go/{id}` (`404`) | `GET /` -> `200` (contains `Demo User`); 3x `/go/{id}` -> `302`; hidden -> `404` | PASS |
| Report `groupBy=day,link,country,device` & filters (`from,to,country,device`) | All `200`, `total=8`, `sum(rows)=8` | PASS |
| Report export `xlsx` (`6776` bytes, `PK`) & `pdf` (`1626` bytes, `%PDF`) + `exceljs` row check | Both `200`; `exceljs` Total=`8` == JSON Total=`8` | PASS |
| Contact form -> Mailpit API (`To`, `Reply-To`) | HTTP `201` `{"stored":true,"emailed":true}`, Mailpit matching `ReplyTo` >= 1 | PASS |
| Contact honeypot (`website` non-empty) | HTTP `201`, Mailpit total unchanged (`2` -> `2`) | PASS |
| Contact rate limit (4th submission within 1 hour) | HTTP `429` | PASS |
| Protected routes (`/api/users`, `/api/report/clicks`, `/api/report/export?format=xlsx`, `/api/notify/messages`) | Editor -> `403`, unauthenticated -> `401` on all 4 | PASS |
| External `POST /api/report/clicks` & `POST /clicks`; internal wrong `X-Internal-Key` | External `403` / `404` (blocked); internal wrong key -> `401` | PASS |
| Restart stateful services + gateway reload | All 5 health `200`; `visible links=6`, `report total=8`, `messages count=4` persisted | PASS |
| Stop `report-service` -> `/go/{id}` | HTTP `302` (visitor redirect unaffected) | PASS |
| Stop `mailpit` -> `POST /api/notify/contact` | HTTP `201` `{"stored":true,"emailed":false}` | PASS |
| Host port reachability (`ss -tln`) | Only `0.0.0.0:8080` / `[::]:8080` and `127.0.0.1:8025` exposed | PASS |
| Playwright E2E (`web-e2e/tests/demo.spec.ts` against `http://localhost:8080`) | `1 passed (11.2s)`, 11 screenshots captured | PASS |

## Playwright E2E Screenshots (`docs/screenshots/final/`)

- `01-admin-menu.png`
- `02-editor-created.png`
- `03-editor-not-allowed.png`
- `04-content-saved.png`
- `05-links-managed.png`
- `06-public-site.png`
- `07-contact-429.png`
- `08-admin-messages.png`
- `09-admin-report.png`
- `10a-mobile-public.png`
- `10b-mobile-admin-links.png`
