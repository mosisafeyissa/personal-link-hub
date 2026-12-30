# Web End-to-End Browser Tests

Playwright Chromium test suite ([tests/demo.spec.ts](tests/demo.spec.ts)) exercising the full user interface against the running gateway (`http://localhost:8080`).

## What It Covers

- Admin login and full navigation menu (`Messages`, `Report`, `Users`)
- Creating an `editor` user, logging in as `editor`, and verifying `not allowed` on `/admin/report`
- Editing profile, adding a CV item and project, managing links (add, reorder, hide)
- Public site `/` rendering, `/go/{id}` click redirect (`302`), contact form submission, Mailpit delivery, and `429` rate-limit message
- Admin `Messages` inbox and `Report` analytics/export (`xlsx` and `pdf`)
- Mobile (`390px`) responsive screenshots saved to `../docs/screenshots/`

## How to Run

Ensure all 9 containers are running on `http://localhost:8080`, then:

```bash
cd web-e2e
npm install --no-save
npx playwright install --with-deps chromium
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=admin12345 npx playwright test --reporter=list
```

*(Replace `ADMIN_EMAIL` and `ADMIN_PASSWORD` with the values from your `.env`; the example values above are the `.env.example` demo placeholders.)*
