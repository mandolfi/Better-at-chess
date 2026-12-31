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
// chess.js verbose move generation builds SAN for every move (~40x slower).
// Use its internal 0x88 move list when available, with a public-API fallback;
// SAN is filled lazily only for moves we actually return/show.
interface RawMove { color: string; from: number; to: number; piece: string; captured?: string; flags: number; promotion?: string }
function alg(i: number): string { return "abcdefgh"[i & 7] + String(8 - (i >> 4)); }
function fastMoves(b: Chess): Move[] {
  const raw = (b as unknown as { _moves?: (o: { legal: boolean }) => RawMove[] })._moves;
  if (!raw) return b.moves({ verbose: true });
  return raw.call(b, { legal: true }).map((m) => ({
    color: m.color, from: alg(m.from), to: alg(m.to), piece: m.piece,
    captured: m.captured, promotion: m.promotion, san: "",
    flags: (m.flags & 2 ? "c" : "") + (m.flags & 4 ? "b" : "") + (m.flags & 8 ? "e" : "") +
      (m.flags & 16 ? "p" : "") + (m.flags & 32 ? "k" : "") + (m.flags & 64 ? "q" : "") + (m.flags & 1 ? "n" : ""),
  })) as unknown as Move[];
}
export function withSan(b: Chess, m: Move): Move {
  if (m.san) return m;
  const made = b.move({ from: m.from, to: m.to, promotion: m.promotion });
  b.undo();
  return made;
}
function ordered(b: Chess): Move[] {
  return fastMoves(b).sort((a, c) =>
    ((c.captured ? VAL[c.captured] : 0) + (c.promotion ? 900 : 0)) -
    ((a.captured ? VAL[a.captured] : 0) + (a.promotion ? 900 : 0)));
}
/** Evaluation delta (centipawns, mover perspective) without making the move. */
function delta(b: Chess, m: Move): number {
  const sign = m.color === "w" ? 1 : -1;
  const pst = (type: string, sq: string, color: string) => {
    const i = sqIdx(sq);
    return PST[type][color === "w" ? i : mirror(i)];
  };
  let d = pst(m.piece, m.to, m.color) - pst(m.piece, m.from, m.color);
  if (m.captured) {
    const capSq = m.flags.includes("e") ? m.to[0] + m.from[1] : m.to;
    d += VAL[m.captured] + pst(m.captured, capSq, m.color === "w" ? "b" : "w");
  }
  if (m.promotion) d += VAL[m.promotion] - VAL.p + pst(m.promotion, m.to, m.color) - pst("p", m.to, m.color);
  if (m.flags.includes("k")) d += pst("r", m.color === "w" ? "f1" : "f8", m.color) - pst("r", m.color === "w" ? "h1" : "h8", m.color);
  if (m.flags.includes("q")) d += pst("r", m.color === "w" ? "d1" : "d8", m.color) - pst("r", m.color === "w" ? "a1" : "a8", m.color);
  void sign;
  return d;
}
function search(b: Chess, depth: number, alpha: number, beta: number): number {
  if (b.isGameOver()) { const e = evaluate(b); return b.turn() === "w" ? e : -e; }
  const moves = ordered(b);
  if (depth <= 1) {
    const base = evaluate(b);
    const stmBase = b.turn() === "w" ? base : -base;
    let best = -Infinity;
    for (const m of moves) {
      const sc = stmBase + delta(b, m);
      if (sc > best) best = sc;
    }
    return best;
  }
  // Prune to the most promising replies by delta.
  const ranked = moves.map((m) => ({ m, d: delta(b, m) })).sort((a, c) => c.d - a.d).slice(0, 14);
  let best = -Infinity;
  for (const { m } of ranked) {
    b.move(m);
    const sc = b.isCheckmate() ? 100000 : -search(b, depth - 1, -beta, -alpha);
    b.undo();
    if (sc > best) best = sc;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}
export interface ScoredMove { move: Move; score: number }
export function rankedMoves(b: Chess, depth = 2): ScoredMove[] {
  const moves = ordered(b);
  const shallow = moves.map((m) => {
    if (depth <= 1) {
      const base = evaluate(b);
      const stmBase = b.turn() === "w" ? base : -base;
      return { move: m, score: stmBase + delta(b, m) };
    }
    b.move(m);
    const sc = b.isCheckmate() ? 100000 : -search(b, depth - 1, -Infinity, Infinity);
    b.undo();
    return { move: m, score: sc };
  }).sort((a, c) => c.score - a.score);
  return shallow;
}
export function bestMove(b: Chess, depth = 2): ScoredMove | null {
  const r = rankedMoves(b, depth);
  return r[0] ? { move: withSan(b, r[0].move), score: r[0].score } : null;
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
  bestSan: string; evalBefore: number; evalAfter: number; fenBefore: string; phase: "opening" | "middlegame" | "endgame";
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
export function reviewMove(b: Chess, san: string, depth = 2): MoveReview | null {
  // Fast path: deep-score only top candidates by delta plus the played move.
  const all = ordered(b);
  const byDelta = all.map((m) => ({ m, d: delta(b, m) })).sort((a, c) => c.d - a.d);
  const cand = byDelta.slice(0, 8).map((x) => x.m);
  let playedMove: Move | undefined;
  try { const made = b.move(san); b.undo(); playedMove = all.find((m) => m.from === made.from && m.to === made.to && (m.promotion ?? "") === (made.promotion ?? "")); } catch { return null; }
  if (playedMove && !cand.includes(playedMove)) cand.push(playedMove);
  const ranked = cand.map((m) => {
    b.move(m);
    const sc = b.isCheckmate() ? 100000 : -search(b, depth - 1, -Infinity, Infinity);
    b.undo();
    return { move: m, score: sc };
  }).sort((a, c) => c.score - a.score);
  if (!ranked.length) return null;
  const fenBefore = b.fen(); const color = b.turn(); const phase = phaseOf(b);
  const played = ranked.find((r) => playedMove && r.move.from === playedMove.from && r.move.to === playedMove.to);
  if (!played) return null;
  const cap = (x: number) => Math.max(-1500, Math.min(1500, x));
  const cpl = Math.max(0, Math.min(1000, ranked[0].score - played.score));
  return {
    ply: (b.moveNumber() - 1) * 2 + (color === "b" ? 1 : 0), san, color, cpl,
    cls: classify(cpl), bestSan: withSan(b, ranked[0].move).san,
    evalBefore: cap(color === "w" ? ranked[0].score : -ranked[0].score),
    evalAfter: cap(color === "w" ? played.score : -played.score),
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
