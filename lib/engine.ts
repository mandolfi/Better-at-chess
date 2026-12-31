import { Chess, type Move, type Square } from "chess.js";

export const VAL: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const PST: Record<string, number[]> = {
  p: [0,0,0,0,0,0,0,0,5,10,10,-20,-20,10,10,5,5,-5,-10,0,0,-10,-5,5,0,0,0,20,20,0,0,0,5,5,10,25,25,10,5,5,10,10,20,30,30,20,10,10,50,50,50,50,50,50,50,50,0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,5,5,0,-20,-40,-30,5,10,15,15,10,5,-30,-30,0,15,20,20,15,0,-30,-30,5,15,20,20,15,5,-30,-30,0,10,15,15,10,0,-30,-40,-20,0,0,0,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20,-10,5,0,0,0,0,5,-10,-10,10,10,10,10,10,10,-10,-10,0,10,10,10,10,0,-10,-10,5,5,10,10,5,5,-10,-10,0,5,10,10,5,0,-10,-10,0,0,0,0,0,0,-10,-20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,5,10,10,5,0,0,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,5,10,10,10,10,10,10,5,0,0,5,10,10,5,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20,-10,0,5,0,0,5,0,-10,-10,5,5,5,5,5,5,-10,0,0,5,5,5,5,0,-5,-5,0,5,5,5,5,0,-5,-10,0,5,5,5,5,0,-10,-10,0,0,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],
  k: [20,30,10,0,0,10,30,20,20,20,0,0,0,0,20,20,-10,-20,-20,-20,-20,-20,-20,-10,-20,-30,-30,-40,-40,-30,-30,-20,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30],
};
function sqIdx(sq: string): number { return (sq.charCodeAt(1) - 49) * 8 + (sq.charCodeAt(0) - 97); }
function mirror(i: number): number { return (7 - Math.floor(i / 8)) * 8 + (i % 8); }

