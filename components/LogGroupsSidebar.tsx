"use client";

import { useEffect, useState } from "react";

interface LogGroup {
  name: string;
  retentionDays: number | null;
  storedBytes: number;
}

interface Props {
  region: string;
  profile: string;
  selected: string[];
  onSelect: (name: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

export default function LogGroupsSidebar({ region, profile, selected, onSelect }: Props) {
  const [groups, setGroups] = useState<LogGroup[]>([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accessDenied, setAccessDenied] = useState(false);
  const [manualInput, setManualInput] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setAccessDenied(false);
    fetch(`/api/log-groups?region=${region}&profile=${profile}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        if (data.accessDenied) {
          setAccessDenied(true);
          setGroups([]);
        } else {
          setGroups(data.groups ?? []);
        }
      })
      .catch((e) => { if (e.name !== "AbortError") setError(e.message); })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [region, profile]);

  const addManual = () => {
    const name = manualInput.trim();
    if (name) { onSelect(name); setManualInput(""); }
  };

  const visible = filter
    ? groups.filter((g) => g.name.toLowerCase().includes(filter.toLowerCase()))
    : groups;

  const manualEntries = selected.filter((s) => !groups.some((g) => g.name === s));

  return (
    <div className="flex flex-col h-full bg-slate-950">
      {/* Header */}
      <div className="px-3 py-2.5 border-b border-slate-700/50 bg-slate-900 flex-shrink-0">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Log Groups</span>
          <div className="flex items-center gap-1.5">
            {groups.length > 0 && (
              <span className="text-xs text-slate-600">{groups.length}</span>
            )}
            {selected.length > 0 && (
              <span className="px-1.5 py-0.5 bg-sky-900/50 border border-sky-700/50 rounded text-xs text-sky-400 font-medium">
                {selected.length} selected
              </span>
            )}
          </div>
        </div>
        {/* Filter input */}
        <div className="relative">
          <svg className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-600 pointer-events-none" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
            <circle cx="6.5" cy="6.5" r="4.5"/>
            <path d="M11 11l3.5 3.5" strokeLinecap="round"/>
          </svg>
          <input
            type="text"
            placeholder="Filter groups..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="w-full pl-6 pr-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-sky-500/50 focus:border-sky-500 transition-colors"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading && (
          <p className="px-3 py-4 text-xs text-slate-500 text-center">Loading...</p>
        )}
        {error && (
          <p className="px-3 py-4 text-xs text-red-400 text-center">{error}</p>
        )}

        {accessDenied && (
          <div className="px-3 py-3 border-b border-slate-800">
            <p className="text-xs text-slate-500 mb-2">
              No permission to list groups — enter name manually:
            </p>
            <div className="flex gap-1">
              <input
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addManual()}
                placeholder="/aws/lambda/my-fn"
                className="flex-1 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-200 placeholder-slate-600 focus:outline-none focus:border-sky-500"
              />
              <button
                onClick={addManual}
                className="bg-sky-600 hover:bg-sky-500 text-white rounded px-2 py-1 text-xs transition-colors"
              >
                Add
              </button>
            </div>
          </div>
        )}

        {manualEntries.map((name) => (
          <button
            key={name}
            onClick={() => onSelect(name)}
            className="w-full text-left px-3 py-2 border-l-2 border-sky-500 bg-sky-900/20 hover:bg-slate-800/50 transition-colors flex items-start gap-2"
          >
            <Checkbox checked />
            <span className="flex-1 min-w-0">
              <p className="text-xs font-mono truncate text-sky-300">{name}</p>
              <p className="text-xs text-slate-600 mt-0.5">manual entry</p>
            </span>
          </button>
        ))}

        {!loading && !error && !accessDenied && visible.length === 0 && (
          <p className="px-3 py-4 text-xs text-slate-600 text-center">No groups found</p>
        )}

        {visible.map((g) => {
          const isSelected = selected.includes(g.name);
          return (
            <button
              key={g.name}
              onClick={() => onSelect(g.name)}
              className={`w-full text-left px-3 py-2 border-l-2 hover:bg-slate-800/50 transition-colors flex items-start gap-2 ${
                isSelected ? "border-sky-500 bg-sky-900/20" : "border-transparent"
              }`}
            >
              <Checkbox checked={isSelected} />
              <span className="flex-1 min-w-0">
                <p className={`text-xs font-mono truncate ${isSelected ? "text-sky-300" : "text-slate-300"}`}>
                  {g.name}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {formatBytes(g.storedBytes)}
                  {g.retentionDays ? ` · ${g.retentionDays}d retention` : " · no expiry"}
                </p>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Checkbox({ checked }: { checked: boolean }) {
  return (
    <span
      className={`flex-shrink-0 mt-0.5 w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors ${
        checked ? "bg-sky-500 border-sky-500" : "border-slate-600"
      }`}
    >
      {checked && (
        <svg className="w-2.5 h-2.5 text-white" viewBox="0 0 10 8" fill="none">
          <path d="M1 4l3 3 5-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      )}
    </span>
  );
}
