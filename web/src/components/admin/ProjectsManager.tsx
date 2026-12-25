'use client';

import React, { useEffect, useState } from 'react';
import { ApiError, apiClient, type WebApiClient } from '@/lib/api/client';
import type { Project, ProjectInput } from '@/lib/api/types';

const EMPTY_PROJECT: ProjectInput = {
  title: '',
  description: '',
  url: '',
  imageUrl: '',
  position: 0,
};

function isValidHttpUrl(v: string): boolean {
  return v.startsWith('http://') || v.startsWith('https://');
}

export function ProjectsManager({
  api = apiClient,
}: {
  api?: Pick<WebApiClient, 'listProjects' | 'createProject' | 'updateProject' | 'deleteProject'>;
}) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [form, setForm] = useState<ProjectInput>(EMPTY_PROJECT);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  async function reload() {
    try {
      setProjects(await api.listProjects());
    } catch {
      setFeedback({ ok: false, text: 'Failed to load projects.' });
    }
  }

  useEffect(() => {
    void reload();
  }, [api]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (!form.title.trim() || !form.description.trim()) {
      setFeedback({ ok: false, text: 'Title and description are required.' });
      return;
    }
    const url = (form.url ?? '').trim();
    const imageUrl = (form.imageUrl ?? '').trim();
    if (url && !isValidHttpUrl(url)) {
      setFeedback({ ok: false, text: 'Project URL must start with http:// or https://.' });
      return;
    }
    if (imageUrl && !isValidHttpUrl(imageUrl)) {
      setFeedback({ ok: false, text: 'Image URL must start with http:// or https://.' });
      return;
    }

    const payload: ProjectInput = {
      title: form.title.trim(),
      description: form.description.trim(),
      url: url || null,
      imageUrl: imageUrl || null,
      position: Number(form.position) || 0,
    };

    try {
      if (editingId) {
        await api.updateProject(editingId, payload);
        setFeedback({ ok: true, text: 'Project updated.' });
      } else {
        await api.createProject(payload);
        setFeedback({ ok: true, text: 'Project added.' });
      }
      setForm(EMPTY_PROJECT);
      setEditingId(null);
      await reload();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof ApiError ? err.message : 'Failed to save project.' });
    }
  }

  async function handleDelete(id: string) {
    try {
      await api.deleteProject(id);
      setConfirmDeleteId(null);
      setFeedback({ ok: true, text: 'Project deleted.' });
      await reload();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof ApiError ? err.message : 'Delete failed.' });
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h1 className="mb-4 text-lg font-bold">{editingId ? 'Edit Project' : 'Add Project'}</h1>
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="proj-title" className="block text-sm font-medium text-slate-700">Title</label>
            <input id="proj-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="proj-pos" className="block text-sm font-medium text-slate-700">Position</label>
            <input id="proj-pos" type="number" min={0} value={form.position} onChange={(e) => setForm({ ...form, position: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="proj-url" className="block text-sm font-medium text-slate-700">URL (optional)</label>
            <input id="proj-url" value={form.url ?? ''} onChange={(e) => setForm({ ...form, url: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="proj-img" className="block text-sm font-medium text-slate-700">Image URL (optional)</label>
            <input id="proj-img" value={form.imageUrl ?? ''} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="proj-desc" className="block text-sm font-medium text-slate-700">Description</label>
            <textarea id="proj-desc" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          {feedback && (
            <p role="alert" className={`sm:col-span-2 rounded p-2 text-sm ${feedback.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>
              {feedback.text}
            </p>
          )}
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
              {editingId ? 'Update Project' : 'Add Project'}
            </button>
            {editingId && (
              <button type="button" onClick={() => { setEditingId(null); setForm(EMPTY_PROJECT); }} className="rounded-md border px-4 py-2 text-sm">
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="mb-3 text-base font-bold">Projects</h2>
        {projects.length === 0 ? (
          <p className="text-sm text-slate-500">No projects yet.</p>
        ) : (
          <ul className="space-y-3">
            {projects.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
                <div>
                  <span className="mr-2 text-xs text-slate-400">#{p.position}</span>
                  <span className="font-medium">{p.title}</span>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => { setEditingId(p.id); setForm({ ...p, url: p.url ?? '', imageUrl: p.imageUrl ?? '' }); }} className="rounded border px-2 py-1 text-xs">Edit</button>
                  {confirmDeleteId === p.id ? (
                    <>
                      <button type="button" onClick={() => handleDelete(p.id)} className="rounded bg-red-600 px-2 py-1 text-xs text-white">Confirm</button>
                      <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded border px-2 py-1 text-xs">Cancel</button>
                    </>
                  ) : (
                    <button type="button" onClick={() => setConfirmDeleteId(p.id)} className="rounded border border-red-300 px-2 py-1 text-xs text-red-700">Delete</button>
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
