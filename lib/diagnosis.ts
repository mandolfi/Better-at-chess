// What the user gets wrong in real games, and what it costs them.
import { Chess, type Square } from "chess.js";
import { VAL, bestMove, material, replayMove, reviewMove, type MoveReview } from "./engine";
import { secondsUsed } from "./timing";
import type { Row } from "./analysis";

export type ErrorKind = "mated" | "missed-mate" | "fork" | "gave-piece" | "missed-win" | "other";
export interface ErrorRec {
  id: string; game: string; kind: ErrorKind; ply: number; fen: string; played: string; best: string;
  haste: boolean; ahead: boolean; phase: MoveReview["phase"];
}
export interface GameSummary { id: string; at: number; score: number }
export interface Weakness { kind: ErrorKind; cost: number; count: number }
export const BLUNDER = 220;

export function classifyError(fenBefore: string, played: string, review: MoveReview): ErrorKind {
  if (review.allowsMate) return "mated";
  if (review.missedMate) return "missed-mate";
  const b = new Chess(fenBefore);
  const me = b.turn(), them = me === "w" ? "b" : "w";
  b.move(played);
  const reply = bestMove(b, 2)?.move;
  if (reply && !reply.captured) {
    b.move(reply.san);
    const targets = b.board().flat().filter((p) => p && p.color === me && (p.type === "k" || VAL[p.type] >= 300)
      && b.attackers(p.square as Square, them).includes(reply.to));
    if (targets.length >= 2) return "fork";
  } else if (reply?.captured && VAL[reply.captured] >= 300) return "gave-piece";
  const best = new Chess(fenBefore).move(review.bestSan);
  if (best.captured) return "missed-win";
  return reply?.captured ? "gave-piece" : "other";
}

/** One game, one move per step, so the screen never freezes. */
export function* diagnoseSteps(row: Row): Generator<void, ErrorRec[]> {
  const out: ErrorRec[] = [];
  const b = new Chess();
  const used = secondsUsed((row.clocks ?? []).filter((_, i) => (row.me === "w" ? i % 2 === 0 : i % 2 === 1)), row.g.timeControl);
  for (let i = 0; i < row.sans.length; i++) {
    const san = row.sans[i];
    if (b.turn() === row.me) {
      const r = reviewMove(b, san, 2, BLUNDER);
      if (r) {
        const own = row.me === "w" ? r.evalBefore : -r.evalBefore;
        const seconds = used[Math.floor(i / 2)];
        out.push({
          id: `${row.g.uuid}-${i}`, game: row.g.uuid, kind: classifyError(r.fenBefore, san, r), ply: i,
          fen: r.fenBefore, played: san, best: r.bestSan, haste: seconds !== undefined && seconds < 5,
          ahead: own >= 300 || material(b, row.me) - material(b, row.me === "w" ? "b" : "w") >= 300, phase: r.phase,
        });
      }
      yield;
    }
    if (!replayMove(b, san)) break;
  }
  return out;
}
export function diagnoseGame(row: Row): ErrorRec[] {
  const it = diagnoseSteps(row);
  let step = it.next();
  while (!step.done) step = it.next();
  return step.value;
}
/** The newest 50 rapid games that still need a diagnosis. */
export function pendingGames(rows: Row[], analysed: string[]): Row[] {
  const done = new Set(analysed);
  return rows.filter((r) => r.g.timeClass === "rapid").slice(-50).filter((r) => !done.has(r.g.uuid));
}
/** Cost: points lost in the games whose first big mistake was of that kind. */
export function weaknesses(errors: ErrorRec[], games: GameSummary[]): Weakness[] {
  const by = new Map<ErrorKind, Weakness>();
  const of = (kind: ErrorKind) => by.get(kind) ?? by.set(kind, { kind, cost: 0, count: 0 }).get(kind)!;
  const first = new Map<string, ErrorRec>();
  for (const e of errors) {
    of(e.kind).count++;
    const f = first.get(e.game);
    if (!f || e.ply < f.ply) first.set(e.game, e);
  }
  for (const g of games) { const e = first.get(g.id); if (e) of(e.kind).cost += 1 - g.score; }
  // "other" has no precise exercise, so it never outranks a kind that has one.
  return [...by.values()].sort((a, b) => Number(a.kind === "other") - Number(b.kind === "other") || b.cost - a.cost || b.count - a.count);
}
/** Mistakes of one kind per game: last 20 games against the 20 before. */
export function trend(errors: ErrorRec[], games: GameSummary[], kind: ErrorKind): { now: number; before: number } | null {
  const sorted = [...games].sort((a, b) => a.at - b.at);
  const now = sorted.slice(-20), before = sorted.slice(-40, -20);
  if (now.length < 10 || before.length < 10) return null;
  const rate = (set: GameSummary[]) => {
    const ids = new Set(set.map((g) => g.id));
    return errors.filter((e) => e.kind === kind && ids.has(e.game)).length / set.length;
  };
  return { now: rate(now), before: rate(before) };
}

const KEEP_GAMES = 60, PER_GAME = 12;
export interface Diagnosis { user: string; errors: ErrorRec[]; games: GameSummary[] }
/** Adds one analysed game. Whole games leave together, so rates per game stay true. */
export function addGame(d: Diagnosis, game: GameSummary, found: ErrorRec[]): Diagnosis {
  const games = [...d.games.filter((g) => g.id !== game.id), game].slice(-KEEP_GAMES);
  const kept = new Set(games.map((g) => g.id));
  return {
    user: d.user, games,
    errors: [...d.errors.filter((e) => e.game !== game.id && kept.has(e.game)), ...found.slice(0, PER_GAME)],
  };
}
