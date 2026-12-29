# Component Specifications: P1 Personal Website and Link Hub (v2)

Course: Software Component Design (SWEG5107). Status: draft for team review (Phase 1).

Each specification says **what** a component does, not **how**. Structure used for every component:
kind, responsibilities, provided interface, required interface, dependencies, interactions, and a
contract with four levels (syntactic, behavioral, synchronization, quality of service).

---

## 0. System overview

### Components

| ID | Component | Kind | Owner | Feature |
|----|-----------|------|-------|---------|
| C1 | Web App (public page and admin UI) | New | M6 | 1, 2, 3, 4 |
| C2 | Authentication Service | New, using reused libraries (password hashing, token signing) | M1 | all (roles) |
| C3 | Content Service (profile, CV, projects) | New | M2 | 1 |
| C4 | Link Hub Service | New | M3 | 2 |
| C5 | Notification Service | New, using a reused mail library and Mailpit | M4 | 3 |
| C6 | Report Service (port 4006) | New, using reused export libraries (Excel, PDF) | M5 | 4 |
| G | API Gateway | Off-the-shelf (nginx) | M1 | routing |
| DB | PostgreSQL | Off-the-shelf (Docker image) | M1 | storage |

### Component diagram (provided and required interfaces)

```mermaid
flowchart LR
  V((Visitor)) --> G[Gateway]
  O((Owner: admin / editor)) --> G
  G --> W[C1 Web App]
  W -- "REST" --> G
  G --> A[C2 Auth Service]
  G --> C[C3 Content Service]
  G --> L[C4 Link Hub Service]
  G --> N[C5 Notification Service]
  G --> R[C6 Report Service]
  C -. "requires TokenVerify" .-> A
  L -. "requires TokenVerify" .-> A
  N -. "requires TokenVerify" .-> A
  R -. "requires TokenVerify" .-> A
  L -. "requires ClickIntake (event)" .-> R
  N -. "requires EmailProvider" .-> M[[Mailpit / SMTP]]
  A --> DB[(PostgreSQL: schema per service)]
  C --> DB
  L --> DB
  N --> DB
  R --> DB
```

The submitted diagram must be redrawn in UML component notation (ball for provided, socket for
required interface). M2 owns this.

### Composition and integration

- **Composition style:** hierarchical. The web app composes the services. Use cases run in
  sequence, and two cases are event-style: *click recorded* (C4 to C6) and *message received* (C5).
- **Integration pattern:** mediated by the gateway. Services are loosely coupled: they depend only on
  each other's OpenAPI contract and never on another service's database.
- To be checked against the wording used in Chapter 4.

### Roles and token

Login gives a signed token (JWT) with `userId` and `role` (`admin` or `editor`). Every protected
service validates it through the **TokenVerify** interface of C2 (or by checking the signature with
the shared public setting; the team decides in Phase 1).

| Operation group | admin | editor | public |
|-----------------|-------|--------|--------|
| Read profile, CV, projects, visible links | yes | yes | yes |
| Edit profile, CV, projects, links | yes | yes | no |
| Read report and export | yes | no | no |
| Read contact messages | yes | no | no |
| Manage users | yes | no | no |
| Send contact message | yes | yes | yes |

### Shared conventions

- JSON with camelCase fields. Every service has `GET /health` returning `{ "status": "ok" }`.
- Error format:
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Email is not valid" } }
```
Codes: `VALIDATION_ERROR` (400), `UNAUTHORIZED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404),
`RATE_LIMITED` (429), `PROVIDER_ERROR` (502).
- Each service owns its own database schema: `auth`, `content`, `linkhub`, `notification`, `report`.
- Service-to-service calls that are not user requests carry the header `X-Internal-Key`.
- Gateway public routes enabled: `/api/auth/*`, `/api/users*`, `/api/content/*`, `/api/links*`, `/go/{id}`, `/api/report/clicks`, `/api/report/export`, `/api/notify/contact`, `/api/notify/messages`, `/healthz`, and `/` fallback to `web` (plus `/api/{auth,content,links,report,notify}/health`). `POST /clicks` on `report-service` is internal-only and not exposed through the gateway.

---

## C1. Web App

**Kind:** New. **Owner:** M6.

**Responsibilities:** Show the public site and give the owner an admin interface. Contains no business
rules: it only calls the services.

**Functionalities:** public profile page (profile, CV, projects), links block, contact form, login page,
admin pages for profile, CV, projects, links, messages, report (with filters and export buttons), user management.

**Provided interface:** web pages `/`, `/login`, `/admin/*`.

**Required interfaces:** C2 (login, current user), C3 (content), C4 (links, redirect), C5 (contact, messages), C6 (report, export), all through the gateway.

**Contract**
- *Behavioral:* admin pages show only what the role allows; a logged-out visitor is sent to `/login`; the editor does not see Report, Messages or Users.
- *Synchronization:* the token is stored securely and sent with each admin request; an expired token returns the user to login.
- *Quality of service:* public page loads in under 2 s; layout works from 360 px width.

---

## C2. Authentication Service

