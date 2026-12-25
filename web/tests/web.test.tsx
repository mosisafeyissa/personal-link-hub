import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AdminShell } from '@/components/AdminGuard';
import { ContactForm } from '@/components/ContactForm';
import { LoginForm } from '@/components/LoginForm';
import { PublicPageView } from '@/components/PublicPageView';
import { CvManager } from '@/components/admin/CvManager';
import { LinksManager } from '@/components/admin/LinksManager';
import { ReportViewer } from '@/components/admin/ReportViewer';
import { ApiError, buildReportExportUrl } from '@/lib/api/client';
import { clearToken, getToken, setToken } from '@/lib/api/tokenStore';

describe('web app', () => {
  it('login form shows an error on 401 and stores the token on success', async () => {
    const user = userEvent.setup();
    const login = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(401, 'UNAUTHORIZED', 'Invalid email or password'))
      .mockImplementationOnce(async () => {
        setToken('demo-jwt');
        return { token: 'demo-jwt', role: 'admin' as const };
      });
    const onSuccess = vi.fn();

    render(<LoginForm api={{ login }} onSuccess={onSuccess} />);

    await user.type(screen.getByLabelText(/email/i), 'admin@example.com');
    await user.type(screen.getByLabelText(/password/i), 'wrong');
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid email or password/i);

    await user.clear(screen.getByLabelText(/password/i));
    await user.type(screen.getByLabelText(/password/i), 'correctpass');
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(getToken()).toBe('demo-jwt');
  });

  it('the menu for admin lists Report, Messages and Users', async () => {
    setToken('admin-tok');
    render(
      <AdminShell
        api={{
          getMe: async () => ({ userId: '1', email: 'a@example.com', role: 'admin' }),
          logout: clearToken,
        }}
        currentPath="/admin/profile"
      >
        <div>Content</div>
      </AdminShell>
    );

    expect(await screen.findByRole('link', { name: 'Report' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Messages' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Users' })).toBeInTheDocument();
  });

  it('the menu for editor does not list Report, Messages or Users', async () => {
    setToken('ed-tok');
    render(
      <AdminShell
        api={{
          getMe: async () => ({ userId: '2', email: 'e@example.com', role: 'editor' }),
          logout: clearToken,
        }}
        currentPath="/admin/profile"
      >
        <div>Content</div>
      </AdminShell>
    );

    expect(await screen.findByRole('link', { name: 'Links' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Report' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Messages' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
  });

  it('opening an admin-only page as an editor shows not allowed', async () => {
    setToken('ed-tok');
    render(
      <AdminShell
        api={{
          getMe: async () => ({ userId: '2', email: 'e@example.com', role: 'editor' }),
          logout: clearToken,
        }}
        currentPath="/admin/report"
      >
        <div>Secret Report</div>
      </AdminShell>
    );

    expect(await screen.findByText(/not allowed/i)).toBeInTheDocument();
    expect(screen.queryByText('Secret Report')).not.toBeInTheDocument();
  });

  it('no token redirects to /login', async () => {
    clearToken();
    const redirectSpy = vi.fn();
    render(
      <AdminShell
        api={{
          getMe: vi.fn(),
          logout: clearToken,
        }}
        currentPath="/admin/profile"
        onRedirectToLogin={redirectSpy}
      >
        <div>Content</div>
      </AdminShell>
    );

    await waitFor(() => expect(redirectSpy).toHaveBeenCalled());
  });

  it('contact form validates fields, keeps honeypot empty, and shows 429 and emailed=false messages', async () => {
    const user = userEvent.setup();
    const submitContact = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(429, 'RATE_LIMITED', 'Too many'))
      .mockResolvedValueOnce({ stored: true, emailed: false });

    render(<ContactForm api={{ submitContact }} />);

    // Invalid empty name
    await user.click(screen.getByRole('button', { name: /send message/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/name must be between 1 and 100/i);

    // Invalid email
    await user.type(screen.getByLabelText(/^name$/i), 'Abebe');
    await user.type(screen.getByLabelText(/^email$/i), 'bad-email');
    await user.type(screen.getByLabelText(/^message$/i), 'Hello');
    await user.click(screen.getByRole('button', { name: /send message/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/valid email/i);

    // 429 error
    await user.clear(screen.getByLabelText(/^email$/i));
    await user.type(screen.getByLabelText(/^email$/i), 'abebe@example.com');
    await user.click(screen.getByRole('button', { name: /send message/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/too many messages, try later/i);
    expect(submitContact).toHaveBeenCalledWith(expect.objectContaining({ website: '' }));

    // emailed=false warning
    await user.click(screen.getByRole('button', { name: /send message/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/saved, but the e-mail could not be sent/i);
  });

  it('links manager calls move up/down and hide with the right ids', async () => {
    const user = userEvent.setup();
    const moveLink = vi.fn().mockResolvedValue({});
    const setLinkVisibility = vi.fn().mockResolvedValue({});

    render(
      <LinksManager
        api={{
          listAllLinks: async () => [
            { id: 'link-1', label: 'GitHub', url: 'https://github.com', position: 0, hidden: false },
            { id: 'link-2', label: 'Docs', url: 'https://example.com', position: 1, hidden: false },
          ],
          createLink: vi.fn(),
          updateLink: vi.fn(),
          deleteLink: vi.fn(),
          moveLink,
          setLinkVisibility,
        }}
      />
    );

    await screen.findByText('GitHub');
    await user.click(screen.getAllByRole('button', { name: 'Move Up' })[1]);
    expect(moveLink).toHaveBeenCalledWith('link-2', 'up');

    await user.click(screen.getAllByRole('button', { name: 'Move Down' })[0]);
    expect(moveLink).toHaveBeenCalledWith('link-1', 'down');

    await user.click(screen.getAllByRole('button', { name: 'Hide' })[0]);
    expect(setLinkVisibility).toHaveBeenCalledWith('link-1', true);
  });

  it('CV form rejects an end date before the start date', async () => {
    const user = userEvent.setup();
    const createCvItem = vi.fn();

    render(
      <CvManager
        api={{
          listCvItems: async () => [],
          createCvItem,
          updateCvItem: vi.fn(),
          deleteCvItem: vi.fn(),
        }}
      />
    );

    await user.type(screen.getByLabelText(/title/i), 'Engineer');
    await user.type(screen.getByLabelText(/place/i), 'AASTU');
    await user.type(screen.getByLabelText(/start date/i), '2025-05-01');
    await user.type(screen.getByLabelText(/end date/i), '2024-01-01');
    await user.type(screen.getByLabelText(/description/i), 'Work');
    await user.click(screen.getByRole('button', { name: /add cv item/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/end date cannot be before start date/i);
    expect(createCvItem).not.toHaveBeenCalled();
  });

  it('report page sends the selected filters and builds the export URL correctly', async () => {
    const user = userEvent.setup();
    const getReport = vi.fn().mockResolvedValue({
      groupBy: 'country',
      filters: {},
      rows: [{ key: 'ET', label: 'ET', clicks: 4 }],
      total: 4,
    });

    render(<ReportViewer api={{ getReport, downloadReport: vi.fn() }} />);
    await screen.findAllByText('ET');

    await user.selectOptions(screen.getByLabelText(/group by/i), 'country');
    await user.type(screen.getByLabelText(/country/i), 'ET');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() =>
      expect(getReport).toHaveBeenCalledWith(expect.objectContaining({ country: 'ET' }), 'country')
    );

    expect(buildReportExportUrl({ country: 'ET', from: '2026-12-01' }, 'country', 'xlsx')).toBe(
      '/api/report/export?groupBy=country&from=2026-12-01&country=ET&format=xlsx'
    );
  });

  it('public page renders gracefully with empty data', () => {
    render(<PublicPageView profile={null} cvItems={[]} projects={[]} links={[]} />);

    expect(screen.getByRole('heading', { name: /personal link hub/i })).toBeInTheDocument();
    expect(screen.getByText(/no links published yet/i)).toBeInTheDocument();
    expect(screen.getByText(/no cv items added yet/i)).toBeInTheDocument();
    expect(screen.getByText(/no projects added yet/i)).toBeInTheDocument();
  });
});
