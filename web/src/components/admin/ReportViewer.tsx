'use client';

import React, { useEffect, useState } from 'react';
import { ApiError, apiClient, type WebApiClient } from '@/lib/api/client';
import type { GroupBy, ReportFilters, ReportResult } from '@/lib/api/types';

export function ReportViewer({
  api = apiClient,
}: {
  api?: Pick<WebApiClient, 'getReport' | 'downloadReport'>;
}) {
  const [groupBy, setGroupBy] = useState<GroupBy>('day');
  const [filters, setFilters] = useState<ReportFilters>({});
  const [report, setReport] = useState<ReportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function runQuery(nextFilters = filters, nextGroupBy = groupBy) {
    setError(null);
    setLoading(true);
    try {
      const data = await api.getReport(nextFilters, nextGroupBy);
      setReport(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load report.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void runQuery({}, 'day');
  }, [api]);

  async function handleExport(format: 'xlsx' | 'pdf') {
    setError(null);
    try {
      const { blob, filename } = await api.downloadReport(filters, groupBy, format);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Export failed.');
    }
  }

  const maxClicks = report?.rows.reduce((max, r) => Math.max(max, r.clicks), 0) || 1;

  return (
    <div className="space-y-6">
      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h1 className="mb-4 text-lg font-bold">Click Report</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runQuery(filters, groupBy);
          }}
          className="grid gap-3 sm:grid-cols-3"
        >
          <div>
            <label htmlFor="rep-from" className="block text-xs font-medium text-slate-600">From</label>
            <input id="rep-from" type="date" value={filters.from ?? ''} onChange={(e) => setFilters({ ...filters, from: e.target.value || undefined })} className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm" />
          </div>
          <div>
            <label htmlFor="rep-to" className="block text-xs font-medium text-slate-600">To</label>
            <input id="rep-to" type="date" value={filters.to ?? ''} onChange={(e) => setFilters({ ...filters, to: e.target.value || undefined })} className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm" />
          </div>
          <div>
            <label htmlFor="rep-group" className="block text-xs font-medium text-slate-600">Group By</label>
            <select id="rep-group" value={groupBy} onChange={(e) => setGroupBy(e.target.value as GroupBy)} className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm">
              <option value="day">day</option>
              <option value="link">link</option>
              <option value="country">country</option>
              <option value="device">device</option>
            </select>
          </div>
          <div>
            <label htmlFor="rep-link" className="block text-xs font-medium text-slate-600">Link ID</label>
            <input id="rep-link" value={filters.linkId ?? ''} onChange={(e) => setFilters({ ...filters, linkId: e.target.value || undefined })} placeholder="UUID" className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm" />
          </div>
          <div>
            <label htmlFor="rep-country" className="block text-xs font-medium text-slate-600">Country</label>
            <input id="rep-country" value={filters.country ?? ''} onChange={(e) => setFilters({ ...filters, country: e.target.value || undefined })} placeholder="ET, US..." className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm" />
          </div>
          <div>
            <label htmlFor="rep-device" className="block text-xs font-medium text-slate-600">Device</label>
            <input id="rep-device" value={filters.device ?? ''} onChange={(e) => setFilters({ ...filters, device: e.target.value || undefined })} placeholder="desktop, mobile..." className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm" />
          </div>
          <div className="flex flex-wrap gap-2 sm:col-span-3">
            <button type="submit" className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
              Apply Filters
            </button>
            <button type="button" onClick={() => handleExport('xlsx')} className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-100">
              Download Excel
            </button>
            <button type="button" onClick={() => handleExport('pdf')} className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-100">
              Download PDF
            </button>
          </div>
        </form>
        {error && <p role="alert" className="mt-3 rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      </section>

      <section className="rounded-xl bg-white p-6 shadow-sm">
        {loading ? (
          <p className="text-sm text-slate-500">Loading report...</p>
        ) : !report || report.rows.length === 0 ? (
          <p className="text-sm text-slate-500">No clicks match the selected filters. Total: 0</p>
        ) : (
          <div className="space-y-6">
            <div className="space-y-2">
              {report.rows.map((row) => (
                <div key={row.key} className="space-y-1">
                  <div className="flex justify-between text-xs text-slate-700">
                    <span>{row.label}</span>
                    <span className="font-semibold">{row.clicks}</span>
                  </div>
                  <div className="h-2.5 w-full rounded bg-slate-100">
                    <div
                      className="h-2.5 rounded bg-blue-600"
                      style={{ width: `${Math.round((row.clicks / maxClicks) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Key</th>
                  <th className="py-2 pr-4">Label</th>
                  <th className="py-2">Clicks</th>
                </tr>
              </thead>
              <tbody>
                {report.rows.map((row) => (
                  <tr key={row.key} className="border-b border-slate-100">
                    <td className="py-2 pr-4 font-mono text-xs">{row.key}</td>
                    <td className="py-2 pr-4">{row.label}</td>
                    <td className="py-2 font-medium">{row.clicks}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-bold">
                  <td className="pt-3 pr-4" colSpan={2}>Total</td>
                  <td className="pt-3">{report.total}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
