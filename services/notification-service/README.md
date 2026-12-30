# Notification Service (C5)

Contact form intake, spam/rate-limit protection, and owner e-mail notification service for Personal Link Hub.

- **Component ID:** C5
- **Owner:** Natanim Teshome
- **Kind:** New component (reuses `express`, `pg`, `nodemailer`)

## Responsibilities

- Validate and trim public contact submissions (`name` 1–100 chars, valid `email`, `message` 1–2000 chars).
- Silently absorb honeypot spam submissions (`website` non-empty) with `201` without storing or e-mailing.
- Enforce a database-backed rate limit of at most 3 submissions per email (case-insensitive) per hour (`429 RATE_LIMITED`).
- Send owner e-mails via `EmailProvider` (`nodemailer` SMTP adapter) with bounded timeouts so `POST /contact` responds quickly even if SMTP is unreachable.

## Provided Interface

| Method | Service Path | Role Allowed | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Liveness check (`{"status":"ok"}`) |
| `POST` | `/contact` | Public | Submit contact message (`201 {"stored":true,"emailed":boolean}`) |
| `GET` | `/messages` | `admin` | List stored messages newest first (`?limit=50`, max `200`) |

**Matching Gateway Paths (`http://localhost:8080`):**
- `GET /api/notify/health` -> `/health`
- `POST /api/notify/contact` -> `/contact`
- `GET /api/notify/messages` -> `/messages`

## Required Interface

- **Authentication Service (`AUTH_SERVICE_URL`):** Calls `POST /auth/verify` to enforce the `admin` role on `GET /messages`.
- **SMTP Server (`SMTP_HOST`, `SMTP_PORT`):** Sends notification e-mails (Mailpit on `mailpit:1025` in Docker Compose).
- **PostgreSQL (`pg`):** Stores message history and checks hourly rate-limit counts in `notification.messages`.

## Configuration

| Variable | Required / Default | Meaning |
|---|---|---|
| `PORT` | Default `4004` | HTTP listening port |
| `DATABASE_URL` | Required | PostgreSQL connection string |
| `AUTH_SERVICE_URL` | Required | Base URL of `auth-service` |
| `SMTP_HOST` | Required | SMTP server hostname |
| `SMTP_PORT` | Required | SMTP server port |
| `MAIL_FROM` | Required | Sender e-mail address |
| `OWNER_EMAIL` | Required | Destination e-mail for contact notifications |
| `REQUEST_TIMEOUT_MS` | Default `2000` | Timeout for `auth-service` verification calls |

## Data

- **Schema:** `notification`
- **Table:** `notification.messages` (`id`, `name`, `email`, `message`, `status` in `('pending','sent','failed')`, `created_at`), indexed by `idx_notification_messages_email_created` on `(email, created_at)`.

## Run

**With Docker Compose (from repository root):**

```bash
docker compose up --build -d notification-service
```

**Locally with npm:**

```bash
cd services/notification-service
npm ci
npm run dev      # tsx watch src/index.ts
npm run build    # tsc -> dist/
npm start        # node dist/index.js
```

## Tests

```bash
cd services/notification-service
npm test
```

- **Real test count:** `23 passed` across 1 test file (`tests/notification.test.ts`).
- **Coverage:** Valid submission, `OWNER_EMAIL`/`replyTo`/subject/body checks, field validation and trimming, honeypot trap, case-insensitive 4th-submission `429` rate limit, SMTP failure storing `status='failed'` with `emailed=false`, no message body in logs, `GET /messages` ordering and `?limit`, `403`/`401` checks, and `/health` using fakes (no database or SMTP server required).

## Contract

- **OpenAPI specification:** [openapi.yaml](openapi.yaml)
- **Error format:** `{"error":{"code":"...","message":"..."}}` (`VALIDATION_ERROR` 400, `UNAUTHORIZED` 401, `FORBIDDEN` 403, `RATE_LIMITED` 429).
- **Design decisions:**
  - `EmailProvider` interface decouples `NotificationService` from `nodemailer` for testing and future provider swaps.
  - Message body is never written to application logs; only `messageId` and failure reason are logged on SMTP errors.
  - SMTP timeout is bounded so SMTP outages mark the row `failed` and still return `201 {"stored":true,"emailed":false}`.

## Limitations and Ideas

- Failed e-mails are recorded with `status='failed'` for admin inspection, without an automatic background retry job.
- Rate limiting keys on e-mail address rather than client IP to avoid storing visitor IPs.
