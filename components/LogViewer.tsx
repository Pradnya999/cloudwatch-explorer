"use client";

import { useEffect, useRef, useState } from "react";
import { TIME_RANGES, startTimeFromRange, formatTimestamp } from "@/lib/time";

interface LogEvent {
  id: string;
  timestamp: number;
  message: string;
  stream?: string;
}

interface Props {
  region: string;
  profile: string;
  logGroup: string | null;
  stream: string | null;
}

// Try to parse a string as JSON. Returns the object or null.
function tryParseJson(s: string): object | null {
  const trimmed = s.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return null;
  try { return JSON.parse(trimmed); } catch { return null; }
}

// Highlight all occurrences of `query` in `text` with <mark> tags.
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
  if (m.includes("WARN")) return "text-yellow-400";
  if (m.includes("DEBUG")) return "text-gray-500";
  return "text-gray-300";
}

export default function LogViewer({ region, profile, logGroup, stream }: Props) {
  const [events, setEvents] = useState<LogEvent[]>([]);
  const [filter, setFilter] = useState("");
  const [rangeMs, setRangeMs] = useState(TIME_RANGES[2].ms); // default: last 1 hour
  const [textSearch, setTextSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveTail, setLiveTail] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const bottomRef = useRef<HTMLDivElement>(null);
  const esRef = useRef<EventSource | null>(null);

  // Fetch log events (non-live mode)
  const fetchEvents = () => {
    if (!logGroup) return;
    setLoading(true);
    setError(null);
    const start = startTimeFromRange(rangeMs);
    const params = new URLSearchParams({
      region, profile,
      logGroup,
      filter,
      start: String(start),
      ...(stream ? { streams: stream } : {}),
    });
    fetch(`/api/log-events?${params}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setEvents(data);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  // Start / stop live tail SSE connection
  const startTail = () => {
    if (!logGroup) return;
    const params = new URLSearchParams({ region, profile, logGroup, filter });
    const es = new EventSource(`/api/tail?${params}`);
    esRef.current = es;
    setEvents([]);

    es.onmessage = (e) => {
      const data = JSON.parse(e.data) as LogEvent & { error?: string };
      if (data.error) {
        setError(data.error);
        stopTail();
        return;
      }
      setEvents((prev) => [...prev, data]);
    };

    es.onerror = () => {
      setError("Live tail connection lost");
      stopTail();
    };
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

  // Re-fetch when group or stream changes
  useEffect(() => {
    if (!liveTail) fetchEvents();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logGroup, stream, region, profile]);

  // Auto-scroll to bottom during live tail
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

  const copyAll = () => {
    const text = visibleEvents
      .map((e) => `${formatTimestamp(e.timestamp)}  ${e.message}`)
      .join("\n");
    navigator.clipboard.writeText(text);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Controls */}
      <div className="px-4 py-2 border-b border-gray-800 bg-gray-900 flex flex-wrap items-center gap-3 flex-shrink-0">
        <div className="flex items-center gap-2">
          <label className="text-xs text-gray-400">Filter</label>
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && fetchEvents()}
            placeholder="CloudWatch filter pattern..."
            className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs font-mono text-gray-200 w-52 placeholder-gray-600 focus:outline-none focus:border-blue-500"
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs text-gray-400">Time</label>
          <select
            value={rangeMs}
            onChange={(e) => setRangeMs(Number(e.target.value))}
            className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-gray-200 focus:outline-none focus:border-blue-500"
          >
            {TIME_RANGES.map((r) => (
              <option key={r.ms} value={r.ms}>{r.label}</option>
            ))}
          </select>
        </div>
        <button
          onClick={fetchEvents}
          disabled={!logGroup || liveTail}
          className="bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded px-3 py-1 text-xs font-medium"
        >
          Search
        </button>

        {/* Live Tail toggle */}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-gray-400">Live Tail</span>
          <button
            onClick={() => setLiveTail((v) => !v)}
            disabled={!logGroup}
            className={`relative w-8 h-4 rounded-full transition-colors duration-200 disabled:opacity-40 ${liveTail ? "bg-blue-600" : "bg-gray-700"}`}
          >
            <span className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full shadow transition-transform duration-200 ${liveTail ? "translate-x-4" : ""}`} />
          </button>
          <span className={`text-xs w-5 ${liveTail ? "text-blue-400" : "text-gray-500"}`}>
            {liveTail ? "On" : "Off"}
          </span>
          {liveTail && <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />}
        </div>

        <button onClick={copyAll} className="border border-gray-700 hover:border-gray-500 text-gray-400 hover:text-gray-200 rounded px-2 py-1 text-xs">
          Copy all
        </button>
      </div>

      {/* Text search bar */}
      <div className="px-4 py-1.5 border-b border-gray-800 bg-gray-950 flex items-center gap-2 flex-shrink-0">
        <span className="text-gray-600 text-xs">🔍</span>
        <input
          type="text"
          value={textSearch}
          onChange={(e) => setTextSearch(e.target.value)}
          placeholder="Search in loaded logs... (instant)"
          className="flex-1 bg-transparent text-xs font-mono text-gray-200 placeholder-gray-700 focus:outline-none"
        />
        {textSearch && (
          <>
            <span className={`text-xs ${visibleEvents.length === 0 ? "text-red-400" : "text-yellow-400"}`}>
              {visibleEvents.length} of {events.length} lines
            </span>
            <button onClick={() => setTextSearch("")} className="text-gray-600 hover:text-gray-400 text-xs">✕</button>
          </>
        )}
      </div>

      {/* Log table */}
      <div className="flex-1 overflow-y-auto font-mono text-xs">
        {!logGroup && (
          <p className="text-center text-gray-600 py-16">Select a log group and stream to view logs</p>
        )}
        {loading && (
          <p className="text-center text-gray-500 py-16">Loading events...</p>
        )}
        {error && (
          <p className="text-center text-red-400 py-8">{error}</p>
        )}

        {!loading && !error && visibleEvents.length > 0 && (
          <table className="w-full border-collapse">
            <thead className="sticky top-0 bg-gray-900/95 backdrop-blur-sm">
              <tr className="border-b border-gray-800">
                <th className="text-left px-4 py-2 text-gray-500 font-normal whitespace-nowrap w-52">Timestamp</th>
                <th className="text-left px-4 py-2 text-gray-500 font-normal">Message</th>
              </tr>
            </thead>
            <tbody>
              {visibleEvents.map((event) => {
                const json = tryParseJson(event.message);
                const isExpanded = expandedIds.has(event.id);
                return (
                  <tr
                    key={event.id}
                    onClick={() => json && toggleExpand(event.id)}
                    className={`border-b border-gray-800/40 ${json ? "cursor-pointer hover:bg-gray-800/30" : "hover:bg-gray-900/50"}`}
                  >
                    <td className="px-4 py-1.5 text-gray-600 whitespace-nowrap align-top">
                      {formatTimestamp(event.timestamp)}
                    </td>
                    <td className={`px-4 py-1.5 align-top ${levelColor(event.message)}`}>
                      {json ? (
                        <>
                          <div className="flex items-start gap-1.5">
                            <span className="text-gray-600 mt-px">{isExpanded ? "▼" : "▶"}</span>
                            <span
                              dangerouslySetInnerHTML={{
                                __html: highlight(event.message, textSearch),
                              }}
                            />
                          </div>
                          {isExpanded && (
                            <pre className="mt-2 ml-5 p-3 bg-gray-900 rounded border border-gray-800 text-green-300 text-xs leading-relaxed overflow-x-auto">
                              {JSON.stringify(json, null, 2)}
                            </pre>
                          )}
                        </>
                      ) : (
                        <span
                          dangerouslySetInnerHTML={{
                            __html: highlight(event.message, textSearch),
                          }}
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {!loading && !error && logGroup && events.length === 0 && !liveTail && (
          <p className="text-center text-gray-600 py-16">No events found for this time range and filter</p>
        )}

        {liveTail && events.length === 0 && (
          <p className="text-center text-gray-500 py-16 animate-pulse">Waiting for new events...</p>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}
