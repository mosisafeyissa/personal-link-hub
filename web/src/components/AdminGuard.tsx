'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { apiClient, type WebApiClient } from '@/lib/api/client';
import { getToken } from '@/lib/api/tokenStore';
import type { CurrentUser } from '@/lib/api/types';

const EDITOR_LINKS = [
  { href: '/admin/profile', label: 'Profile' },
  { href: '/admin/cv', label: 'CV' },
  { href: '/admin/projects', label: 'Projects' },
  { href: '/admin/links', label: 'Links' },
];

const ADMIN_ONLY_LINKS = [
  { href: '/admin/messages', label: 'Messages' },
  { href: '/admin/report', label: 'Report' },
  { href: '/admin/users', label: 'Users' },
];

interface AdminShellProps {
  children: React.ReactNode;
  api?: Pick<WebApiClient, 'getMe' | 'logout'>;
  currentPath?: string;
  onRedirectToLogin?: () => void;
}

export function AdminShell({
  children,
  api = apiClient,
  currentPath,
  onRedirectToLogin,
}: AdminShellProps) {
  const router = useRouter();
  const nextPath = usePathname();
  const pathname = currentPath ?? nextPath;
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      if (onRedirectToLogin) {
        onRedirectToLogin();
      } else {
        router.replace('/login');
      }
      setLoading(false);
      return;
    }

    let cancelled = false;
    api
      .getMe()
      .then((me) => {
        if (!cancelled) {
          setUser(me);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [api, onRedirectToLogin, router]);

  function handleLogout() {
    api.logout();
    if (onRedirectToLogin) {
      onRedirectToLogin();
    } else {
      router.replace('/login');
    }
  }

  if (loading) {
    return <div className="p-8 text-sm text-slate-600">Loading admin session...</div>;
  }

  if (!user) {
    return <div className="p-8 text-sm text-slate-600">Redirecting to login...</div>;
  }

  const navItems = user.role === 'admin' ? [...EDITOR_LINKS, ...ADMIN_ONLY_LINKS] : EDITOR_LINKS;
  const isAdminOnlyPath = ADMIN_ONLY_LINKS.some((item) => pathname.startsWith(item.href));
  const notAllowed = isAdminOnlyPath && user.role !== 'admin';

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/" className="mr-2 text-sm font-bold text-slate-900">
              Link Hub
            </Link>
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={
                  pathname.startsWith(item.href)
                    ? 'rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white'
                    : 'rounded-md px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100'
                }
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500">
              {user.email} ({user.role})
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Logout
            </button>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-5xl px-4 py-6">
        {notAllowed ? (
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h1 className="text-lg font-bold text-red-700">Not allowed</h1>
            <p className="mt-1 text-sm text-slate-600">
              Your role ({user.role}) does not have permission to access this page.
            </p>
          </div>
        ) : (
          children
        )}
      </main>
    </div>
  );
}
