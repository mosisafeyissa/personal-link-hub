'use client';

import React, { useEffect, useState } from 'react';
import { ApiError, apiClient, type WebApiClient } from '@/lib/api/client';
import type { CvItem, CvItemInput, CvItemType } from '@/lib/api/types';

const EMPTY_CV: CvItemInput = {
  type: 'experience',
  title: '',
  place: '',
  startDate: '',
  endDate: null,
  description: '',
};

export function CvManager({
  api = apiClient,
}: {
  api?: Pick<WebApiClient, 'listCvItems' | 'createCvItem' | 'updateCvItem' | 'deleteCvItem'>;
}) {
  const [items, setItems] = useState<CvItem[]>([]);
  const [form, setForm] = useState<CvItemInput>(EMPTY_CV);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  async function reload() {
    try {
      setItems(await api.listCvItems());
    } catch {
      setFeedback({ ok: false, text: 'Failed to load CV items.' });
    }
  }

  useEffect(() => {
    void reload();
  }, [api]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (!form.title.trim() || !form.place.trim() || !form.startDate.trim() || !form.description.trim()) {
      setFeedback({ ok: false, text: 'Title, place, start date, and description are required.' });
      return;
    }
    if (form.endDate && form.endDate < form.startDate) {
      setFeedback({ ok: false, text: 'End date cannot be before start date.' });
      return;
    }

    const payload: CvItemInput = {
      type: form.type,
      title: form.title.trim(),
      place: form.place.trim(),
      startDate: form.startDate.trim(),
      endDate: form.endDate?.trim() || null,
      description: form.description.trim(),
    };

    try {
      if (editingId) {
        await api.updateCvItem(editingId, payload);
        setFeedback({ ok: true, text: 'CV item updated.' });
      } else {
        await api.createCvItem(payload);
        setFeedback({ ok: true, text: 'CV item added.' });
      }
      setForm(EMPTY_CV);
      setEditingId(null);
      await reload();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof ApiError ? err.message : 'Failed to save CV item.' });
    }
  }

  async function handleDelete(id: string) {
    try {
      await api.deleteCvItem(id);
      setConfirmDeleteId(null);
      setFeedback({ ok: true, text: 'CV item deleted.' });
      await reload();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof ApiError ? err.message : 'Delete failed.' });
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h1 className="mb-4 text-lg font-bold">{editingId ? 'Edit CV Item' : 'Add CV Item'}</h1>
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cv-type" className="block text-sm font-medium text-slate-700">Type</label>
            <select id="cv-type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as CvItemType })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="education">education</option>
              <option value="experience">experience</option>
              <option value="skill">skill</option>
            </select>
          </div>
          <div>
            <label htmlFor="cv-title" className="block text-sm font-medium text-slate-700">Title</label>
            <input id="cv-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="cv-place" className="block text-sm font-medium text-slate-700">Place</label>
            <input id="cv-place" value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="cv-start" className="block text-sm font-medium text-slate-700">Start Date</label>
            <input id="cv-start" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="cv-end" className="block text-sm font-medium text-slate-700">End Date (optional)</label>
            <input id="cv-end" type="date" value={form.endDate ?? ''} onChange={(e) => setForm({ ...form, endDate: e.target.value || null })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="cv-desc" className="block text-sm font-medium text-slate-700">Description</label>
            <textarea id="cv-desc" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          {feedback && (
            <p role="alert" className={`sm:col-span-2 rounded p-2 text-sm ${feedback.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>
              {feedback.text}
            </p>
          )}
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
              {editingId ? 'Update CV Item' : 'Add CV Item'}
            </button>
            {editingId && (
              <button type="button" onClick={() => { setEditingId(null); setForm(EMPTY_CV); }} className="rounded-md border border-slate-300 px-4 py-2 text-sm">
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="mb-3 text-base font-bold">CV Items</h2>
        {items.length === 0 ? (
          <p className="text-sm text-slate-500">No CV items yet.</p>
        ) : (
          <ul className="space-y-3">
            {items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
                <div>
                  <span className="mr-2 rounded bg-slate-100 px-2 py-0.5 text-xs uppercase">{item.type}</span>
                  <span className="font-medium">{item.title}</span> — <span className="text-sm text-slate-600">{item.place}</span>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => { setEditingId(item.id); setForm({ ...item }); }} className="rounded border px-2 py-1 text-xs">Edit</button>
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
