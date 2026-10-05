// components/tasks/assignee-picker.tsx
'use client';

import { useState, useMemo } from 'react';

interface Member {
  id: string;
  name: string;
  email: string;
  roleKey: string;
}

interface Props {
  members: Member[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}

export function AssigneePicker({ members, selectedIds, onChange, disabled }: Props) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q),
    );
  }, [members, query]);

  const selected = new Set(selectedIds);

  function toggle(id: string) {
    if (disabled) return;
    if (selected.has(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  }

  return (
    <div className="space-y-2">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by name or email…"
        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
        disabled={disabled}
      />
      <div className="max-h-56 overflow-auto rounded-md border border-slate-200">
        {filtered.length === 0 ? (
          <p className="p-3 text-xs text-slate-500">No matches.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((m) => {
              const isSelected = selected.has(m.id);
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => toggle(m.id)}
                    disabled={disabled}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm ${
                      isSelected ? 'bg-slate-50' : 'hover:bg-slate-50'
                    } ${disabled ? 'opacity-60' : ''}`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{m.name}</p>
                      <p className="truncate text-xs text-slate-500">
                        {m.email} · <span className="capitalize">{m.roleKey}</span>
                      </p>
                    </div>
                    <span
                      className={`ml-3 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        isSelected
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {isSelected && (
                        <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M2 6l3 3 5-6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <p className="text-xs text-slate-500">
        {selectedIds.length} selected
      </p>
    </div>
  );
}