'use client';

import React, { useEffect, useState } from 'react';
import { ApiError, apiClient, type WebApiClient } from '@/lib/api/client';
import type { PublicUser, UserRole } from '@/lib/api/types';

export function UsersManager({
  api = apiClient,
}: {
  api?: Pick<WebApiClient, 'listUsers' | 'createUser' | 'deleteUser'>;
}) {
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('editor');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  async function reload() {
    try {
      setUsers(await api.listUsers());
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof ApiError ? err.message : 'Failed to load users.' });
    }
  }

  useEffect(() => {
    void reload();
  }, [api]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!email.trim() || password.length < 8) {
      setFeedback({ ok: false, text: 'Valid email and password (at least 8 characters) are required.' });
      return;
    }

    try {
      await api.createUser({ email: email.trim(), password, role });
      setEmail('');
      setPassword('');
      setRole('editor');
      setFeedback({ ok: true, text: 'User created.' });
      await reload();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof ApiError ? err.message : 'Failed to create user.' });
    }
  }

  async function handleDelete(id: string) {
    try {
      await api.deleteUser(id);
      setConfirmDeleteId(null);
      setFeedback({ ok: true, text: 'User deleted.' });
      await reload();
    } catch (err) {
      setConfirmDeleteId(null);
      setFeedback({ ok: false, text: err instanceof ApiError ? err.message : 'Delete failed.' });
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h1 className="mb-4 text-lg font-bold">Create User</h1>
        <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="user-email" className="block text-sm font-medium text-slate-700">Email</label>
            <input id="user-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="user-pass" className="block text-sm font-medium text-slate-700">Password</label>
            <input id="user-pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="user-role" className="block text-sm font-medium text-slate-700">Role</label>
            <select id="user-role" value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="editor">editor</option>
              <option value="admin">admin</option>
            </select>
          </div>
          {feedback && (
            <p role="alert" className={`sm:col-span-3 rounded p-2 text-sm ${feedback.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>
              {feedback.text}
            </p>
          )}
          <div className="sm:col-span-3">
            <button type="submit" className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
              Create User
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="mb-3 text-base font-bold">Users</h2>
        {users.length === 0 ? (
          <p className="text-sm text-slate-500">No users found.</p>
        ) : (
          <ul className="space-y-2">
            {users.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
                <div>
                  <span className="font-medium text-slate-900">{u.email}</span>
                  <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-xs">{u.role}</span>
                </div>
                <div className="flex gap-2">
                  {confirmDeleteId === u.id ? (
                    <>
                      <button type="button" onClick={() => handleDelete(u.id)} className="rounded bg-red-600 px-2 py-1 text-xs text-white">Confirm</button>
                      <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded border px-2 py-1 text-xs">Cancel</button>
                    </>
                  ) : (
                    <button type="button" onClick={() => setConfirmDeleteId(u.id)} className="rounded border border-red-300 px-2 py-1 text-xs text-red-700">Delete</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
