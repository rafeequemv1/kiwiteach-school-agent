/** "11 Dec, 10:30 am" in Indian English, from Unix seconds. */
export function when(seconds: number): string {
  return new Date(seconds * 1000).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** "2 h 5 min", "3 min" or "45 s" until a moment. */
export function untilText(seconds: number): string {
  if (seconds < 60) return `${Math.max(seconds, 0)} s`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}
