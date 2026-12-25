import React from 'react';
import Link from 'next/link';
import type { CvItem, LinkItem, Profile, Project } from '@/lib/api/types';
import type { WebApiClient } from '@/lib/api/client';
import { ContactForm } from './ContactForm';

interface PublicPageViewProps {
  profile: Profile | null;
  cvItems: CvItem[];
  projects: Project[];
  links: LinkItem[];
  api?: Pick<WebApiClient, 'submitContact'>;
}

const CV_SECTIONS: Array<{ type: CvItem['type']; heading: string }> = [
  { type: 'education', heading: 'Education' },
  { type: 'experience', heading: 'Experience' },
  { type: 'skill', heading: 'Skills' },
];

export function PublicPageView({
  profile,
  cvItems,
  projects,
  links,
  api,
}: PublicPageViewProps) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <header className="mb-8 flex flex-col gap-4 rounded-xl bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          {profile?.photoUrl && (
            <img
              src={profile.photoUrl}
              alt={profile.name}
              className="h-16 w-16 rounded-full object-cover"
            />
          )}
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {profile?.name || 'Personal Link Hub'}
            </h1>
            <p className="text-sm font-medium text-blue-600">
              {profile?.title || 'Welcome'}
            </p>
          </div>
        </div>
        <Link
          href="/login"
          className="self-start rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 sm:self-center"
        >
          Admin Login
        </Link>
      </header>

      {profile?.bio && (
        <section className="mb-8 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-2 text-lg font-semibold">About</h2>
          <p className="text-sm leading-relaxed text-slate-700">{profile.bio}</p>
        </section>
      )}

      <section className="mb-8 rounded-xl bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold">Links</h2>
        {links.length === 0 ? (
          <p className="text-sm text-slate-500">No links published yet.</p>
        ) : (
          <ul className="space-y-3">
            {links.map((item) => (
              <li key={item.id}>
                <a
                  href={`/go/${item.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium text-slate-800 transition hover:border-blue-500 hover:bg-blue-50"
                >
                  <span>{item.label}</span>
                  <span className="text-xs text-slate-400">Open -&gt;</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mb-8 rounded-xl bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold">CV</h2>
        {cvItems.length === 0 ? (
          <p className="text-sm text-slate-500">No CV items added yet.</p>
        ) : (
          <div className="space-y-6">
            {CV_SECTIONS.map(({ type, heading }) => {
              const items = cvItems.filter((c) => c.type === type);
              if (items.length === 0) return null;
              return (
                <div key={type}>
                  <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
                    {heading}
                  </h3>
                  <ul className="space-y-3">
                    {items.map((item) => (
                      <li key={item.id} className="rounded-lg border border-slate-100 p-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="font-medium text-slate-900">{item.title}</span>
                          <span className="text-xs text-slate-500">
                            {item.startDate} — {item.endDate || 'Present'}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-slate-600">{item.place}</p>
                        <p className="mt-1 text-sm text-slate-700">{item.description}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="mb-8 rounded-xl bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold">Projects</h2>
        {projects.length === 0 ? (
          <p className="text-sm text-slate-500">No projects added yet.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {projects.map((proj) => (
              <article key={proj.id} className="rounded-lg border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-900">{proj.title}</h3>
                <p className="mt-1 text-sm text-slate-600">{proj.description}</p>
                {proj.url && (
                  <a
                    href={proj.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block text-xs font-medium text-blue-600 hover:underline"
                  >
                    View Project
                  </a>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold">Contact</h2>
        <ContactForm api={api} />
      </section>
    </div>
  );
}
