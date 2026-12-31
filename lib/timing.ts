/** Human-paced bot reply: 2.8–4.2 seconds (Marco asked for 3–4s). */
export function botDelayMs(rand: () => number = Math.random): number {
  return Math.round(2800 + rand() * 1400);
}
/** Opening-drill opponent reply: quicker, but never instant. */
export function drillDelayMs(rand: () => number = Math.random): number {
  return Math.round(800 + rand() * 400);
}
