/** Missing or malformed counters never become invented activity. */
export function engagementCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(Math.floor(Math.max(0, value)), 1_000_000_000)
    : 0;
}

/** One opened item per persona and browser tab session. No network analytics. */
export function recordDemoView(kind: 'post' | 'event', viewerId: string, id: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const key = `organice-view:${kind}:${viewerId}:${id}`;
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, '1');
    return true;
  } catch {
    // Storage is optional; do not manufacture a counter when recording is unavailable.
    return false;
  }
}
