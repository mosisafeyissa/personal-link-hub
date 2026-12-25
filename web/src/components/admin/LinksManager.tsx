'use client';

import React, { useEffect, useState } from 'react';
import { ApiError, apiClient, type WebApiClient } from '@/lib/api/client';
import type { LinkItem } from '@/lib/api/types';

function isValidHttpUrl(v: string): boolean {
  return v.startsWith('http://') || v.startsWith('https://');
}

export function LinksManager({
  api = apiClient,
}: {
  api?: Pick<
    WebApiClient,
    'listAllLinks' | 'createLink' | 'updateLink' | 'deleteLink' | 'moveLink' | 'setLinkVisibility'
  >;
}) {
  const [links, setLinks] = useState<LinkItem[]>([]);
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  async function reload() {
    try {
      setLinks(await api.listAllLinks());
    } catch {
      setFeedback({ ok: false, text: 'Failed to load links.' });
    }
  }

  useEffect(() => {
    void reload();
  }, [api]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (!label.trim() || label.trim().length > 60) {
      setFeedback({ ok: false, text: 'Label must be between 1 and 60 characters.' });
      return;
    }
    if (!isValidHttpUrl(url.trim())) {
      setFeedback({ ok: false, text: 'URL must start with http:// or https://.' });
      return;
    }

    try {
      if (editingId) {
        await api.updateLink(editingId, { label: label.trim(), url: url.trim() });
        setFeedback({ ok: true, text: 'Link updated.' });
      } else {
        await api.createLink({ label: label.trim(), url: url.trim() });
        setFeedback({ ok: true, text: 'Link added.' });
      }
      setLabel('');
      setUrl('');
      setEditingId(null);
      await reload();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof ApiError ? err.message : 'Failed to save link.' });
    }
  }

  async function handleMove(id: string, direction: 'up' | 'down') {
    try {
      await api.moveLink(id, direction);
      setFeedback({ ok: true, text: `Moved link ${direction}.` });
      await reload();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof ApiError ? err.message : 'Move failed.' });
    }
  }

  async function handleToggleVisibility(item: LinkItem) {
    try {
      await api.setLinkVisibility(item.id, !item.hidden);
      setFeedback({ ok: true, text: item.hidden ? 'Link is now visible.' : 'Link hidden.' });
      await reload();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof ApiError ? err.message : 'Visibility change failed.' });
    }
  }

  async function handleDelete(id: string) {
    try {
      await api.deleteLink(id);
      setConfirmDeleteId(null);
      setFeedback({ ok: true, text: 'Link deleted.' });
      await reload();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof ApiError ? err.message : 'Delete failed.' });
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h1 className="mb-4 text-lg font-bold">{editingId ? 'Edit Link' : 'Add Link'}</h1>
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="link-label" className="block text-sm font-medium text-slate-700">Label</label>
            <input id="link-label" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="GitHub" />
          </div>
          <div>
            <label htmlFor="link-url" className="block text-sm font-medium text-slate-700">URL</label>
            <input id="link-url" value={url} onChange={(e) => setUrl(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="https://github.com/..." />
          </div>
          {feedback && (
            <p role="alert" className={`sm:col-span-2 rounded p-2 text-sm ${feedback.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>
              {feedback.text}
            </p>
          )}
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
              {editingId ? 'Update Link' : 'Add Link'}
            </button>
            {editingId && (
              <button type="button" onClick={() => { setEditingId(null); setLabel(''); setUrl(''); }} className="rounded-md border px-4 py-2 text-sm">
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="mb-3 text-base font-bold">Links</h2>
        {links.length === 0 ? (
          <p className="text-sm text-slate-500">No links yet.</p>
        ) : (
          <ul className="space-y-3">
            {links.map((item, idx) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
                <div className="min-w-0">
                  <span className="mr-2 text-xs text-slate-400">#{idx + 1}</span>
                  <span className="font-medium text-slate-900">{item.label}</span>
                  {item.hidden && (
                    <span className="ml-2 rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                      Hidden
                    </span>
                  )}
                  <p className="truncate text-xs text-slate-500">{item.url}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => handleMove(item.id, 'up')} className="rounded border px-2 py-1 text-xs">Move Up</button>
                  <button type="button" onClick={() => handleMove(item.id, 'down')} className="rounded border px-2 py-1 text-xs">Move Down</button>
                  <button type="button" onClick={() => handleToggleVisibility(item)} className="rounded border px-2 py-1 text-xs">
                    {item.hidden ? 'Show' : 'Hide'}
                  </button>
                  <button type="button" onClick={() => { setEditingId(item.id); setLabel(item.label); setUrl(item.url); }} className="rounded border px-2 py-1 text-xs">Edit</button>
                  {confirmDeleteId === item.id ? (
                    <>
                      <button type="button" onClick={() => handleDelete(item.id)} className="rounded bg-red-600 px-2 py-1 text-xs text-white">Confirm</button>
                      <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded border px-2 py-1 text-xs">Cancel</button>
                    </>
                  ) : (
                    <button type="button" onClick={() => setConfirmDeleteId(item.id)} className="rounded border border-red-300 px-2 py-1 text-xs text-red-700">Delete</button>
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
