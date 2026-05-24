// Maps friendly time-range labels to millisecond offsets from now.
export const TIME_RANGES = [
  { label: "Last 5 min",   ms: 5   * 60 * 1000 },
  { label: "Last 15 min",  ms: 15  * 60 * 1000 },
  { label: "Last 1 hour",  ms: 60  * 60 * 1000 },
  { label: "Last 6 hours", ms: 6   * 60 * 60 * 1000 },
  { label: "Last 24 hours",ms: 24  * 60 * 60 * 1000 },
  { label: "Last 7 days",  ms: 7   * 24 * 60 * 60 * 1000 },
];

export function startTimeFromRange(rangeMs: number): number {
  return Date.now() - rangeMs;
}

export function formatTimestamp(epochMs: number): string {
  const d = new Date(epochMs);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.` +
    String(d.getMilliseconds()).padStart(3, "0")
  );
}