export function evaluate(b: Chess): number {
  // Mate/draw handled by callers (isCheckmate after move); kept cheap for search leaves.
  let s = 0;
  for (const row of b.board()) for (const p of row) {
    if (!p) continue;
    const i = sqIdx(p.square);
    const v = VAL[p.type] + PST[p.type][p.color === "w" ? i : mirror(i)];
    s += p.color === "w" ? v : -v;
  }
  return s;
}
export function material(b: Chess, color: "w" | "b"): number {
  let s = 0;
  for (const row of b.board()) for (const p of row) if (p && p.color === color) s += VAL[p.type];
  return s;
}
// chess.js public move generation builds SAN for every move (~40x slower), so the
// search uses its internal 0x88 moves. The version is pinned in package.json.
interface Raw { color: "w" | "b"; from: number; to: number; piece: string; captured?: string; flags: number; promotion?: string }
interface Internal { _moves(o: { legal: boolean }): Raw[]; _makeMove(m: Raw): void; _undoMove(): void }
const fast = (b: Chess) => b as unknown as Internal;
const MATE = 100000;
function alg(i: number): string { return "abcdefgh"[i & 7] + String(8 - (i >> 4)); }
function toMove(m: Raw): Move {
  return { color: m.color, from: alg(m.from), to: alg(m.to), piece: m.piece,
    captured: m.captured, promotion: m.promotion, san: "" } as unknown as Move;
}
export function withSan(b: Chess, m: Move): Move {
  if (m.san) return m;
  const made = b.move({ from: m.from, to: m.to, promotion: m.promotion });
  b.undo();
  return made;
}
const gain = (m: Raw) => (m.captured ? 10 * VAL[m.captured] - VAL[m.piece] : 0) + (m.promotion ? VAL[m.promotion] * 10 : 0);
function ordered(b: Chess): Raw[] { return fast(b)._moves({ legal: true }).sort((a, c) => gain(c) - gain(a)); }
const standing = (b: Chess) => (b.turn() === "w" ? evaluate(b) : -evaluate(b));
/** Follow captures (and check evasions) until the position is quiet. Sees mate. */
function quiesce(b: Chess, alpha: number, beta: number, ply: number, depth: number): number {
  const check = b.inCheck() && depth < 6;
  let best = -Infinity;
  if (!check) {
    best = standing(b);
    if (best >= beta || depth >= 8) return best;
    alpha = Math.max(alpha, best);
  }
  const moves = ordered(b);
  if (check && !moves.length) return -MATE + ply;
  for (const m of moves) {
    if (!check && !m.captured && !m.promotion) continue;
    fast(b)._makeMove(m);
    const sc = -quiesce(b, -beta, -alpha, ply + 1, depth + 1);
    fast(b)._undoMove();
    if (sc > best) best = sc;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}
function search(b: Chess, depth: number, alpha: number, beta: number, ply: number): number {
  if (depth <= 0) return quiesce(b, alpha, beta, ply, 0);
  const moves = ordered(b);
  if (!moves.length) return b.inCheck() ? -MATE + ply : 0;
  let best = -Infinity;
  for (const m of moves) {
    fast(b)._makeMove(m);
    const sc = -search(b, depth - 1, -beta, -alpha, ply + 1);
    fast(b)._undoMove();
    if (sc > best) best = sc;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}
function scoreOf(b: Chess, m: Raw, depth: number): number {
  fast(b)._makeMove(m);
  const sc = b.isInsufficientMaterial() ? 0 : -search(b, depth - 1, -Infinity, Infinity, 1);
  fast(b)._undoMove();
  return sc;
}
export interface ScoredMove { move: Move; score: number }
export function rankedMoves(b: Chess, depth = 2): ScoredMove[] {
  return ordered(b).map((m) => ({ move: toMove(m), score: scoreOf(b, m, depth) })).sort((a, c) => c.score - a.score);
}
/** Same answer as rankedMoves()[0], but alpha-beta at the root makes it far cheaper. */
export function bestMove(b: Chess, depth = 2): ScoredMove | null {
  let best: Raw | null = null, bestScore = -Infinity;
  for (const m of ordered(b)) {
    fast(b)._makeMove(m);
    const sc = b.isInsufficientMaterial() ? 0 : -search(b, depth - 1, -Infinity, -bestScore, 1);
    fast(b)._undoMove();
    if (sc > bestScore) { best = m; bestScore = sc; }
  }
  return best ? { move: withSan(b, toMove(best)), score: bestScore } : null;
}
/** Bot move by target rating: depth + controlled inaccuracy. */
export function botMove(b: Chess, rating: number, rng: () => number = Math.random): Move | null {
  const depth = rating < 700 ? 1 : 2;
  const ranked = rankedMoves(b, depth);
  if (!ranked.length) return null;
  // tolerance window (centipawns) shrinks with rating
  const tol = rating < 600 ? 350 : rating < 800 ? 220 : rating < 1000 ? 130 : rating < 1200 ? 70 : 25;
  const blunderP = rating < 600 ? 0.16 : rating < 800 ? 0.1 : rating < 1000 ? 0.05 : rating < 1200 ? 0.02 : 0.005;
  if (rng() < blunderP && ranked.length > 3) {
    const pool = ranked.slice(2, Math.min(ranked.length, 10));
    return withSan(b, pool[Math.floor(rng() * pool.length)].move);
  }
  const pool = ranked.filter((r) => ranked[0].score - r.score <= tol);
  // weighted toward best
  const idx = Math.min(pool.length - 1, Math.floor(Math.pow(rng(), 1.6) * pool.length));
  return withSan(b, pool[idx].move);
}
export type MoveClass = "best" | "good" | "inaccuracy" | "mistake" | "blunder";
export interface MoveReview {
  ply: number; san: string; color: "w" | "b"; cpl: number; cls: MoveClass;
  allowsMate: boolean; missedMate: boolean; bestSan: string; evalBefore: number; evalAfter: number; fenBefore: string; phase: "opening" | "middlegame" | "endgame";
}
export function phaseOf(b: Chess): MoveReview["phase"] {
  const queens = b.board().flat().filter((p) => p?.type === "q").length;
  const mat = material(b, "w") + material(b, "b");
  if (queens === 0 || mat <= 2600) return "endgame";
  if (b.moveNumber() <= 10) return "opening";
  return "middlegame";
}
export function classify(cpl: number): MoveClass {
  return cpl <= 15 ? "best" : cpl <= 50 ? "good" : cpl <= 110 ? "inaccuracy" : cpl <= 220 ? "mistake" : "blunder";
}
/** With `minCpl`, returns null unless the move loses at least that much: far faster for scans. */
export function reviewMove(b: Chess, san: string, depth = 2, minCpl = 0): MoveReview | null {
  let made: Move;
  try { made = b.move(san); b.undo(); } catch { return null; }
  const moves = ordered(b);
  const played = moves.find((m) => alg(m.from) === made.from && alg(m.to) === made.to && (m.promotion ?? "") === (made.promotion ?? ""));
  if (!played) return null;
  const playedScore = scoreOf(b, played, depth);
  const cap = (x: number) => Math.max(-1500, Math.min(1500, x));
  // Best move: alpha-beta over all moves. A scan only looks for moves good enough to matter.
  const floor = minCpl ? cap(playedScore) + minCpl - 1 : playedScore;
  if (floor >= MATE) return null;
  let best = played, bestScore = floor;
  for (const m of moves) {
    if (m === played) continue;
    fast(b)._makeMove(m);
    const sc = b.isInsufficientMaterial() ? 0 : -search(b, depth - 1, -Infinity, -bestScore, 1);
    fast(b)._undoMove();
    if (sc > bestScore) { best = m; bestScore = sc; }
  }
  if (minCpl && (best === played || cap(bestScore) - cap(playedScore) < minCpl)) return null;
  const fenBefore = b.fen(); const color = b.turn(); const phase = phaseOf(b);
  const cpl = Math.max(0, Math.min(1000, cap(bestScore) - cap(playedScore)));
  return {
    ply: (b.moveNumber() - 1) * 2 + (color === "b" ? 1 : 0), san, color, cpl,
    cls: classify(cpl), allowsMate: playedScore < -MATE / 2 && bestScore > -MATE / 2, missedMate: bestScore > MATE / 2 && playedScore <= MATE / 2, bestSan: withSan(b, toMove(best)).san,
    evalBefore: cap(color === "w" ? bestScore : -bestScore),
    evalAfter: cap(color === "w" ? playedScore : -playedScore),
    fenBefore, phase,
  };
}
/** Pieces of `color` attacked by opponent and not defended (or defended by less). */
export function hangingPieces(b: Chess, color: "w" | "b"): { square: Square; type: string; value: number }[] {
  const opp = color === "w" ? "b" : "w";
  const out: { square: Square; type: string; value: number }[] = [];
  for (const row of b.board()) for (const p of row) {
    if (!p || p.color !== color || p.type === "k") continue;
    const attackers = b.attackers(p.square, opp);
    if (!attackers.length) continue;
    const defenders = b.attackers(p.square, color);
    const minAtk = Math.min(...attackers.map((s) => VAL[b.get(s)?.type ?? "p"]));
    if (!defenders.length || minAtk < VAL[p.type]) out.push({ square: p.square, type: p.type, value: VAL[p.type] });
  }
  return out.sort((a, c) => c.value - a.value);
}
export function accuracyFromCpl(cpls: number[]): number {
  if (!cpls.length) return 0;
  const avg = cpls.reduce((a, c) => a + Math.min(c, 600), 0) / cpls.length;
  return Math.max(0, Math.min(100, Math.round(100 * Math.exp(-avg / 260))));
}
/** Play a SAN move without building the verbose move object (much faster for replays). */
export function replayMove(b: Chess, san: string): boolean {
  const i = b as unknown as Internal & { _moveFromSan(s: string): Raw | null };
  const m = i._moveFromSan(san);
  if (m) i._makeMove(m);
  return !!m;
}
