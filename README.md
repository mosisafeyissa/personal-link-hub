# Personal Link Hub

A personal website and link hub built as a component-based system (SWEG5107) with an nginx API gateway, PostgreSQL database, Next.js frontend, and five independent backend microservices.

## Prerequisites

- Docker and Docker Compose
- Node.js 22+ (for local service development and running tests without Docker)

## How to Run From a Clean Clone

1. Clone the repository and enter the folder:

   ```bash
   git clone https://github.com/mosisafeyissa/personal-link-hub.git
   cd personal-link-hub
   ```

2. Copy the example environment file:

   ```bash
   cp .env.example .env
   ```

3. Build and start all 9 containers:

   ```bash
   docker compose up --build -d
   ```

4. Access the application:

   - **Public site & Web App:** `http://localhost:8080/` (admin login at `http://localhost:8080/login`)
   - **Mailpit web UI (dev e-mail inbox):** `http://127.0.0.1:8025`
   - **Demo accounts:** Initial `admin` uses `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env` (copied from `.env.example`). Create `editor` accounts via `/admin/users`.

## Services & Internal Ports

| Service | Internal Port | Gateway Health Path |
|---|---|---|
| `gateway` (`nginx`) | `80` (published `8080:80`) | — |
| `web` (Next.js) | `3000` | `/healthz` |
| `auth-service` | `4001` | `/api/auth/health` |
| `content-service` | `4002` | `/api/content/health` |
| `linkhub-service` | `4003` | `/api/links/health` |
| `notification-service` | `4004` | `/api/notify/health` |
| `report-service` | `4006` | `/api/report/health` |
| `db` (PostgreSQL 16) | `5432` | — |
| `mailpit` (dev SMTP/UI) | `1025` / `8025` (`127.0.0.1:8025:8025`) | — |