**Kind:** New, built with reused libraries (bcrypt for password hashing, a JWT library for tokens). **Owner:** M1.

**Responsibilities:** Identify users, issue tokens, hold roles, let other services verify tokens.

**Provided interface (`AuthApi`, OpenAPI file `services/auth-service/openapi.yaml`)**

| Method and path | Gateway path | Who | Purpose |
|-----------------|--------------|-----|---------|
| `POST /auth/login` | `POST /api/auth/login` | public | email and password in, `{ token, role }` out |
| `GET /auth/me` | `GET /api/auth/me` | any logged-in user | current `{ userId, email, role }` |
| `POST /auth/verify` | `POST /api/auth/verify` | public | `{ token }` in, `{ userId, role }` out or 401 |
| `GET /users` | `GET /api/users` | admin | list users |
| `POST /users` | `POST /api/users` | admin | create a user with a role |
| `DELETE /users/{id}` | `DELETE /api/users/{id}` | admin | remove a user (`204` on success, `404` if unknown) |
| `GET /health` | `GET /api/auth/health` | public | health check |

**Required interface:** PostgreSQL schema `auth`.

**Contract**
- *Behavioral:* `login`: pre: non-empty email and password. post: token with role valid for 1 hour, or 401 with the same message for unknown email and wrong password.
  `POST /users`: pre: admin token, valid email, password at least 8 characters, role is `admin` or `editor`. post: user stored with a hashed password.
  `DELETE /users/{id}`: returns `204` on success, `404 NOT_FOUND` for an unknown id, and `400 VALIDATION_ERROR` when attempting to delete the last remaining admin.
- *Synchronization:* tokens are stateless; an expired token is always rejected.
- *Quality of service:* login under 500 ms; passwords never logged or returned.

---

## C3. Content Service

**Kind:** New. **Owner:** M2.

**Responsibilities:** Store and serve the owner's profile, CV items and projects.

**Provided interface (`ContentApi`)**

| Method and path | Who | Purpose |
|-----------------|-----|---------|
| `GET /profile` | public | profile |
| `PUT /profile` | admin, editor | update profile |
| `GET /cv-items` | public | list CV items |
| `POST /cv-items`, `PUT /cv-items/{id}`, `DELETE /cv-items/{id}` | admin, editor | manage CV items |
| `GET /projects` | public | list projects in order |
| `POST /projects`, `PUT /projects/{id}`, `DELETE /projects/{id}` | admin, editor | manage projects |
| `GET /health` | public | health check |

**Required interfaces:** `TokenVerify` (C2), PostgreSQL schema `content`.

**Data:** profile (name, title, bio, photoUrl, contactEmail); CV item (type: education, experience or skill; title; place; startDate; endDate; description); project (title, description, url, imageUrl, position).

**Contract**
- *Behavioral:* write operations: pre: valid token with role admin or editor; required fields present; URLs start with http or https; endDate not before startDate. post: change stored and returned. Reads without a token return only public data. `GET /projects` is sorted by `position`.
- *Synchronization:* last write wins per record.
- *Quality of service:* reads under 300 ms.

---

## C4. Link Hub Service

**Kind:** New. **Owner:** M3.

**Responsibilities:** Keep all links, their order and visibility; resolve a link click and report it.

**Provided interface (`LinkApi`)**

| Method and path | Who | Purpose |
|-----------------|-----|---------|
| `GET /links` | public | visible links, sorted by position |
| `GET /links/all` | admin, editor | all links including hidden |
| `POST /links` | admin, editor | add a link |
| `PUT /links/{id}` | admin, editor | edit label or URL |
| `DELETE /links/{id}` | admin, editor | delete |
| `POST /links/{id}/move` | admin, editor | body `{ "direction": "up" or "down" }` |
| `PATCH /links/{id}/visibility` | admin, editor | body `{ "hidden": true or false }` |
| `GET /go/{id}` | public | log the click and redirect (302) to the link URL |
| `GET /health` | public | health check |

**Required interfaces:** `TokenVerify` (C2); `ClickIntake` of C6 (`POST /clicks`); PostgreSQL schema `linkhub`.

**Contract**
- *Behavioral:* `POST /links`: pre: valid token; label 1 to 60 characters; URL valid http or https. post: link stored at the last position, visible.
  `move`: post: positions stay unique and contiguous; moving the first link up or the last link down changes nothing.
  `visibility` hidden: post: link is absent from `GET /links` and `GET /go/{id}` returns 404.
  `GET /go/{id}`: pre: link exists and is visible. post: one click event sent to C6 and a 302 redirect returned.
- *Synchronization:* the click event is sent without blocking the redirect. If C6 is down, the visitor is still redirected and the failure is logged.
- *Quality of service:* `GET /go/{id}` responds in under 500 ms.

---

## C5. Notification Service

**Kind:** New, using a reused mail library. E-mail sending is hidden behind an `EmailProvider` adapter (SMTP; Mailpit in development). **Owner:** M4.

**Responsibilities:** Accept contact-form submissions, store them, and notify the owner by e-mail. Triggered by the event "contact message received".

