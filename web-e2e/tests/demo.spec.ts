import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { expect, test } from '@playwright/test';

const SHOTS_DIR = path.resolve(__dirname, '../../docs/screenshots');
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@example.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin12345';
const EDITOR_EMAIL = `editor.e2e.${Date.now()}@example.com`;
const EDITOR_PASSWORD = 'editorpass123';
const MAILPIT_URL = process.env.MAILPIT_URL || 'http://127.0.0.1:8025';

test.beforeAll(() => {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
});

test('full end-to-end live demo scenario', async ({ page, request }) => {
  const baseUrl = process.env.BASE_URL || 'http://localhost:8080';

  // 1) Admin logs in and sees full menu
  await page.goto('/login');
  await page.getByLabel('Email').fill(ADMIN_EMAIL);
  await page.getByLabel('Password').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page.getByRole('link', { name: 'Report' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Messages' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Users' })).toBeVisible();
  await page.screenshot({ path: path.join(SHOTS_DIR, '01-admin-menu.png'), fullPage: true });

  // 2) Admin creates an editor through Users page
  await page.getByRole('link', { name: 'Users' }).click();
  await expect(page).toHaveURL(/\/admin\/users/);
  await expect(page.getByRole('heading', { name: 'Create User' })).toBeVisible();
  await page.getByLabel('Email').fill(EDITOR_EMAIL);
  await page.getByLabel('Password').fill(EDITOR_PASSWORD);
  await page.getByLabel('Role').selectOption('editor');
  await page.getByRole('button', { name: 'Create User' }).click();
  await expect(page.getByText(EDITOR_EMAIL)).toBeVisible();
  await page.screenshot({ path: path.join(SHOTS_DIR, '02-editor-created.png'), fullPage: true });

  // 3) Logout; editor logs in; menu hides admin-only items; /admin/report -> Not allowed
  await page.getByRole('button', { name: 'Logout' }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel('Email').fill(EDITOR_EMAIL);
  await page.getByLabel('Password').fill(EDITOR_PASSWORD);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page.getByRole('link', { name: 'Links' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Report' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Messages' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Users' })).toHaveCount(0);
  await page.goto('/admin/report');
  await expect(page.getByRole('heading', { name: 'Not allowed' })).toBeVisible();
  await page.screenshot({ path: path.join(SHOTS_DIR, '03-editor-not-allowed.png'), fullPage: true });

  // 4) Editor edits profile, adds CV item and project
  await page.getByRole('link', { name: 'Profile' }).click();
  await expect(page).toHaveURL(/\/admin\/profile/);
  await expect(page.getByLabel('Name')).toBeVisible();
  await page.getByLabel('Name').fill('Abebe Bikila');
  await page.getByLabel('Title').fill('Software Engineer');
  await page.getByLabel('Bio').fill('Component-based systems portfolio.');
  await page.getByLabel('Contact Email').fill('abebe@example.com');
  await page.getByRole('button', { name: 'Save Profile' }).click();
  await expect(page.getByText('Profile saved.')).toBeVisible();

  await page.getByRole('link', { name: 'CV' }).click();
  await expect(page).toHaveURL(/\/admin\/cv/);
  await expect(page.getByLabel('Type')).toBeVisible();
  await page.getByLabel('Type').selectOption('education');
  await page.getByLabel('Title').fill('BSc Software Engineering');
  await page.getByLabel('Place').fill('AASTU');
  await page.getByLabel('Start Date').fill('2022-09-01');
  await page.getByLabel('Description').fill('Fifth year student');
  await page.getByRole('button', { name: 'Add CV Item' }).click();
  await expect(page.getByText('BSc Software Engineering').first()).toBeVisible();

  await page.getByRole('link', { name: 'Projects' }).click();
  await expect(page).toHaveURL(/\/admin\/projects/);
  await expect(page.getByRole('heading', { name: 'Add Project' })).toBeVisible();
  await page.getByLabel('Title').fill('Personal Link Hub');
  await page.getByLabel('Description').fill('Microservices demo');
  await page.getByLabel('URL (optional)', { exact: true }).fill(`${baseUrl}/login`);
  await page.getByRole('button', { name: 'Add Project' }).click();
  await expect(page.getByText('Personal Link Hub').first()).toBeVisible();
  await page.screenshot({ path: path.join(SHOTS_DIR, '04-content-saved.png'), fullPage: true });

  // 5) Editor adds three links, moves one up, hides one
  await page.getByRole('link', { name: 'Links' }).click();
  await expect(page).toHaveURL(/\/admin\/links/);
  await expect(page.getByRole('heading', { name: 'Add Link' })).toBeVisible();
  for (const [label, url] of [
    ['Docs', `${baseUrl}/login`],
    ['Hidden Link', `${baseUrl}/healthz`],
    ['Portfolio', `${baseUrl}/`],
  ]) {
    await page.getByLabel('Label').fill(label);
    await page.getByLabel('URL').fill(url);
    await page.getByRole('button', { name: 'Add Link' }).click();
    await expect(page.getByText(label).first()).toBeVisible();
  }
  await page.locator('li', { hasText: 'Portfolio' }).first().getByRole('button', { name: 'Move Up' }).click();
  await page.locator('li', { hasText: 'Hidden Link' }).first().getByRole('button', { name: 'Hide' }).click();
  await expect(page.getByText('Hidden', { exact: true }).first()).toBeVisible();
  await page.screenshot({ path: path.join(SHOTS_DIR, '05-links-managed.png'), fullPage: true });

  // 10b) Phone-sized screenshot of admin links page while still logged in
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(SHOTS_DIR, '10b-mobile-admin-links.png'), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 720 });

  // 6) Logged-out visitor opens "/" and sees profile, CV, project, and 2 visible links; clicks link -> 302
  await page.getByRole('button', { name: 'Logout' }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Abebe Bikila' })).toBeVisible();
  await expect(page.getByText('BSc Software Engineering').first()).toBeVisible();
  await expect(page.getByText('Personal Link Hub').first()).toBeVisible();
  await expect(page.getByRole('link', { name: /Docs/ }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /Portfolio/ }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /Hidden Link/ })).toHaveCount(0);
  await page.screenshot({ path: path.join(SHOTS_DIR, '06-public-site.png'), fullPage: true });

  // Verify 302 + final URL via popup click
  const href = await page.getByRole('link', { name: /Docs/ }).first().getAttribute('href');
  const noFollow = await request.get(`${baseUrl}${href}`, { maxRedirects: 0 });
  expect(noFollow.status()).toBe(302);
  const [popup] = await Promise.all([
    page.waitForEvent('popup'),
    page.getByRole('link', { name: /Docs/ }).first().click(),
  ]);
  await popup.waitForLoadState();
  expect(popup.url()).toContain('/login');
  await popup.close();

  // 10a) Phone-sized screenshot of public page
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(SHOTS_DIR, '10a-mobile-public.png'), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 720 });

  // 7) Visitor submits contact form: valid -> Mailpit -> invalid -> 4x rate limit 429
  const visitorEmail = `visitor.${Date.now()}@example.com`;
  await page.getByLabel('Name').fill('Selam');
  await page.getByLabel('Email').fill(visitorEmail);
  await page.getByLabel('Message').fill('Hello from Playwright!');
  await page.getByRole('button', { name: 'Send Message' }).click();
  await expect(page.getByText(/Message sent!/i)).toBeVisible();

  const mpRes = await request.get(`${MAILPIT_URL}/api/v1/messages`);
  expect(mpRes.ok()).toBe(true);
  const mpData = await mpRes.json();
  expect(mpData.total).toBeGreaterThanOrEqual(1);

  await page.getByLabel('Name').fill('Selam');
  await page.getByLabel('Email').fill('bad-email');
  await page.getByLabel('Message').fill('Hi');
  await page.getByRole('button', { name: 'Send Message' }).click();
  await expect(page.getByText(/valid email/i)).toBeVisible();

  for (let i = 0; i < 3; i++) {
    await page.getByLabel('Name').fill('Selam');
    await page.getByLabel('Email').fill(visitorEmail);
    await page.getByLabel('Message').fill(`Attempt ${i + 2}`);
    await page.getByRole('button', { name: 'Send Message' }).click();
    if (i < 2) {
      await expect(page.getByText(/Message sent!/i)).toBeVisible();
    } else {
      await expect(page.getByText(/Too many messages, try later/i)).toBeVisible();
    }
  }
  await page.screenshot({ path: path.join(SHOTS_DIR, '07-contact-429.png'), fullPage: true });

  // 8) Admin logs in, opens Messages, sees message with status sent
  await page.goto('/login');
  await page.getByLabel('Email').fill(ADMIN_EMAIL);
  await page.getByLabel('Password').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await page.getByRole('link', { name: 'Messages' }).click();
  await expect(page).toHaveURL(/\/admin\/messages/);
  await expect(page.getByText('Hello from Playwright!').first()).toBeVisible();
  await expect(page.getByText('sent').first()).toBeVisible();
  await page.screenshot({ path: path.join(SHOTS_DIR, '08-admin-messages.png'), fullPage: true });

  // 9) Admin opens Report, tests groupBy & filters, downloads Excel & PDF and verifies xlsx
  await page.getByRole('link', { name: 'Report' }).click();
  await expect(page).toHaveURL(/\/admin\/report/);
  await expect(page.getByLabel('Group By')).toBeVisible();
  for (const gb of ['day', 'link', 'country', 'device']) {
    await page.getByLabel('Group By').selectOption(gb);
    await page.getByRole('button', { name: 'Apply Filters' }).click();
    await expect(page.locator('tfoot')).toContainText('Total');
  }
  await page.getByLabel('Group By').selectOption('link');
  await page.getByRole('button', { name: 'Apply Filters' }).click();
  await expect(page.locator('tbody')).toContainText('Docs');

  const [xlsxDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download Excel' }).click(),
  ]);
  const xlsxPath = await xlsxDownload.path();
  expect(xlsxPath).toBeTruthy();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(xlsxPath!);
  const ws = wb.getWorksheet('Click Report');
  expect(ws).toBeDefined();
  expect(ws!.getRow(5).getCell(2).value).toBe('Docs');

  const [pdfDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download PDF' }).click(),
  ]);
  const pdfPath = await pdfDownload.path();
  expect(fs.statSync(pdfPath!).size).toBeGreaterThan(100);
  await page.screenshot({ path: path.join(SHOTS_DIR, '09-admin-report.png'), fullPage: true });
});
