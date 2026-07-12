export const itemUrl = (id: string) => `https://news.ycombinator.com/item?id=${id}`;

export function relTime(epochSeconds: number): string {
  if (!epochSeconds) return "";
  const secs = Math.max(0, Math.floor(Date.now() / 1000 - epochSeconds));
  const units: [number, string][] = [
    [60, "second"],
    [60, "minute"],
    [24, "hour"],
    [30, "day"],
    [12, "month"],
    [Number.POSITIVE_INFINITY, "year"],
  ];
  let value = secs;
  for (const [size, label] of units) {
    if (value < size) {
      const v = Math.floor(value);
      return `${v} ${label}${v === 1 ? "" : "s"} ago`;
    }
    value = value / size;
  }
  return "";
}
