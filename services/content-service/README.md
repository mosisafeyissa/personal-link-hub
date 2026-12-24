# C3: Content Service (`content-service`)

- **Component ID:** C3
- **Owner:** M2
- **Kind:** New component (Node.js 22, TypeScript, Express, PostgreSQL)
- **OpenAPI Contract:** [openapi.yaml](./openapi.yaml)
- **Container Port:** `4002` (exposed via API Gateway at `/api/content/*`)

---

## 1. Responsibilities

`content-service` stores, validates, and serves the portfolio owner's public content:

1. **Profile:** Single-record owner profile (`name`, `title`, `bio`, `photoUrl`, `contactEmail`).
2. **CV Items:** Categorized resume entries (`education`, `experience`, `skill`) with dates and descriptions.
3. **Projects:** Portfolio projects with optional links/images and explicit display ordering (`position`).

In accordance with the system's encapsulation rules, `content-service` owns only the `content` PostgreSQL schema and never reads or writes another service's database tables.

---

## 2. Internal Architecture

The service follows a layered architecture with dependency injection so business rules and HTTP routes can be tested without a live database or `auth-service`:

| Layer | File | Responsibility |
|-------|------|----------------|
| Entrypoint | `src/index.ts` | Validates `AUTH_SERVICE_URL` / `DATABASE_URL`, runs startup migrations, wires dependencies, starts Express on `PORT` (`4002`). |
| App Factory | `src/app.ts` | Configures JSON parsing, `GET /health`, content routes, and centralized `AppError` handling. |
| Routes | `src/routes/contentRoutes.ts` | Maps HTTP endpoints (`/profile`, `/cv-items`, `/projects`) to `ContentService` and applies `requireRole` on write routes. |
| Auth Middleware | `src/middleware/requireAuth.ts` | Extracts `Authorization: Bearer <token>`, delegates verification to `TokenVerifier`, and enforces `admin` or `editor` role. |
| Token Client | `src/services/tokenVerifier.ts` | `TokenVerifier` interface and `HttpTokenVerifier` implementation calling `POST ${AUTH_SERVICE_URL}/auth/verify`. |
| Domain Service | `src/services/contentService.ts` | Enforces all input validation, date/URL/UUID checks, project sorting, and `404 NOT_FOUND` handling. |
| Repository | `src/repositories/contentRepository.ts`, `src/repositories/postgresContentRepository.ts` | `ContentRepository` interface and PostgreSQL implementation querying `content.*` tables. |
| Database | `src/db/pool.ts`, `src/db/migrate.ts` | Creates `pg` pool and ensures `content` schema and tables exist on startup. |
| Errors & Types | `src/errors/appError.ts`, `src/types/content.ts` | Shared `AppError` (`VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`) and TypeScript domain types. |

---

## 3. Provided Interface (`ContentApi`)

