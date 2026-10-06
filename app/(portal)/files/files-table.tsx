// app/(portal)/files/files-table.tsx
'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { FileIcon } from '@/components/files/file-icon';
import { VisibilityBadge } from '@/components/files/visibility-badge';
import { FilesEmptyState } from '@/components/files/empty-state';
import type { DocumentListRow } from '@/lib/files/queries';
import { humanFileSize } from '@/lib/files/constants';
import { relativeTime } from '@/lib/dashboard/format';

type Filter = 'all' | 'unviewed' | 'restricted';

export function FilesTable({ documents }: { documents: DocumentListRow[] }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents.filter((d) => {
      if (filter === 'unviewed' && d.viewed) return false;
      if (filter === 'restricted' && d.visibility !== 'restricted') return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) || d.filename.toLowerCase().includes(q)
      );
    });
  }, [documents, query, filter]);

  if (documents.length === 0) return <FilesEmptyState />;

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by title or filename…"
          className="w-full sm:max-w-sm rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
        />
        <div className="flex items-center gap-2">
          <label htmlFor="filter" className="text-xs text-slate-500">
            Filter
          </label>
          <select
            id="filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value as Filter)}
            className="rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
          >
            <option value="all">All</option>
            <option value="unviewed">Unviewed</option>
            <option value="restricted">Restricted</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-md border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500">
          No files match your filters.
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-2.5 text-left font-medium text-slate-500">Name</th>
                <th className="hidden px-4 py-2.5 text-left font-medium text-slate-500 md:table-cell">
                  Uploaded by
                </th>
                <th className="hidden px-4 py-2.5 text-left font-medium text-slate-500 md:table-cell">
                  Date
                </th>
                <th className="hidden px-4 py-2.5 text-left font-medium text-slate-500 lg:table-cell">
                  Size
                </th>
                <th className="px-4 py-2.5 text-left font-medium text-slate-500">Visibility</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((doc) => (
                <tr key={doc.id} className="hover:bg-indigo-50/50 transition-colors group">
                  <td className="px-4 py-3">
                    <Link href={`/files/${doc.id}`} className="flex items-center gap-3 group">
                      <FileIcon mime={doc.mimeType} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-medium text-slate-900 group-hover:text-indigo-700 group-hover:underline">
                            {doc.title}
                          </p>
                          {!doc.viewed && (
                            <span className="shrink-0 rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-medium text-white">
                              New
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-slate-500">{doc.filename}</p>
                      </div>
                    </Link>
                  </td>
                  <td className="hidden px-4 py-3 text-slate-600 md:table-cell">
                    {doc.uploaderName}
                  </td>
                  <td className="hidden px-4 py-3 text-slate-500 md:table-cell">
                    {relativeTime(doc.createdAt)}
                  </td>
                  <td className="hidden px-4 py-3 text-slate-500 lg:table-cell">
                    {humanFileSize(doc.sizeBytes)}
                  </td>
                  <td className="px-4 py-3">
                    <VisibilityBadge visibility={doc.visibility} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}