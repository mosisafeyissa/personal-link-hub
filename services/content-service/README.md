# Content Service (C3)

Profile, CV items, and projects management service for Personal Link Hub.

- **Component ID:** C3
- **Owner:** Nahom Hailu
- **Kind:** New component (reuses `express`, `pg`)

## Responsibilities

- Store and serve the owner's public profile (`name`, `title`, `bio`, `photoUrl`, `contactEmail`).
- Manage CV entries grouped by `education`, `experience`, and `skill` with date-order validation (`endDate >= startDate`).
- Manage ordered portfolio projects with optional external/image URL validation (`http://` or `https://`).
- Restrict all write operations (`PUT`, `POST`, `DELETE`) to `admin` and `editor` roles.

## Provided Interface

| Method | Service Path | Role Allowed | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Liveness check (`{"status":"ok"}`) |
| `GET` | `/profile` | Public | Fetch owner profile |
| `PUT` | `/profile` | `admin`, `editor` | Update owner profile |
| `GET` | `/cv-items` | Public | List CV items |
| `POST` | `/cv-items` | `admin`, `editor` | Create a CV item |
| `PUT` | `/cv-items/:id` | `admin`, `editor` | Update a CV item |
| `DELETE` | `/cv-items/:id` | `admin`, `editor` | Delete a CV item |
| `GET` | `/projects` | Public | List projects |
| `POST` | `/projects` | `admin`, `editor` | Create a project |
| `PUT` | `/projects/:id` | `admin`, `editor` | Update a project |
| `DELETE` | `/projects/:id` | `admin`, `editor` | Delete a project |

**Matching Gateway Paths (`http://localhost:8080`):**
- `GET /api/content/health` -> `/health`
- `/api/content/*` -> `/*` (for example `/api/content/profile`, `/api/content/cv-items`, `/api/content/projects`)

## Required Interface

- **Authentication Service (`AUTH_SERVICE_URL`):** Calls `POST /auth/verify` via `HttpTokenVerifier` to validate bearer tokens on protected routes.
- **PostgreSQL (`pg`):** Stores content in the `content` schema.

## Configuration

| Variable | Required / Default | Meaning |
|---|---|---|
| `PORT` | Default `4002` | HTTP listening port |
| `DATABASE_URL` | Required | PostgreSQL connection string |
| `AUTH_SERVICE_URL` | Required | Base URL of `auth-service` (startup exits if missing) |

## Data

- **Schema:** `content`
- **Tables:**
  - `content.profile` (`id` fixed to `1`, `name`, `title`, `bio`, `photo_url`, `contact_email`, `updated_at`)
  - `content.cv_items` (`id`, `type` in `('education','experience','skill')`, `title`, `place`, `start_date`, `end_date`, `description`, `created_at`, `updated_at`)
  - `content.projects` (`id`, `title`, `description`, `url`, `image_url`, `position`, `created_at`, `updated_at`)

## Run

**With Docker Compose (from repository root):**

```bash
docker compose up --build -d content-service
```

**Locally with npm:**

```bash
cd services/content-service
npm ci
npm run dev      # tsx watch src/index.ts
npm run build    # tsc -> dist/
npm start        # node dist/index.js
```

## Tests

```bash
cd services/content-service
npm test
```

- **Real test count:** `10 passed` across 1 test file (`tests/routes.test.ts`).
- **Coverage:** Public `GET` endpoints, `401`/`403` enforcement on writes, profile/CV/project CRUD, validation (`endDate < startDate`, invalid URLs), and `404` handling using an in-memory repository fake and fake token verifier (no database required).

## Contract

- **OpenAPI specification:** [openapi.yaml](openapi.yaml)
- **Error format:** `{"error":{"code":"...","message":"..."}}` (`VALIDATION_ERROR` 400, `UNAUTHORIZED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404).
- **Design decisions:**
  - `ContentRepository` and `TokenVerifier` interfaces allow full route/service testing without Postgres or `auth-service`.
  - Inline startup DDL (`src/db/migrate.ts`) keeps container deployments self-contained.

## Limitations and Ideas

- Single-row `content.profile` (`id = 1`) assumes a single portfolio owner.
- Media/avatar uploads are URL-based rather than binary file storage.
