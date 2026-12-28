# UI Design Document — Personal Website & Link Hub (`web`, C1)

## 1. Sitemap

- `/` — Public Personal Website & Link Hub (Profile, CV, Projects, Visible Links, Contact Form)
- `/login` — Owner Login Page
- `/admin` — Admin Dashboard Shell (redirects to `/admin/profile` or shows overview)
  - `/admin/profile` — Profile Editor (`admin`, `editor`)
  - `/admin/cv` — CV Items Manager (`admin`, `editor`)
  - `/admin/projects` — Projects Manager (`admin`, `editor`)
  - `/admin/links` — Links Manager (`admin`, `editor`)
  - `/admin/messages` — Contact Messages Viewer (`admin` only)
  - `/admin/report` — Click Analytics Report & Export (`admin` only)
  - `/admin/users` — User Management (`admin` only)

## 2. Page Descriptions

| Page | Purpose | Content & Main Actions | Loading / Empty / Error States |
|---|---|---|---|
| `/` | Public showcase & contact | Profile header, grouped CV (`education`, `experience`, `skill`), ordered projects, visible links (`/go/{id}` new tab), contact form with hidden `website` honeypot | Server-fetched initial data; graceful empty placeholders ("No profile/CV/projects/links yet"); inline validation + `400`/`429`/`emailed=false` notices |
| `/login` | Authenticate owner | Email & password form -> `POST /api/auth/login` -> stores JWT in memory + `sessionStorage` -> redirects to `/admin` | Loading button state; generic `401` error without revealing email vs password |
| `/admin/profile` | Edit owner profile | Form for `name`, `title`, `bio`, `photoUrl`, `contactEmail` -> `PUT /api/content/profile` | Loading state; prefilled or blank form; inline validation + save success/error banner |
| `/admin/cv` | Manage CV items | List + add/edit/delete form (`type`, `title`, `place`, `startDate`, `endDate`, `description`), inline delete confirmation | Loading skeleton; "No CV items yet" empty state; date/required validation + feedback banner |
| `/admin/projects` | Manage projects | List + add/edit/delete form (`title`, `description`, `url`, `imageUrl`, `position`), inline delete confirmation | Loading skeleton; "No projects yet" empty state; URL (`http/https`) validation + banner |
| `/admin/links` | Manage link hub | Ordered list (`GET /api/links/all`) with `hidden` badge, add/edit/delete, move up/down, hide/show | Loading state; "No links yet" empty state; inline delete confirmation + action banner |
| `/admin/messages` | View contact messages | Newest-first table (`name`, `email`, `message`, `status`, `createdAt`) | Loading state; "No messages yet" empty state; `403` "Not allowed" guard for `editor` |
| `/admin/report` | Click analytics & export | Filters (`from`, `to`, `linkId`, `country`, `device`), `groupBy`, table + total, CSS bar chart, XLSX/PDF download buttons | Loading state; `rows: []` -> "No clicks match filters"; `400` reversed-date banner; `403` guard |
| `/admin/users` | Manage accounts | User table (`email`, `role`, `createdAt`), create user form (password >= 8), inline delete confirmation | Loading state; `400` last-admin error banner; `403` guard for `editor` |

## 3. Component List

- `PublicHeader` / `PublicSection` — responsive container (`min-width: 360px`)
- `ContactForm` — client-validated form + hidden `website` honeypot (`aria-hidden="true"`, `tabIndex={-1}`, off-screen)
- `AdminGuard` — checks token + `GET /api/auth/me`; redirects to `/login` on missing/`401`, renders "Not allowed" on `editor` accessing admin-only routes
- `AdminNav` — role-aware sidebar/top nav + Logout button
- `InlineConfirm` — two-step Delete / Confirm / Cancel control (no `window.confirm`)
- `StatusBanner` — success (`green`) and error (`red`) feedback alerts
- `BarChart` — plain HTML/CSS horizontal percentage bars for report rows

## 4. Colour & Typography

- **Colours:** Clean light surface (`#f8fafc` slate-50 background, `#ffffff` cards, `#0f172a` slate-900 text, `#2563eb` blue-600 primary accent, `#dc2626` red-600 danger/error, `#16a34a` green-600 success, `#f59e0b` amber-500 hidden/warning badge).
- **Typography:** System sans-serif stack (`Inter`, `system-ui`, `sans-serif`), clear hierarchy (`2rem` page title, `1.25rem` section headings, `0.95rem` body, `0.85rem` metadata).

## 5. Role Matrix

| Route / Feature | Public | `editor` | `admin` |
|---|---|---|---|
| `/` (View profile, CV, projects, visible links, submit contact) | Yes | Yes | Yes |
| `/login` | Yes | Yes | Yes |
| `/admin/profile`, `/admin/cv`, `/admin/projects`, `/admin/links` | No | Yes | Yes |
| `/admin/messages`, `/admin/report`, `/admin/users` | No | No ("Not allowed") | Yes |
