/** Shared UI formatting helpers (dumb presentation; no state, no logic). */

/** Minute-of-day → wall-clock HH:MM (24h wrap, so 27:00 reads as 03:00). */
export function formatClock(minuteOfDay: number): string {
  const h = Math.floor(minuteOfDay / 60) % 24;
  const m = minuteOfDay % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Axis-aligned rectangle hit-test in logical space. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function hitRect(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}
