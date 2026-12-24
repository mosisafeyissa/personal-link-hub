# PROJECT.md: P1 Personal Website and Link Hub (v2)

Course: Software Component Design (SWEG5107), Addis Ababa Science and Technology University
Group size: 6 students. Each member owns at least one component.

> **Rule for everyone, including AI tools:** read this file and `docs/SPECIFICATIONS.md` before
> writing code. Build only your own component. Talk to other components only through their
> published interface (OpenAPI contract). Never read another service's database tables.

## 1. Project summary

A personal website where the owner manages their profile, CV data, projects and all their links
(GitHub, LinkedIn, portfolio, social media) on one page under one title, with an admin area to
edit everything.

## 2. Key features

1. Manage profile, CV and projects
2. Manage all links on one page (add, order, hide)
3. Contact form with e-mail notification
4. Link-click report (with filters and export to Excel or PDF)

Payment integration: **No**. Authentication with **two roles** is required by the assignment.

## 3. Assignment requirements checklist (SWEG5107 group project)

- [ ] At least 5 components, each with a clear responsibility, provided and required interface
- [ ] UML component diagram (ball-and-socket notation)
- [ ] Interface contracts in OpenAPI (one file per service)
- [ ] Reuse of at least one existing component, justified with evaluation criteria (Chapter 5)
- [ ] Composition style and integration pattern stated
- [ ] Each deployable component in its own Docker image; one docker-compose runs everything
- [ ] Unit tests plus at least one integration or contract test
- [ ] Notification component (event triggered)
- [ ] Report component with filters and export to PDF or Excel
- [ ] Authentication with at least two roles
- [ ] At least two tools from the tool list, with a short tool plan
- [ ] Documentation of about 8 to 12 pages
- [ ] 15-minute presentation with live demo
- [ ] Every member commits code and owns a component (checked from repository history)
- [ ] Only synthetic or public data
- [ ] All reused libraries, datasets and AI tools cited, with what they were used for

## 4. Architecture

### Containers

| Container | Component | Owner | Port | Technology (proposal) |
|-----------|-----------|-------|------|----------------------|
| `gateway` | API gateway (reused component) | M1 | 8080 | nginx |
| `web` | C1 Web App: public page and admin UI | M6 | 3000 | Next.js, TypeScript, Tailwind CSS |
| `auth-service` | C2 Authentication and roles | M1 | 4001 | Node.js, TypeScript |
| `content-service` | C3 Profile, CV and projects | M2 | 4002 | Node.js, TypeScript |
| `linkhub-service` | C4 Link Hub | M3 | 4003 | Node.js, TypeScript |
| `notification-service` | C5 Notification | M4 | 4004 | Node.js, TypeScript |
| `report-service` | C6 Report | M5 | 4006 | Node.js, TypeScript |
| `db` | PostgreSQL (reused image) | M1 | 5432 | postgres, one schema per service |
| `mailpit` | Test mail server (reused image) | M4 | 8025 | axllent/mailpit |

All services share one language so members can help each other. If the group prefers another
language, decide it in Phase 1 and then keep it the same for all services.

### Composition and integration (proposal; confirm with the Chapter 4 wording)

- **Composition style:** hierarchical (the web app composes the services) with sequential flows for
  each use case, and event-style notifications for "click happened" and "message received".
- **Integration pattern:** mediated through the `gateway`; services are loosely coupled, they only
  know each other's OpenAPI contract and never share tables.

### Roles

| Role | Can do |
|------|--------|
| `admin` | Everything: content, links, report and export, messages, manage users |
| `editor` | Edit profile, CV, projects and links. Cannot see the report, messages or users |

## 5. Rules of architecture (from the course)

1. Interface first: provided and required interfaces are written before code.
2. Encapsulation: no direct database access across services.
3. Low coupling, high cohesion: one responsibility per service.
4. Replaceable parts: e-mail sending sits behind an `EmailProvider` adapter.
5. Contracts: OpenAPI file per service, kept in `/services/<name>/openapi.yaml`.
6. Testability: each service has unit tests with mocks of the services it requires.
7. Consistency: same error format, same naming (camelCase JSON), same `/health` endpoint.

