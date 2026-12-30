# Web Application (C1)

Next.js (App Router, TypeScript, Tailwind CSS) public portfolio, link hub, contact form, and role-aware admin interface for Personal Link Hub.

- **Component ID:** C1
- **Owner:** Nathan Haylemaryam
- **Kind:** New component (reuses `next`, `react`, `react-dom`, `tailwindcss`)

## Pages and Routes

| Route | Access | Purpose |
|---|---|---|
| `/` | Public | Owner profile, grouped CV items, projects, visible links (`/go/{id}`), and contact form |
| `/login` | Public | Email/password login form |
| `/admin` | `admin`, `editor` | Admin shell with role-aware navigation |
| `/admin/profile` | `admin`, `editor` | Edit profile details |
| `/admin/cv` | `admin`, `editor` | Create, edit, and delete CV items |
| `/admin/projects` | `admin`, `editor` | Create, edit, and delete projects |
| `/admin/links` | `admin`, `editor` | Add, edit, delete, reorder (`up`/`down`), and hide/show links |
| `/admin/messages` | `admin` only | View contact submissions newest first |
| `/admin/report` | `admin` only | Filter click analytics, view bar breakdown, and download `.xlsx`/`.pdf` |
| `/admin/users` | `admin` only | List, create, and delete users |
| `/healthz` | Public | Next.js route handler returning `{"status":"ok"}` for container healthchecks |

**Role-aware admin menu:** `editor` sees Profile, CV, Projects, and Links; `admin` additionally sees Messages, Report, and Users. Opening an admin-only URL as an `editor` shows a "not allowed" state.

## Gateway Communication

- **Browser (`typeof window !== 'undefined'`):** Calls relative gateway paths (`/api/...`, `/go/...`) so no backend service ports are exposed. Tokens are kept in memory and `sessionStorage` (`web/src/lib/api/tokenStore.ts`).
- **Server-side rendering (SSR):** Uses `GATEWAY_URL` (`http://gateway` in Docker Compose, configured in `web/src/lib/api/client.ts`) to fetch public data through the internal Docker network.

## Configuration

| Variable | Required / Default | Meaning |
|---|---|---|
| `PORT` | Default `3000` | Next.js standalone server port |
| `GATEWAY_URL` | Default `http://gateway` | Internal gateway URL used during SSR |

## Scripts and Docker Build

```bash
cd web
npm ci              # on Windows, use "npm install --no-save" if @img/sharp lockfile entries mismatch
npm run dev         # next dev
npm run typecheck   # tsc --noEmit
npm run build       # next build (output: "standalone")
npm start           # next start
npm test            # vitest run
```

The multi-stage [Dockerfile](Dockerfile) builds on `node:22-alpine`, copies `.next/standalone`, `.next/static`, and `public`, exposes port `3000`, and starts `node server.js`.

## Tests

- **Unit & component tests (`web/`):** `10 passed` in `tests/web.test.tsx` (login form, role-aware menu, route guard, contact form validation/honeypot/`429`/`emailed=false`, links manager, CV date validation, report filters/export, and empty public page).
- **Browser E2E tests (`web-e2e/`):** Full Playwright Chromium scenario against `http://localhost:8080`. See [../web-e2e/README.md](../web-e2e/README.md).
