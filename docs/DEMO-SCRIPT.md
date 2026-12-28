# 10-Minute Live Presentation Demo Script — Personal Website & Link Hub

## Setup Before Presenting
- Stack running via `docker compose up --build -d` (gateway at `http://localhost:8080`, Mailpit at `http://127.0.0.1:8025`).
- Keep `.env` credentials handy (`ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`).

## Minute-by-Minute Script

1. **0:00–1:30 — Architecture & Public Empty/Initial Site (M1 / M6)**
   - Open `http://localhost:8080/` in the browser. Show that `nginx` serves Next.js (`web`) on `/` while routing `/api/*` and `/go/*` to the 5 backend services.
2. **1:30–3:00 — Admin Login & Role Creation (M1)**
   - Click **Admin Login** (`/login`). Log in with `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
   - Point out the full admin menu: **Profile, CV, Projects, Links, Messages, Report, Users**.
   - Open **Users**, create an `editor` account (`editor@example.com` / `editorpass123` / `editor`).
   - Click **Logout**.
3. **3:00–5:00 — Editor Role & Content/Links Management (M2 / M3 / M6)**
   - Log in as `editor@example.com`. Point out that **Messages, Report, Users** are hidden.
   - Manually visit `/admin/report` in the address bar -> show `"Not allowed"`.
   - Open **Profile**, update Name/Title/Bio/Contact Email, click **Save Profile**.
   - Open **CV**, add an `education` item (`BSc Software Engineering`, `AASTU`, `2022-09-01`).
   - Open **Projects**, add a project (`Personal Link Hub`).
   - Open **Links**, add 3 links (`GitHub`, `Hidden Link`, `Portfolio`), click **Move Up** on `Portfolio`, click **Hide** on `Hidden Link`.
   - Click **Logout**.
4. **5:00–7:00 — Visitor Experience, Redirects & Contact Form (M3 / M4 / M6)**
   - Open `http://localhost:8080/`. Show the updated Profile, CV, Project, and only the 2 visible links in the new order.
   - Click `GitHub` -> opens `/go/{id}` (`302` redirect) in a new tab and records a click asynchronously.
   - Fill the **Contact** form (`Selam`, `selam@example.com`, `Hello from the demo!`) -> click **Send Message** -> show success message.
   - Open Mailpit (`http://127.0.0.1:8025`) and show the delivered email with `Reply-To: selam@example.com`.
5. **7:00–9:30 — Admin Messages, Click Analytics & Export (M4 / M5)**
   - Log back in as `admin`.
   - Open **Messages** -> show `Selam`'s message with status `sent`.
   - Open **Report** -> switch **Group By** (`link`, `country`, `device`, `day`), show the bar chart and table total.
   - Click **Download Excel** and **Download PDF** -> open the downloaded `.xlsx` to show it matches the screen totals.
6. **9:30–10:00 — Q&A & Wrap-up**
   - Summarize component encapsulation (separate DB schemas, OpenAPI contracts, gateway mediation).