**Provided interface (`NotificationApi`)**

| Method and path | Who | Purpose |
|-----------------|-----|---------|
| `POST /contact` | public | body `{ name, email, message }`; stores the message and sends the e-mail |
| `GET /messages` | admin | list stored messages with delivery status |
| `GET /health` | public | health check |

**Required interfaces:** `EmailProvider` (SMTP or Mailpit); `TokenVerify` (C2); PostgreSQL schema `notification`.

```ts
interface EmailProvider {
  send(to: string, subject: string, body: string, replyTo?: string): Promise<{ id: string }>;
}
```

**Contract**
- *Behavioral:* `POST /contact`: pre: name 1 to 100 characters; valid email; message 1 to 2000 characters; hidden spam field empty. post: message stored with status `sent` or `failed`; the owner receives an e-mail whose reply-to is the visitor. If sending fails the message is still stored and the visitor sees a notice.
- *Synchronization:* store first, then send. One submission produces one e-mail. At most 3 submissions per hour per address (`RATE_LIMITED`).
- *Quality of service:* response under 3 s.
- *Replaceability:* a different mail provider means a new `EmailProvider` adapter only.

---

## C6. Report Service

**Kind:** New, using reused libraries for Excel and PDF export. **Owner:** M5.

**Responsibilities:** Receive click events, answer filtered questions about them, and export the result.

**Provided interface (`ReportApi` and `ClickIntake`)**

| Method and path | Who | Purpose |
|-----------------|-----|---------|
| `POST /clicks` | internal (C4) | body `{ linkId, linkLabel, clickedAt, country, device }` |
| `GET /reports/clicks` | admin | query: `from`, `to`, `linkId`, `country`, `device`, `groupBy` (`day`, `link`, `country`, `device`) |
| `GET /reports/clicks/export` | admin | same filters plus `format` (`xlsx` or `pdf`) returns a file |
| `GET /health` | public | health check |

**Required interfaces:** `TokenVerify` (C2); PostgreSQL schema `report`.

**Contract**
- *Behavioral:* `POST /clicks`: pre: valid `X-Internal-Key`. post: exactly one row stored. Queries: pre: admin token; `from` not after `to`. post: the numbers add up to the stored rows that match the filters. Export contains the same numbers as the screen.
- *Synchronization:* clicks are append-only; a new click appears in the report within a few seconds.
- *Quality of service:* query under 3 s for up to 10,000 clicks.
- *Data:* no IP address stored. Country comes from a request header when present, otherwise `unknown`. A seed script creates synthetic clicks for the demo.

---

## Reuse and evaluation (provisional)

| Reused component | Used by | Reason |
|------------------|---------|--------|
| nginx | Gateway | Standard, small, well documented |
| PostgreSQL Docker image | all services | Reliable, free, one schema per service |
| Mailpit Docker image | C5 | Safe test mail server, no real e-mails |
| bcrypt, JWT library | C2 | Do not write cryptography ourselves |
| Excel and PDF export libraries | C6 | Export without writing file formats |
| Mail library (SMTP client) | C5 | Standard e-mail sending |

**TODO (M5):** score each item with the **Chapter 5 evaluation criteria** and replace this table. The Chapter 3 selection criteria (functionality, compatibility, reliability, performance, scalability, integration effort, maintainability, community, licence, security, documentation, cost, support, interoperability) can be reused where they match.

## Adaptation strategies used (Chapter 3)

| Need | Strategy | Where |
|------|----------|-------|
| Replace the mail provider | Plug-in and wrapper (interface adapter) | `EmailProvider` in C5 |
| Different settings per environment | Dynamic configuration | `.env` files and compose variables |
| Optional report breakdowns | Feature toggle | config flag in C6 |
| Same login check everywhere | Cross-cutting concern module | `TokenVerify` shared by all services |
| Services speak different formats than the database | Data format conversion | each service maps rows to JSON |

## Traceability: feature to component

| Feature | Components |
|---------|-----------|
| 1. Profile, CV and projects | C1, C2, C3 |
| 2. Links | C1, C2, C4 |
| 3. Contact form with e-mail | C1, C5 (EmailProvider) |
| 4. Link-click report | C1, C2, C4, C6 |
| Authentication and two roles | C2, with role checks in every service |

## Testing plan

| Level | What | Owner |
|-------|------|-------|
| Unit | Each service's rules, with mocks of the services it requires | each owner |
| Contract | The OpenAPI file matches real responses (for example with a contract-testing tool) | each owner |
| Integration (at least one) | Click on a link in C4 produces a row in C6 and appears in the report | M4 |
| Integration | Contact form in C5 creates an e-mail visible in Mailpit | M4 |
| Role tests | Editor gets 403 on report and messages | each owner |
| CI | GitHub Actions builds the images and runs all tests on every push | M1 |

Example unit tests: hidden link excluded from `GET /links`; moving the first link up changes nothing; wrong password and unknown email give the same 401; invalid email rejected by `POST /contact`; reversed date range rejected by the report; export totals equal screen totals.
