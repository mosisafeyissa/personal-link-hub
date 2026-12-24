# Live Docker Demo Results (`feature/wire-linkhub`)

- **Date:** 2026-12-24
- **Environment:** GitHub Codespace `animated-space-bassoon-9vxgxvwgwrxf7v67` (`Docker 29.9.2-2`, `Docker Compose v5.6.1`)
- **Login latency (`curl -w "%{time_total}"`):** `0.108715 s` (~109 ms, under 500 ms spec target)

## Pass / Fail Summary

| Step | Scenario | Expected | Actual | Status |
|---|---|---|---|---|
| 9 | `docker compose up --build -d` & `ps` | All containers healthy/up | `db`, `auth-service`, `content-service`, `linkhub-service` healthy; `gateway` up on `8080` | PASS |
| 10 | `docker compose exec gateway nginx -t` | Syntax ok | `nginx: configuration file /etc/nginx/nginx.conf test is successful` | PASS |
| 11a | Health checks (`/api/auth/health`, `/api/content/health`, `/api/links/health`) | `{"status":"ok"}` | All 3 returned `{"status":"ok"}` | PASS |
| 11b | Admin `POST /api/auth/login` + timing | Token + role `admin`, `< 0.5 s` | `role: "admin"`, `time_total: 0.108715 s` | PASS |
| 11c | `GET /api/auth/me` | `userId`, `email`, `role: admin` | `{"userId":"409cc133-...","email":"admin@example.com","role":"admin"}` | PASS |
| 11d | `POST /api/users` (editor) + editor login | `201` + editor token | `HTTP 201`, editor token issued | PASS |
| 11e | Editor `PUT /profile`, `POST /cv-items`, `POST /projects` + public `GET` | `200`/`201` + public `200` | Profile `200`, CV `201`, Project `201`; public GETs returned created records | PASS |
| 11f | Editor `GET /api/users` & unauthenticated `POST /api/links` | `403` and `401` | `403 FORBIDDEN` and `401 UNAUTHORIZED` | PASS |
| 11g | Create 3 links, move up/down, hide 1, public `GET /api/links` | Only 2 visible links in new order | Returned `Portfolio` (pos 0), `GitHub` (pos 1); hidden link excluded | PASS |
| 11h | `GET /go/{id}` (visible vs hidden) | `302` + `Location`, then `404` | `302 Found` (`Location: https://github.com/example`); hidden -> `404 NOT_FOUND` | PASS |
| 11i | `DELETE /api/users/{lastAdmin}` & unknown ID | `400` and `404` | `400 VALIDATION_ERROR` and `404 NOT_FOUND` | PASS |
| 11j | `docker compose restart auth-service` + login | Login still works | `{"role":"admin","hasToken":true}` | PASS |
| 12 | `linkhub-service` `tests/postgres.test.ts` against compose DB | Passes with real Postgres | `Test Files 6 passed (6), Tests 29 passed (29)` (`postgres.test.ts` 106 ms) | PASS |

## Commands & Sample Outputs

```bash
cp .env.example .env
docker compose up --build -d
docker compose ps
docker compose exec -T gateway nginx -t
```

```text
nginx: the configuration file /etc/nginx/nginx.conf syntax is ok
nginx: configuration file /etc/nginx/nginx.conf test is successful
```

```bash
# 11a-11c: Health, admin login timing, and /auth/me
curl -sS http://localhost:8080/api/auth/health
# {"status":"ok"}

curl -sS -w "\nTIME_TOTAL:%{time_total}" -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASSWORD\"}"
# {"token":"<jwt>","role":"admin"}
# TIME_TOTAL:0.108715

# 11g-11h: Links ordering, hiding, and redirect
curl -sS http://localhost:8080/api/links
# [{"id":"0e18efcb-...","label":"Portfolio","url":"https://example.com/portfolio","position":0,"hidden":false},{"id":"7e6751df-...","label":"GitHub","url":"https://github.com/example","position":1,"hidden":false}]

curl -sS -i "http://localhost:8080/go/$L1"
# HTTP/1.1 302 Found
# Location: https://github.com/example

# 11j: Restart resilience
docker compose restart auth-service
# Login after restart: {"role":"admin","hasToken":true}

# 12: Real PostgreSQL integration test (after truncating demo links)
TEST_DATABASE_URL="postgres://$POSTGRES_USER:$POSTGRES_PASSWORD@$DB_IP:5432/$POSTGRES_DB" npm test
# Test Files  6 passed (6) | Tests  29 passed (29)
```
