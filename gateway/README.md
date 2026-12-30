# API Gateway (`nginx`)

Single public entry point (`http://localhost:8080` -> container port `80`) routing external HTTP traffic to `web` and the five backend services in [nginx.conf](nginx.conf).

## Location Order and Why Fallback Is Last

nginx selects locations in strict precedence:

1. **Exact-match locations (`location = ...`) — highest priority:**
   - `/api/auth/health`, `/api/users`
   - `/api/content/health`
   - `/api/links/health`, `/api/links`
   - `/api/report/health`, `/api/report/clicks` (`GET` only), `/api/report/export` (`GET` only)
   - `/api/notify/health`, `/api/notify/contact` (`POST` only), `/api/notify/messages` (`GET` only)
2. **Prefix locations (`location /api/.../` and `location /go/`) — longer prefix beats `/`:**
   - `/api/auth/` -> `auth-service:4001/auth/`
   - `/api/users/` -> `auth-service:4001/users/`
   - `/api/content/` -> `content-service:4002/`
   - `/api/links/` -> `linkhub-service:4003/links/`
   - `/go/` -> `linkhub-service:4003/go/`
3. **Fallback (`location /`) — last:**
   - Proxies `/`, `/login`, `/admin/*`, `/_next/*`, and `/healthz` to `web:3000`. Placed last as the shortest prefix so it never captures `/api/*` or `/go/*`.

## Internal-Only Routes

`POST /clicks` on `report-service` is internal-only (`X-Internal-Key`) and is not routed by `nginx.conf`. `GET /api/report/clicks` rejects non-`GET` methods via `limit_except GET { deny all; }`.

## Operational Note

`nginx` resolves upstream container hostnames at startup. If you restart a backend container (`docker compose restart <service>`), run `docker compose restart gateway` so nginx picks up any new container IP.
