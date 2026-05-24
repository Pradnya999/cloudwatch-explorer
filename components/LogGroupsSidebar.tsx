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
  selected: string | null;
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

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch(`/api/log-groups?region=${region}&profile=${profile}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setGroups(data);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [region, profile]);

  const visible = filter
    ? groups.filter((g) => g.name.toLowerCase().includes(filter.toLowerCase()))
    : groups;

  return (
    <div className="flex flex-col h-full">
      <div className="px-3 py-2 border-b border-gray-800 bg-gray-900 flex-shrink-0">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
          Log Groups {groups.length > 0 && <span className="text-gray-600 font-normal">({groups.length})</span>}
        </p>
        <input
          type="text"
          placeholder="Filter groups..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-gray-200 placeholder-gray-600 focus:outline-none focus:border-blue-500"
        />
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading && (
          <p className="px-3 py-4 text-xs text-gray-500 text-center">Loading...</p>
        )}
        {error && (
          <p className="px-3 py-4 text-xs text-red-400 text-center">{error}</p>
        )}
        {!loading && !error && visible.length === 0 && (
          <p className="px-3 py-4 text-xs text-gray-600 text-center">No groups found</p>
        )}
        {visible.map((g) => (
          <button
            key={g.name}
            onClick={() => onSelect(g.name)}
            className={`w-full text-left px-3 py-2 border-l-2 hover:bg-gray-800/50 transition-colors ${
              selected === g.name
                ? "border-blue-500 bg-blue-900/30"
                : "border-transparent"
            }`}
          >
            <p className={`text-xs font-mono truncate ${selected === g.name ? "text-blue-300" : "text-gray-300"}`}>
              {g.name}
            </p>
            <p className="text-xs text-gray-600 mt-0.5">
              {formatBytes(g.storedBytes)}
              {g.retentionDays ? ` · ${g.retentionDays}d retention` : " · no expiry"}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
