# Personal Link Hub

[![CI](https://github.com/mosisafeyissa/personal-link-hub/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/mosisafeyissa/personal-link-hub/actions/workflows/ci.yml)

A component-based personal website, CV/portfolio manager, tracked link hub, contact form, and analytics platform built with Next.js, Node.js/TypeScript microservices, PostgreSQL, Mailpit, and an nginx API gateway.

## Overview

Personal Link Hub provides a single public web presence backed by five independent backend services behind an API gateway. It delivers four core features:

1. **Public Profile, CV, and Projects (`content-service`):** Displays the owner's bio, education/experience/skills, and portfolio projects.
2. **Tracked Link Hub (`linkhub-service`):** Manages ordered social/external links, supports hiding and reordering, and redirects visitors via `/go/{id}` while asynchronously reporting clicks.
3. **Contact & Notification (`notification-service`):** Accepts public contact submissions with honeypot spam filtering and per-email rate limiting, stores status in PostgreSQL, and sends e-mail via SMTP.
4. **Analytics & Export (`report-service`):** Aggregates click events by day, link, country, or device and exports filtered reports to Excel (`.xlsx`) and PDF (`.pdf`).

**Roles:**
- **Public visitor:** Views the portfolio, uses `/go/{id}` redirects, and submits the contact form.
- **Editor (`editor`):** Logs in to manage profile, CV items, projects, and links.
- **Admin (`admin`):** Full editor permissions plus user management (`/api/users`), contact message inbox (`/api/notify/messages`), and click analytics/exports (`/api/report/clicks`, `/api/report/export`).

## Documents

The PDF opens directly in the browser and the `.docx` file is provided for download; a GitHub Release (`v1.0.0`) will also carry both files.

| Document | Description | Download or Open |
|---|---|---|
| Project Documentation (PDF) | Full project report (opens in browser) | [docs/Project_Documentation.pdf](docs/Project_Documentation.pdf) |
| Project Documentation (Word) | Editable Word document for download | [docs/Project_Documentation.docx](docs/Project_Documentation.docx) |
| Component Specifications | Interface contracts, validation rules, and gateway routes | [docs/SPECIFICATIONS.md](docs/SPECIFICATIONS.md) |
| Tool Plan & Outputs | Team tooling plan and evidence | [docs/TOOL-PLAN.pdf](docs/TOOL-PLAN.pdf) |
| Live Demo Results | Full-stack Docker and Playwright E2E verification log | [docs/DEMO-final.md](docs/DEMO-final.md) |
| UI Design Notes | Sitemap, page states, components, and role matrix | [docs/UI-DESIGN.md](docs/UI-DESIGN.md) |
| Demo Script | Step-by-step live presentation walkthrough | [docs/DEMO-SCRIPT.md](docs/DEMO-SCRIPT.md) |
| UML Component Diagram | Ball-and-socket architecture diagram (PNG and PlantUML) | [Diagram PNG](docs/diagram/UML/PersonalLinkHub_ComponentDiagram.png) / [Source (.puml)](docs/diagram/UML/component-diagram.puml) |
| AI Use Log | Transparent record of AI tool usage | [docs/AI-USE.md](docs/AI-USE.md) |
| OpenAPI Contracts | Service REST API specifications (OpenAPI 3.0) | [auth](services/auth-service/openapi.yaml), [content](services/content-service/openapi.yaml), [linkhub](services/linkhub-service/openapi.yaml), [notification](services/notification-service/openapi.yaml), [report](services/report-service/openapi.yaml) |
| Figma Design | UI wireframes and clickable design file | [Figma Design](https://www.figma.com/design/7WJdqKI79qFFNyWs7mQwZf/Personal_link_hub) |

## Architecture

```mermaid
flowchart LR
  Browser["Browser / Visitor / Admin"] --> Gateway["nginx Gateway (:8080)"]
  Gateway --> Web["C1: web (Next.js :3000)"]
  Gateway --> Auth["C2: auth-service (:4001)"]
  Gateway --> Content["C3: content-service (:4002)"]
  Gateway --> Linkhub["C4: linkhub-service (:4003)"]
  Gateway --> Notify["C5: notification-service (:4004)"]
  Gateway --> Report["C6: report-service (:4006)"]

  Web -. "SSR via GATEWAY_URL" .-> Gateway
  Content -. "POST /auth/verify" .-> Auth
  Linkhub -. "POST /auth/verify" .-> Auth
  Notify -. "POST /auth/verify" .-> Auth
  Report -. "POST /auth/verify" .-> Auth
  Linkhub -. "POST /clicks (X-Internal-Key)" .-> Report

  Auth --> DB[("PostgreSQL 16 (:5432)")]
  Content --> DB
  Linkhub --> DB
  Notify --> DB
  Report --> DB
  Notify --> Mailpit["Mailpit SMTP (:1025 / UI :8025)"]
```

| ID | Component | Port | Owner | README |
|---|---|---|---|---|
| C1 | `web` | `3000` | Nathan Haylemaryam | [web/README.md](web/README.md) |
| C2 | `auth-service` | `4001` | Mosisa Feyissa | [services/auth-service/README.md](services/auth-service/README.md) |
| C3 | `content-service` | `4002` | Nahom Hailu | [services/content-service/README.md](services/content-service/README.md) |
| C4 | `linkhub-service` | `4003` | Mitiku Tadesse | [services/linkhub-service/README.md](services/linkhub-service/README.md) |
| C5 | `notification-service` | `4004` | Natanim Teshome | [services/notification-service/README.md](services/notification-service/README.md) |
| C6 | `report-service` | `4006` | Nardos Bisrat | [services/report-service/README.md](services/report-service/README.md) |
| — | `gateway` | `8080` (`:80`) | Mosisa Feyissa | [gateway/README.md](gateway/README.md) |

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 (App Router, standalone output), React 19, TypeScript, Tailwind CSS 4 |
| Backend Services | Node.js 22, TypeScript, Express 4 |
| Authentication & Security | `bcryptjs`, `jsonwebtoken` (HS256, 1h expiry) |
| Database | PostgreSQL 16 (`pg`, schema-per-service isolation) |
| E-mail & Dev Inbox | `nodemailer`, Mailpit (`axllent/mailpit`) |
| Report Export | `exceljs` (`.xlsx`), `pdfkit` (`.pdf`) |
| API Gateway | `nginx:alpine` |
| Testing & CI | Vitest, Supertest, Testing Library, Playwright, GitHub Actions |

## Quick Start From a Clean Clone

**Prerequisites:** Git, Docker, and Docker Compose.

1. Clone the repository and enter the directory:

   ```bash
   git clone https://github.com/mosisafeyissa/personal-link-hub.git
   cd personal-link-hub
   ```

2. Copy the example environment file (these contain demo placeholder values — change them before any non-local use):

   ```bash
   cp .env.example .env
   ```

3. Build and start all 9 containers:

   ```bash
   docker compose up --build -d
   ```

4. Open the application:
   - **Public site & Admin UI:** `http://localhost:8080` (login at `http://localhost:8080/login`)
   - **Mailpit web UI (dev e-mail inbox):** `http://127.0.0.1:8025`
   - **Initial Admin login:** Use `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env` (copied from `.env.example`; demo placeholders to change).

5. Stop or reset the stack:
   - Stop containers while keeping database data: `docker compose down`
   - Stop containers and delete database volumes: `docker compose down -v`

**Troubleshooting:**
- **Port `8080` busy:** Stop the conflicting process on port `8080` or adjust the host port in `docker-compose.yml`.
- **Containers still starting:** Wait for healthchecks with `docker compose ps` before sending traffic.
- **Inspecting logs:** Run `docker compose logs <service>` (for example, `docker compose logs auth-service`).
- **502 Bad Gateway after restarting a backend container:** `nginx` caches upstream container IPs at startup; run `docker compose restart gateway` after restarting any backend container.

## Demo Data

- **Seed analytics clicks:** `services/report-service` includes a `seed` script (`npm run seed` in `services/report-service`, refusing to run when `NODE_ENV=production`) that inserts ~500 synthetic clicks across the last 30 days. See [services/report-service/README.md](services/report-service/README.md).
- **Five-minute walkthrough:** Follow [docs/DEMO-SCRIPT.md](docs/DEMO-SCRIPT.md) for the step-by-step live presentation flow covering both `admin` and `editor` roles.

## Gateway Routes

All external traffic enters through `http://localhost:8080`. Internal service ports (`4001`–`4006`, `3000`, `5432`) are not published to the host.

| Public Gateway Path | Target Service | Notes |
|---|---|---|
| `/api/auth/health`, `/api/auth/*` | `auth-service` (`4001`) | `/health`, `/auth/login`, `/auth/me`, `/auth/verify` |
| `/api/users`, `/api/users/*` | `auth-service` (`4001`) | Admin-only user management |
| `/api/content/health`, `/api/content/*` | `content-service` (`4002`) | Profile, CV items, projects |
| `/api/links/health`, `/api/links`, `/api/links/*` | `linkhub-service` (`4003`) | Link management API |
| `/go/{id}` | `linkhub-service` (`4003`) | Public redirect (`302`) and async click report |
| `/api/notify/health`, `/api/notify/contact`, `/api/notify/messages` | `notification-service` (`4004`) | Exact-match routes (`POST /contact`, `GET /messages`) |
| `/api/report/health`, `/api/report/clicks`, `/api/report/export` | `report-service` (`4006`) | Exact-match `GET` routes (admin-only) |
| `/`, `/login`, `/admin/*`, `/_next/*`, `/healthz` | `web` (`3000`) | Fallback route to Next.js |

> **Security note:** `POST /clicks` on `report-service` is internal-only (`X-Internal-Key`) and is not exposed through the gateway.

## Running the Tests

### Unit & Route Tests (No Docker Required)

Run inside each folder (`npm ci` then `npm test`):

| Project | Command | Real Test Count |
|---|---|---|
| `services/auth-service` | `cd services/auth-service && npm ci && npm test` | 15 passed (2 files) |
| `services/content-service` | `cd services/content-service && npm ci && npm test` | 10 passed (1 file) |
| `services/linkhub-service` | `cd services/linkhub-service && npm ci && npm test` | 28 passed, 1 skipped (`postgres.test.ts` needs `DATABASE_URL`) (6 files) |
| `services/notification-service` | `cd services/notification-service && npm ci && npm test` | 23 passed (1 file) |
| `services/report-service` | `cd services/report-service && npm ci && npm test` | 18 passed (1 file) |
| `web` | `cd web && npm ci && npm test` | 10 passed (1 file) |

*(Note: on Windows, `web/package-lock.json` may require `npm install --no-save` instead of `npm ci` due to platform-specific `@img/sharp` entries.)*

### Cross-Service Integration & Browser E2E Tests (Against Running Stack)

- **Gateway integration script:** With `.env` present and all 9 containers running, run `REQUIRE_ALL=1 bash tests/integration/run.sh` (see [tests/integration/README.md](tests/integration/README.md)).
- **Playwright browser test:** Run `cd web-e2e && npm install --no-save && npx playwright install --with-deps chromium && ADMIN_EMAIL=... ADMIN_PASSWORD=... npx playwright test` (see [web-e2e/README.md](web-e2e/README.md)).

### GitHub Actions CI

On every `push` and `pull_request`, [.github/workflows/ci.yml](.github/workflows/ci.yml) runs:
1. **`discover`:** Finds every folder in `services/*` and `web` containing `package.json`.
2. **`service-ci`:** Runs `npm ci`, `npm run build`, and `npm test` on Node 22 for each discovered project.
3. **`docker-build`:** Builds all images defined in `docker-compose.yml`.
4. **`smoke`:** Starts the full 9-container stack from `.env.example`, verifies all 6 health endpoints, runs auth/content/linkhub/report/notification/web checks, executes `REQUIRE_ALL=1 bash tests/integration/run.sh`, prints logs, and runs `docker compose down -v`.

## Repository Structure

```text
.
├── .github/workflows/ci.yml   # GitHub Actions CI and full-stack smoke pipeline
├── db/init.sql                # PostgreSQL schema initialization (auth, content, linkhub, notification, report)
├── docs/                      # Architecture diagrams, specs, demo logs, Figma wireframes, and project report
├── gateway/                   # nginx reverse-proxy configuration and README
├── services/
│   ├── auth-service/          # C2: authentication, JWTs, roles, and user management
│   ├── content-service/       # C3: profile, CV items, and projects
│   ├── linkhub-service/       # C4: ordered links, /go/{id} redirects, click emitter
│   ├── notification-service/  # C5: contact form, honeypot, rate limit, SMTP/Mailpit
│   └── report-service/        # C6: click intake, SQL aggregation, Excel/PDF export
├── tests/integration/         # Cross-service curl + jq integration test suite
├── web/                       # C1: Next.js public portfolio and role-aware admin UI
├── web-e2e/                   # Playwright end-to-end browser tests
├── .env.example               # Template environment variables (demo placeholders)
└── docker-compose.yml         # 9-container local/CI stack definition
```

## Development Workflow

1. Create a feature branch from `main` (for example, `feature/<topic>` or `fix/<topic>`).
2. Make focused commits and push the feature branch to `origin`.
3. Open a pull request into `main`, wait for all CI jobs (`discover`, `service-ci`, `docker-build`, `smoke`) to pass, and merge via PR.
4. **Adding a new service:** Create `services/<name>` with `package.json`, `Dockerfile`, `openapi.yaml`, and `/health`; add its schema to `db/init.sql`, service block to `docker-compose.yml`, and exact/prefix routes to `gateway/nginx.conf`. `ci.yml` discovers it automatically.

## Tools

- **GitHub & GitHub Actions:** Source control, pull requests, and automated build/test/smoke CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)).
- **Figma:** UI wireframes and design prototype ([Figma Design](https://www.figma.com/design/7WJdqKI79qFFNyWs7mQwZf/Personal_link_hub)).
- **Telegram:** Team coordination and daily progress updates.

## Team

| Member | Component |
|---|---|
| Mosisa Feyissa | Authentication Service (`auth-service`), API Gateway (`gateway`), Docker Compose, and CI |
| Nahom Hailu | Content Service (`content-service`) |
| Mitiku Tadesse | Link Hub Service (`linkhub-service`) |
| Natanim Teshome | Notification Service (`notification-service`) |
| Nardos Bisrat | Report Service (`report-service`) |
| Nathan Haylemaryam | Web Application (`web`) |

## Acknowledgements and Citations

- **Course:** Software Component Design (`SWEG5107`), Addis Ababa Science and Technology University.
- **Reused libraries & images:** `express`, `pg`, `bcryptjs`, `jsonwebtoken`, `nodemailer`, `exceljs`, `pdfkit`, `next`, `react`, `react-dom`, `tailwindcss`, `typescript`, `tsx`, `vitest`, `supertest`, `@testing-library/react`, `@playwright/test`, `postgres:16-alpine`, `nginx:alpine`, `node:22-alpine`, and `axllent/mailpit`.
- **AI tools:** Transparently documented in [docs/AI-USE.md](docs/AI-USE.md).
- **Data notice:** This project uses synthetic demo data only; no real personal data or production credentials are stored.

## Academic Project

This repository was developed as an academic team project for `SWEG5107` (Software Component Design).
