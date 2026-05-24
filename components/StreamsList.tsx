"use client";

import { useEffect, useState } from "react";

interface LogStream {
  name: string;
  lastEventTime: number | null;
}

interface Props {
  region: string;
  profile: string;
  logGroups: string[];
  selected: string | null;
  onSelect: (name: string) => void;
}

function timeAgo(epochMs: number): string {
  const diff = Date.now() - epochMs;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function StreamsList({ region, profile, logGroups, selected, onSelect }: Props) {
  const [streams, setStreams] = useState<LogStream[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const logGroup = logGroups.length === 1 ? logGroups[0] : null;

  useEffect(() => {
    if (!logGroup) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setStreams([]);
    fetch(`/api/log-streams?region=${region}&profile=${profile}&logGroup=${encodeURIComponent(logGroup)}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setStreams(data);
      })
      .catch((e) => { if (e.name !== "AbortError") setError(e.message); })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [region, profile, logGroup]);

  return (
    <div className="flex flex-col h-full bg-slate-950">
      {/* Header */}
      <div className="px-3 py-2.5 border-b border-slate-700/50 bg-slate-900 flex-shrink-0">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Streams</p>
        <p className="text-xs text-slate-600 font-mono truncate">
          {logGroups.length === 0 ? "—" : logGroups.length === 1 ? logGroups[0] : `${logGroups.length} groups`}
        </p>
      </div>

      <div className="flex-1 overflow-y-auto">
        {logGroups.length === 0 && (
          <p className="px-3 py-4 text-xs text-slate-600 text-center">Select a log group</p>
        )}
        {logGroups.length > 1 && (
          <div className="px-3 py-4 text-center">
            <p className="text-xs text-slate-500">
              {logGroups.length} groups selected
            </p>
            <p className="text-xs text-slate-600 mt-1">Stream filter unavailable</p>
          </div>
        )}
        {loading && (
          <p className="px-3 py-4 text-xs text-slate-500 text-center">Loading...</p>
        )}
        {error && (
          <p className="px-3 py-4 text-xs text-red-400 text-center">{error}</p>
        )}
        {!loading && !error && logGroup && streams.length === 0 && (
          <p className="px-3 py-4 text-xs text-slate-600 text-center">No streams found</p>
        )}
        {streams.map((s) => (
          <button
            key={s.name}
            onClick={() => onSelect(s.name)}
            className={`w-full text-left px-3 py-2 border-l-2 hover:bg-slate-800/50 transition-colors ${
              selected === s.name ? "border-sky-500 bg-sky-900/20" : "border-transparent"
            }`}
          >
            <p className={`text-xs font-mono truncate ${selected === s.name ? "text-sky-300" : "text-slate-300"}`}>
              {s.name}
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              {s.lastEventTime ? timeAgo(s.lastEventTime) : "no events"}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