All endpoints return camelCase JSON and use the standard error format:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "contactEmail is not valid" } }
```

| Method & Path | Gateway Path | Access | Purpose | Success Status |
|---------------|--------------|--------|---------|----------------|
| `GET /health` | `GET /api/content/health` | Public | Service health check (`{ "status": "ok" }`) | `200` |
| `GET /profile` | `GET /api/content/profile` | Public | Retrieve owner profile | `200` |
| `PUT /profile` | `PUT /api/content/profile` | `admin`, `editor` | Create or update owner profile | `200` |
| `GET /cv-items` | `GET /api/content/cv-items` | Public | List all CV items | `200` |
| `POST /cv-items` | `POST /api/content/cv-items` | `admin`, `editor` | Add a CV item | `201` |
| `PUT /cv-items/{id}` | `PUT /api/content/cv-items/{id}` | `admin`, `editor` | Update a CV item by UUID | `200` |
| `DELETE /cv-items/{id}` | `DELETE /api/content/cv-items/{id}` | `admin`, `editor` | Delete a CV item by UUID | `204` |
| `GET /projects` | `GET /api/content/projects` | Public | List all projects sorted by `position` ascending | `200` |
| `POST /projects` | `POST /api/content/projects` | `admin`, `editor` | Add a project | `201` |
| `PUT /projects/{id}` | `PUT /api/content/projects/{id}` | `admin`, `editor` | Update a project by UUID | `200` |
| `DELETE /projects/{id}` | `DELETE /api/content/projects/{id}` | `admin`, `editor` | Delete a project by UUID | `204` |

---

## 4. Required Interfaces

1. **`TokenVerify` (provided by C2 `auth-service`):**
   - Calls `POST ${AUTH_SERVICE_URL}/auth/verify` with `{ "token": "<jwt>" }`.
   - Expects `{ "userId": "<uuid>", "role": "admin" | "editor" }` (`200`) or `401`.
2. **PostgreSQL (`content` schema):**
   - `content.profile` — singleton row (`id = 1`) storing `name`, `title`, `bio`, `photo_url`, `contact_email`, `updated_at`.
   - `content.cv_items` — `id` (UUID), `type` (`education` | `experience` | `skill`), `title`, `place`, `start_date` (`DATE`), `end_date` (`DATE`, nullable), `description`, `created_at`, `updated_at`.
   - `content.projects` — `id` (UUID), `title`, `description`, `url` (nullable), `image_url` (nullable), `position` (`INT >= 0`), `created_at`, `updated_at`.

---

## 5. Component Contract (4 Levels)

- **Syntactic:**
  - OpenAPI 3.0.3 contract in `services/content-service/openapi.yaml`.
  - All payloads use `application/json` with camelCase field names and ISO `YYYY-MM-DD` date strings for CV items.
- **Behavioral:**
  - **Authentication & Authorization:** All `PUT`, `POST`, and `DELETE` endpoints require a valid Bearer token (`401 UNAUTHORIZED` if missing/invalid) with role `admin` or `editor` (`403 FORBIDDEN` otherwise). Public `GET` endpoints require no token.
  - **Validation (`400 VALIDATION_ERROR`):**
    - Required non-empty strings (`name`, `title`, `contactEmail` on profile; `title`, `place`, `startDate` on CV items; `title` on projects).
    - `contactEmail` must be a valid email format.
    - Optional URLs (`photoUrl`, `url`, `imageUrl`), when provided, must start with `http://` or `https://` and parse as valid URLs.
    - CV item `type` must be `education`, `experience`, or `skill`.
    - CV item `startDate` and optional `endDate` must be valid `YYYY-MM-DD` calendar dates, and `endDate` must not be before `startDate`.
    - Project `position` must be a non-negative integer (`>= 0`).
    - Path `:id` parameters must be valid UUIDs.
  - **Ordering & Defaults:**
    - `GET /profile` returns an empty default profile object if none has been saved yet.
    - `GET /projects` always returns projects sorted by `position` ascending.
    - Updating or deleting a non-existent CV item or project returns `404 NOT_FOUND`.
- **Synchronization:**
  - Stateless request handling; last write wins per record.
  - Token verification is performed synchronously against `auth-service` on write requests.
- **Quality of Service:**
  - Target response time under 300 ms for public read endpoints.

---

## 6. Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `PORT` | No (default `4002`) | HTTP port the service listens on |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `AUTH_SERVICE_URL` | Yes | Base URL of `auth-service` (e.g., `http://auth-service:4001`) |

---

## 7. Testing & Verification

Unit and HTTP route tests live in `tests/` (`FakeContentRepository` + `MockTokenVerifier` + Supertest) and cover:
- `GET /health`
- Public `GET /profile`, `GET /cv-items`, `GET /projects` (including ascending `position` order)
- Authenticated `admin` and `editor` writes
- `401 UNAUTHORIZED` and `403 FORBIDDEN` enforcement
- `400 VALIDATION_ERROR` for invalid URLs, emails, CV types, date ranges (`endDate < startDate`), and negative project positions
- `404 NOT_FOUND` for unknown UUIDs

Run locally from `services/content-service/`:

```bash
npm install
npm run typecheck
npm run build
npm test
```
