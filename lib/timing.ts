/** Human-paced bot reply: 2.8–4.2 seconds (Marco asked for 3–4s). */
export function botDelayMs(rand: () => number = Math.random): number {
  return Math.round(2800 + rand() * 1400);
}
/** Opening-drill opponent reply: quicker, but never instant. */
export function drillDelayMs(rand: () => number = Math.random): number {
  return Math.round(800 + rand() * 400);
}
/** Chess.com time control ("600", "180+2"). Daily games ("1/86400") return null. */
export function parseTimeControl(tc: string): { base: number; inc: number } | null {
  const m = /^(\d+)(?:\+(\d+(?:\.\d+)?))?$/.exec(tc);
  return m ? { base: +m[1], inc: +(m[2] ?? 0) } : null;
}
/** Seconds spent on each of one player's moves, from the clock readings. */
export function secondsUsed(clocks: number[], tc: string): number[] {
  const c = parseTimeControl(tc);
  if (!c) return [];
  return clocks.map((left, i) => Math.max(0, (i ? clocks[i - 1] : c.base) - left + c.inc));
}
