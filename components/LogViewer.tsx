"use client";

import { useEffect, useRef, useState } from "react";
import { TIME_RANGES, startTimeFromRange, formatTimestamp } from "@/lib/time";

interface LogEvent {
  id: string;
  timestamp: number;
  message: string;
  stream?: string;
  logGroup?: string;
}

interface Props {
  region: string;
  profile: string;
  logGroups: string[];
  stream: string | null;
}

type SortField = "timestamp" | "group";
type SortDir = "asc" | "desc";

const GROUP_COLORS = [
  "text-sky-400", "text-violet-400", "text-emerald-400",
  "text-amber-400", "text-rose-400", "text-cyan-400",
];

function shortLabel(ms: number): string {
  const m = ms / 60_000;
  if (m < 60) return `${m}m`;
  const h = m / 60;
  if (h < 24) return `${h}h`;
  return `${h / 24}d`;
}

function tryParseJson(s: string): object | null {
  const trimmed = s.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return null;
  try { return JSON.parse(trimmed); } catch { return null; }
}

function highlight(text: string, query: string): string {
  if (!query) return escapeHtml(text);
  const escaped = escapeHtml(text);
  const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return escaped.replace(new RegExp(escapedQuery, "gi"), (m) => `<mark>${m}</mark>`);
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function levelColor(message: string): string {
  const m = message.toUpperCase();
  if (m.includes("ERROR") || m.includes("FATAL") || m.includes("CRITICAL")) return "text-red-400";
  if (m.includes("WARN")) return "text-amber-400";
  if (m.includes("DEBUG")) return "text-slate-500";
  return "text-slate-300";
}

function SortChevron({ active, dir }: { active: boolean; dir: SortDir }) {
  return (
    <span className={`ml-1 text-xs ${active ? "text-sky-400" : "text-slate-600"}`}>
      {active ? (dir === "asc" ? "↑" : "↓") : "↕"}
    </span>
  );
}

export default function LogViewer({ region, profile, logGroups, stream }: Props) {
  const [events, setEvents] = useState<LogEvent[]>([]);
  const [filter, setFilter] = useState("");
  const [rangeMs, setRangeMs] = useState(TIME_RANGES[2].ms);
  const [textSearch, setTextSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveTail, setLiveTail] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [sortField, setSortField] = useState<SortField>("timestamp");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const bottomRef = useRef<HTMLDivElement>(null);
  const esRef = useRef<EventSource | null>(null);

  const groupsKey = logGroups.join("\0");
  const groupColorMap = Object.fromEntries(
    logGroups.map((g, i) => [g, GROUP_COLORS[i % GROUP_COLORS.length]])
  );

  const toggleSort = (field: SortField) => {
    if (field === sortField) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  const fetchEvents = () => {
    if (logGroups.length === 0) return;
    setLoading(true);
    setError(null);
    const start = startTimeFromRange(rangeMs);
    const params = new URLSearchParams({ region, profile, filter, start: String(start) });
    for (const lg of logGroups) params.append("logGroup", lg);
    if (stream && logGroups.length === 1) params.set("streams", stream);
    fetch(`/api/log-events?${params}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setEvents(data);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  const startTail = () => {
    if (logGroups.length !== 1) return;
    const params = new URLSearchParams({ region, profile, logGroup: logGroups[0], filter });
    const es = new EventSource(`/api/tail?${params}`);
    esRef.current = es;
    setEvents([]);
    es.onmessage = (e) => {
      const data = JSON.parse(e.data) as LogEvent & { error?: string };
      if (data.error) { setError(data.error); stopTail(); return; }
      setEvents((prev) => [...prev, data]);
    };
    es.onerror = () => { setError("Live tail connection lost"); stopTail(); };
  };

  const stopTail = () => {
    esRef.current?.close();
    esRef.current = null;
    setLiveTail(false);
  };

  useEffect(() => {
    if (liveTail) startTail();
    else { stopTail(); fetchEvents(); }
    return () => esRef.current?.close();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveTail]);

  useEffect(() => {
    if (!liveTail) fetchEvents();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupsKey, stream, region, profile]);

  useEffect(() => {
    if (liveTail) bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [events, liveTail]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const visibleEvents = textSearch
    ? events.filter((e) => e.message.toLowerCase().includes(textSearch.toLowerCase()))
    : events;

  const sortedEvents = [...visibleEvents].sort((a, b) => {
    const cmp =
      sortField === "group"
        ? (a.logGroup ?? "").localeCompare(b.logGroup ?? "")
        : (a.timestamp ?? 0) - (b.timestamp ?? 0);
    return sortDir === "asc" ? cmp : -cmp;
  });

  const copyAll = () => {
    const text = sortedEvents.map((e) => `${formatTimestamp(e.timestamp)}  ${e.message}`).join("\n");
    navigator.clipboard.writeText(text);
  };

  const inputClass =
    "bg-slate-800 border border-slate-700 rounded text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-sky-500/50 focus:border-sky-500 transition-colors";

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="border-b border-slate-700/50 bg-slate-900 flex-shrink-0">

        {/* Row 1 — query controls */}
        <div className="px-3 py-2 flex items-center gap-2 flex-wrap">

          {/* Filter pattern */}
          <div className="relative">
            <svg className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-500 pointer-events-none" viewBox="0 0 16 16" fill="currentColor">
              <path d="M2 2h12l-4.5 6.5V14l-3-1.5V8.5L2 2z"/>
            </svg>
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && fetchEvents()}
              placeholder="Filter pattern..."
              className={`${inputClass} pl-6 pr-6 py-1 w-48 font-mono`}
            />
            {filter && (
              <button
                onClick={() => setFilter("")}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
              >
                <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M1 1l10 10M11 1L1 11"/>
                </svg>
              </button>
            )}
          </div>

          {/* Time range pills */}
          <div className="flex items-center bg-slate-800 border border-slate-700 rounded p-0.5 gap-px">
            {TIME_RANGES.map((r) => (
              <button
                key={r.ms}
                onClick={() => setRangeMs(r.ms)}
                className={`px-2 py-0.5 rounded text-xs transition-colors ${
                  rangeMs === r.ms
                    ? "bg-sky-600 text-white font-medium"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-700"
                }`}
              >
                {shortLabel(r.ms)}
              </button>
            ))}
          </div>

          {/* Run */}
          <button
            onClick={fetchEvents}
            disabled={logGroups.length === 0 || liveTail}
            className="flex items-center gap-1.5 bg-sky-600 hover:bg-sky-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded px-3 py-1 text-xs font-medium transition-colors"
          >
            <svg className="w-2.5 h-2.5" viewBox="0 0 10 10" fill="currentColor">
              <path d="M1.5 1l7 4-7 4V1z"/>
            </svg>
            Run
          </button>

          {/* Right side controls */}
          <div className="ml-auto flex items-center gap-3">
            {/* Live tail */}
            <div className="flex items-center gap-1.5">
              <span className={`text-xs ${logGroups.length !== 1 ? "text-slate-700" : "text-slate-500"}`}>Live</span>
              <button
                onClick={() => setLiveTail((v) => !v)}
                disabled={logGroups.length !== 1}
                className={`relative w-8 h-4 rounded-full transition-colors duration-200 disabled:opacity-30 ${liveTail ? "bg-sky-500" : "bg-slate-700"}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full shadow transition-transform duration-200 ${liveTail ? "translate-x-4" : ""}`} />
              </button>
              {liveTail && <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />}
            </div>

            {/* Copy */}
            <button
              onClick={copyAll}
              className="flex items-center gap-1 text-slate-500 hover:text-slate-300 border border-slate-700 hover:border-slate-600 rounded px-2 py-1 text-xs transition-colors"
            >
              <svg className="w-3 h-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="5" y="5" width="8" height="9" rx="1"/>
                <path d="M11 5V4a1 1 0 00-1-1H4a1 1 0 00-1 1v8a1 1 0 001 1h1" strokeLinecap="round"/>
              </svg>
              Copy
            </button>
          </div>
        </div>

        {/* Row 2 — text search */}
        <div className="px-3 py-1.5 border-t border-slate-800 bg-slate-950/40 flex items-center gap-2">
          <svg className="w-3 h-3 text-slate-600 flex-shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
            <circle cx="6.5" cy="6.5" r="4.5"/>
            <path d="M11 11l3.5 3.5" strokeLinecap="round"/>
          </svg>
          <input
            type="text"
            value={textSearch}
            onChange={(e) => setTextSearch(e.target.value)}
            placeholder="Search in loaded results..."
            className="flex-1 bg-transparent text-xs font-mono text-slate-300 placeholder-slate-600 focus:outline-none"
          />
          {textSearch && (
            <>
              <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${
                visibleEvents.length === 0
                  ? "bg-red-900/40 text-red-400"
                  : "bg-amber-900/30 text-amber-400"
              }`}>
                {visibleEvents.length} / {events.length}
              </span>
              <button onClick={() => setTextSearch("")} className="text-slate-600 hover:text-slate-400">
                <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M1 1l10 10M11 1L1 11"/>
                </svg>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Log table */}
      <div className="flex-1 overflow-y-auto font-mono text-xs">
        {logGroups.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-700">
            <svg className="w-12 h-12 opacity-40" viewBox="0 0 48 32" fill="currentColor">
              <path d="M40 13A9 9 0 0028 5a9 9 0 00-17 2A7.5 7.5 0 008 20.5 7.5 7.5 0 0015.5 28h23A7.5 7.5 0 0040 13z"/>
            </svg>
            <p className="text-sm">Select a log group to view logs</p>
          </div>
        )}
        {loading && (
          <p className="text-center text-slate-500 py-16">Loading events...</p>
        )}
        {error && (
          <div className="mx-4 mt-4 px-4 py-3 bg-red-900/20 border border-red-800/50 rounded text-red-400 text-xs">
            {error}
          </div>
        )}

        {!loading && !error && sortedEvents.length > 0 && (
          <table className="w-full border-collapse">
            <thead className="sticky top-0 bg-slate-900/95 backdrop-blur-sm z-10">
              <tr className="border-b border-slate-700/60">
                <th
                  onClick={() => toggleSort("timestamp")}
                  className="text-left px-4 py-2 text-slate-400 font-medium whitespace-nowrap w-52 cursor-pointer hover:text-slate-200 select-none transition-colors"
                >
                  Timestamp
                  <SortChevron active={sortField === "timestamp"} dir={sortDir} />
                </th>
                {logGroups.length > 1 && (
                  <th
                    onClick={() => toggleSort("group")}
                    className="text-left px-4 py-2 text-slate-400 font-medium whitespace-nowrap w-44 cursor-pointer hover:text-slate-200 select-none transition-colors"
                  >
                    Group
                    <SortChevron active={sortField === "group"} dir={sortDir} />
                  </th>
                )}
                <th className="text-left px-4 py-2 text-slate-400 font-medium">Message</th>
              </tr>
            </thead>
            <tbody>
              {sortedEvents.map((event) => {
                const json = tryParseJson(event.message);
                const isExpanded = expandedIds.has(event.id);
                return (
                  <tr
                    key={event.id}
                    onClick={() => json && toggleExpand(event.id)}
                    className={`border-b border-slate-800/50 transition-colors ${
                      json ? "cursor-pointer hover:bg-slate-800/40" : "hover:bg-slate-900/60"
                    }`}
                  >
                    <td className="px-4 py-1.5 text-slate-600 whitespace-nowrap align-top">
                      {formatTimestamp(event.timestamp)}
                    </td>
                    {logGroups.length > 1 && (
                      <td className="px-4 py-1.5 align-top" title={event.logGroup}>
                        <span className={`${groupColorMap[event.logGroup ?? ""] ?? "text-slate-500"} truncate block max-w-[176px]`}>
                          {event.logGroup?.split("/").pop() ?? ""}
                        </span>
                      </td>
                    )}
                    <td className={`px-4 py-1.5 align-top ${levelColor(event.message)}`}>
                      {json ? (
                        <>
                          <div className="flex items-start gap-1.5">
                            <span className="text-slate-600 mt-px text-xs">{isExpanded ? "▼" : "▶"}</span>
                            <span dangerouslySetInnerHTML={{ __html: highlight(event.message, textSearch) }} />
                          </div>
                          {isExpanded && (
                            <pre className="mt-2 ml-5 p-3 bg-slate-950 rounded border border-slate-700/50 text-emerald-300 text-xs leading-relaxed overflow-x-auto">
                              {JSON.stringify(json, null, 2)}
                            </pre>
                          )}
                        </>
                      ) : (
                        <span dangerouslySetInnerHTML={{ __html: highlight(event.message, textSearch) }} />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {!loading && !error && logGroups.length > 0 && events.length === 0 && !liveTail && (
          <p className="text-center text-slate-600 py-16">No events found for this time range and filter</p>
        )}

        {liveTail && events.length === 0 && (
          <p className="text-center text-slate-500 py-16 animate-pulse">Waiting for new events...</p>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}