## 6. Repository structure

```
/docs                    specifications, diagrams, documentation, tool plan
/services
  /auth-service          Dockerfile, openapi.yaml, src, tests
  /content-service
  /linkhub-service
  /notification-service
  /report-service
/web                     Next.js app, Dockerfile
/gateway                 nginx.conf
/tests/integration       cross-service contract / integration tests
/.github/workflows       GitHub Actions: build and test on every push
docker-compose.yml
.env.example
README.md
PROJECT.md
```

## 7. Team and ownership (6 members)

| Member | Component | Also responsible for |
|--------|-----------|---------------------|
| M1 | `auth-service` (C2) | Team lead; `gateway`, `db`, docker-compose, GitHub Actions |
| M2 | `content-service` (C3) | UML component diagram, collecting OpenAPI files, compiling the documentation |
| M3 | `linkhub-service` (C4) | Trello board and meeting notes |
| M4 | `notification-service` (C5) | Integration / contract test between services |
| M5 | `report-service` (C6) | Synthetic click data seed script, Chapter 5 reuse evaluation table |
| M6 | `web` (C1) | Figma design and prototype, demo script |

Everyone writes the documentation section about their own component and presents it.

## 8. Tool plan (at least two required, we use three)

| Tool | Why | Output we will show |
|------|-----|---------------------|
| GitHub + GitHub Actions | Version control, branches, pull requests, build and test on every push | Repository, PR history, passing workflow |
| Trello | Simple board for 6 people: To do, Doing, Review, Done | Board with cards per component and meeting notes |
| Figma | Front-end design for the public page and admin | Wireframes, mockups, clickable prototype |

## 9. Repository workflow

- `main` always works. One branch per component, such as `feature/auth`, `feature/content`.
- Small commits by every member with clear messages. Pull request, one review from a teammate, then merge.
- Review ring: M1 reviews M2, M2 reviews M3, M3 reviews M4, M4 reviews M5, M5 reviews M6, M6 reviews M1.
- Tags: `v0.1.0` first working version, `v1.0.0` final submission.
- Interfaces are frozen after Phase 1. Changing one needs an Issue and agreement from the team.

## 10. Build order

| Phase | Work | Done when |
|-------|------|-----------|
| 0 | Repo, docs, Trello board, Figma file, tool plan | Repo and boards ready |
| 1 | Review specs and OpenAPI drafts, freeze interfaces | Team agrees |
| 2 | docker-compose skeleton: `db`, `gateway`, empty services with `/health` | `docker compose up` runs all |
| 3 | `auth-service` and login | Both roles can log in |
| 4 | `content-service`, `linkhub-service` (in parallel) | CRUD works with token checks |
| 5 | `notification-service`, `report-service` (in parallel) | E-mail arrives in Mailpit; report and export work |
| 6 | `web` connects to all services | Full demo flow |
| 7 | Tests, GitHub Actions, integration test, documentation, diagram | CI is green |
| 8 | Presentation rehearsal, tag `v1.0.0` | Ready to submit |

While waiting for another service, use a mock of its OpenAPI contract.

## 11. Rules for using AI (from the assignment)

AI may be used to learn, explore ideas and get help. Do **not** paste AI output as your work.

- Understand every line you commit. You must explain your own component at the presentation.
- Prefer asking the AI to explain, review or suggest, and write your own code.
- Commit your own work in small steps under your own name.
- Keep a list in `docs/AI-USE.md`: which AI tool, for what, and which files.
- Never paste secrets into AI chats. Use `.env` files that are not committed.

## 12. Deliverables

1. Documentation, about 8 to 12 pages
2. Source code with README, docker-compose and tests
3. Tool plan and tool outputs (Trello board, Figma link, GitHub Actions)
4. 15-minute presentation with live demo
