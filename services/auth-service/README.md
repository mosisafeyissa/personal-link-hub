# Auth Service (C2)

Authentication, JWT token issuance/verification, and role-based user management service for Personal Link Hub.

- **Component ID:** C2
- **Owner:** Mosisa Feyissa
- **Kind:** New component (reuses `express`, `pg`, `bcryptjs`, `jsonwebtoken`)

## Responsibilities

- Hash passwords with `bcryptjs` and issue 1-hour HS256 JWT tokens containing `userId` and `role`.
- Verify bearer tokens locally and expose `POST /auth/verify` for downstream services (`content`, `linkhub`, `notification`, `report`).
- Enforce `admin` and `editor` roles and prevent deletion of the last remaining `admin` user.
- Seed the initial `admin` account on startup when `auth.users` is empty and `ADMIN_EMAIL` / `ADMIN_PASSWORD` are provided.

## Provided Interface

| Method | Service Path | Role Allowed | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Liveness check (`{"status":"ok"}`) |
| `POST` | `/auth/login` | Public | Authenticate email/password and return `{ token, role }` |
| `GET` | `/auth/me` | `admin`, `editor` | Return `{ userId, email, role }` for current token |
| `POST` | `/auth/verify` | Public (token in body) | Validate `{ token }` and return `{ userId, role }` or `401` |
| `GET` | `/users` | `admin` | List users (without `password_hash`) |
| `POST` | `/users` | `admin` | Create an `admin` or `editor` user (password >= 8 chars) |
| `DELETE` | `/users/:id` | `admin` | Delete a user (`400` if last remaining `admin`, `404` if unknown) |

**Matching Gateway Paths (`http://localhost:8080`):**
- `GET /api/auth/health` -> `/health`
- `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/verify` -> `/auth/*`
- `GET /api/users`, `POST /api/users` -> `/users`
- `DELETE /api/users/{id}` -> `/users/{id}`

## Required Interface

- **PostgreSQL (`pg`):** Stores user records in `auth.users`.

## Configuration

| Variable | Required / Default | Meaning |
|---|---|---|
| `PORT` | Default `4001` | HTTP listening port |
| `DATABASE_URL` | Required | PostgreSQL connection string |
| `JWT_SECRET` | Required | Secret key for signing/verifying JWTs (startup exits if missing) |
| `ADMIN_EMAIL` | Optional | Initial admin e-mail seeded when `auth.users` has 0 rows |
| `ADMIN_PASSWORD` | Optional | Initial admin password seeded when `auth.users` has 0 rows |

## Data

- **Schema:** `auth`
- **Table:** `auth.users` (`id`, `email`, `password_hash`, `role` in `('admin','editor')`, `created_at`)

## Run

**With Docker Compose (from repository root):**

```bash
docker compose up --build -d auth-service
```

**Locally with npm:**

```bash
cd services/auth-service
npm ci
npm run dev      # tsx watch src/index.ts
npm run build    # tsc -> dist/
npm start        # node dist/index.js
```

## Tests

```bash
cd services/auth-service
npm test
```

- **Real test count:** `15 passed` across 2 test files (`tests/authService.test.ts`: 7 tests, `tests/routes.test.ts`: 8 tests).
- **Coverage:** Password hashing, identical `401` on unknown email/wrong password, last-admin deletion guard, role protection (`403`/`401`), `/auth/verify`, and `/health` using an in-memory `UserRepository` fake (no database required).

## Contract

- **OpenAPI specification:** [openapi.yaml](openapi.yaml)
- **Error format:** `{"error":{"code":"...","message":"..."}}` (`VALIDATION_ERROR` 400, `UNAUTHORIZED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404).
- **Design decisions:**
  - `createApp(deps)` accepts injected `authService` and `tokenService` so route tests run without Postgres.
  - `UserRepository` interface isolates PostgreSQL SQL from business rules in `AuthService`.
  - Unknown email and wrong password return the exact same `401 UNAUTHORIZED` message to prevent account enumeration.

## Limitations and Ideas

- Tokens are stateless 1-hour JWTs with no server-side revocation list; logout clears the token client-side.
- Adding refresh tokens or password-reset flows would extend `AuthService` without changing downstream verification.
