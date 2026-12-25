'use client';

import React, { useEffect, useState } from 'react';
import { ApiError, apiClient, type WebApiClient } from '@/lib/api/client';
import type { MessageRecord } from '@/lib/api/types';

export function MessagesViewer({
  api = apiClient,
}: {
  api?: Pick<WebApiClient, 'listMessages'>;
}) {
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listMessages()
      .then((rows) => {
        setMessages(rows);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Failed to load messages.');
        setLoading(false);
      });
  }, [api]);

  if (loading) return <p className="text-sm text-slate-500">Loading messages...</p>;
  if (error) return <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>;

  return (
    <section className="rounded-xl bg-white p-6 shadow-sm">
      <h1 className="mb-4 text-lg font-bold">Messages</h1>
      {messages.length === 0 ? (
        <p className="text-sm text-slate-500">No messages received yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Message</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Date</th>
              </tr>
            </thead>
            <tbody>
              {messages.map((m) => (
                <tr key={m.id} className="border-b border-slate-100">
                  <td className="py-2 pr-4 font-medium">{m.name}</td>
                  <td className="py-2 pr-4 text-slate-600">{m.email}</td>
                  <td className="py-2 pr-4 text-slate-700">{m.message}</td>
                  <td className="py-2 pr-4">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs">{m.status}</span>
                  </td>
                  <td className="py-2 text-xs text-slate-500">{m.createdAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
