'use client';

import React, { useEffect, useState } from 'react';
import { ApiError, apiClient, type WebApiClient } from '@/lib/api/client';
import type { Profile } from '@/lib/api/types';

function isValidHttpUrl(value: string): boolean {
  return value.startsWith('http://') || value.startsWith('https://');
}

export function ProfileEditor({ api = apiClient }: { api?: Pick<WebApiClient, 'getProfile' | 'updateProfile'> }) {
  const [form, setForm] = useState<Profile>({
    name: '',
    title: '',
    bio: '',
    photoUrl: '',
    contactEmail: '',
  });
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    api
      .getProfile()
      .then((p) => {
        setForm({ ...p, photoUrl: p.photoUrl ?? '' });
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [api]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!form.name.trim() || !form.title.trim() || !form.bio.trim() || !form.contactEmail.trim()) {
      setFeedback({ ok: false, text: 'Name, title, bio, and contact email are required.' });
      return;
    }
    const photo = (form.photoUrl ?? '').trim();
    if (photo && !isValidHttpUrl(photo)) {
      setFeedback({ ok: false, text: 'Photo URL must start with http:// or https://.' });
      return;
    }

    try {
      const updated = await api.updateProfile({
        name: form.name.trim(),
        title: form.title.trim(),
        bio: form.bio.trim(),
        photoUrl: photo || null,
        contactEmail: form.contactEmail.trim(),
      });
      setForm({ ...updated, photoUrl: updated.photoUrl ?? '' });
      setFeedback({ ok: true, text: 'Profile saved.' });
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof ApiError ? err.message : 'Failed to save profile.' });
    }
  }

  if (loading) return <p className="text-sm text-slate-500">Loading profile...</p>;

  return (
    <section className="rounded-xl bg-white p-6 shadow-sm">
      <h1 className="mb-4 text-lg font-bold">Profile</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="prof-name" className="block text-sm font-medium text-slate-700">Name</label>
          <input id="prof-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="prof-title" className="block text-sm font-medium text-slate-700">Title</label>
          <input id="prof-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="prof-bio" className="block text-sm font-medium text-slate-700">Bio</label>
          <textarea id="prof-bio" rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="prof-photo" className="block text-sm font-medium text-slate-700">Photo URL (optional)</label>
          <input id="prof-photo" value={form.photoUrl ?? ''} onChange={(e) => setForm({ ...form, photoUrl: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="prof-email" className="block text-sm font-medium text-slate-700">Contact Email</label>
          <input id="prof-email" type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
        {feedback && (
          <p role="alert" className={feedback.ok ? 'rounded bg-green-50 p-2 text-sm text-green-800' : 'rounded bg-red-50 p-2 text-sm text-red-700'}>
            {feedback.text}
          </p>
        )}
        <button type="submit" className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
          Save Profile
        </button>
      </form>
    </section>
  );
}
