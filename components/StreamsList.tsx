"use client";

import { useEffect, useState } from "react";

interface LogStream {
  name: string;
  lastEventTime: number | null;
}

interface Props {
  region: string;
  profile: string;
  logGroup: string | null;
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

export default function StreamsList({ region, profile, logGroup, selected, onSelect }: Props) {
  const [streams, setStreams] = useState<LogStream[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!logGroup) return;
    setLoading(true);
    setError(null);
    setStreams([]);
    fetch(`/api/log-streams?region=${region}&profile=${profile}&logGroup=${encodeURIComponent(logGroup)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setStreams(data);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [region, profile, logGroup]);

  return (
    <div className="flex flex-col h-full">
      <div className="px-3 py-2 border-b border-gray-800 bg-gray-900 flex-shrink-0">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Streams</p>
        <p className="text-xs text-gray-600 font-mono truncate">{logGroup ?? "—"}</p>
      </div>

      <div className="flex-1 overflow-y-auto">
        {!logGroup && (
          <p className="px-3 py-4 text-xs text-gray-600 text-center">Select a log group</p>
        )}
        {loading && (
          <p className="px-3 py-4 text-xs text-gray-500 text-center">Loading...</p>
        )}
        {error && (
          <p className="px-3 py-4 text-xs text-red-400 text-center">{error}</p>
        )}
        {!loading && !error && logGroup && streams.length === 0 && (
          <p className="px-3 py-4 text-xs text-gray-600 text-center">No streams found</p>
        )}
        {streams.map((s) => (
          <button
            key={s.name}
            onClick={() => onSelect(s.name)}
            className={`w-full text-left px-3 py-2 border-l-2 hover:bg-gray-800/50 transition-colors ${
              selected === s.name
                ? "border-blue-500 bg-blue-900/30"
                : "border-transparent"
            }`}
          >
            <p className={`text-xs font-mono truncate ${selected === s.name ? "text-blue-300" : "text-gray-300"}`}>
              {s.name}
            </p>
            <p className="text-xs text-gray-600 mt-0.5">
              {s.lastEventTime ? timeAgo(s.lastEventTime) : "no events"}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
