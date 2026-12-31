// Spaced repetition on the user's own positions.
import type { ErrorRec, Weakness } from "./diagnosis";

export interface Card { level: number; due: number }
const DAY = 86400_000;
const DAYS = [1, 3, 7, 16];
export const LEARNED = DAYS.length;

export function schedule(card: Card | undefined, right: boolean, now: number): Card {
  if (!right) return { level: 0, due: now + DAY };
  const level = card?.level ?? 0;
  return { level: Math.min(LEARNED, level + 1), due: now + DAYS[Math.min(level, DAYS.length - 1)] * DAY };
}
/** Due repeats first, then new positions, both in order of weakness. */
export function todayCards(errors: ErrorRec[], cards: Record<string, Card>, weak: Weakness[], now: number, max = 8): ErrorRec[] {
  const rank = (e: ErrorRec) => { const i = weak.findIndex((w) => w.kind === e.kind); return i < 0 ? weak.length : i; };
  return errors
    .filter((e) => { const c = cards[e.id]; return !c || (c.level < LEARNED && c.due <= now); })
    .sort((a, b) => Number(!cards[a.id]) - Number(!cards[b.id]) || rank(a) - rank(b))
    .slice(0, max);
}
