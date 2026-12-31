import { test } from "vitest";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { bestMove, reviewMove } from "../lib/engine";
import { PUZZLES } from "../lib/puzzles";
import { recognise } from "../lib/openings";
import { STARTS, startFen } from "../lib/starts";
import { parseTimeControl, secondsUsed } from "../lib/timing";

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const diff = (b: Chess, c: "w" | "b") => b.board().flat().reduce((s, p) => s + (p ? (p.color === c ? 1 : -1) * VALUE[p.type] : 0), 0);

test("sees the opponent's mate in 1", () => {
  const back = "3r2k1/5ppp/8/8/8/8/5PPP/1R4K1 w - - 0 1";
  assert.equal(reviewMove(new Chess(back), "Rb7", 2)?.cls, "blunder");
  const fool = new Chess(); fool.move("f3"); fool.move("e5");
  assert.equal(reviewMove(fool, "g4", 2)?.cls, "blunder");
  const best = bestMove(new Chess(back), 2)!.move.san;
  const after = new Chess(back); after.move(best);
  assert.ok(!after.moves().some((m) => m.endsWith("#")), `best ${best} allows mate`);
});
test("does not call a defended-pawn grab good", () => {
  // Qxd5 wins a pawn but loses the queen after ...exd5
  const b = new Chess("4k3/8/4p3/3p4/8/8/8/3QK3 w - - 0 1");
  assert.equal(reviewMove(b, "Qxd5", 2)?.cls, "blunder");
});

// Full-width search written independently of the engine, to check the puzzle bank.
function solve(b: Chess, depth: number, alpha: number, beta: number): number {
  if (b.isCheckmate()) return -1000 - depth;
  if (b.isDraw()) return 0;
  let moves = b.moves({ verbose: true });
  if (depth <= 0) {
    const stand = diff(b, b.turn());
    if (!b.inCheck()) {
      if (stand >= beta) return stand;
      alpha = Math.max(alpha, stand);
      moves = moves.filter((m) => m.captured || m.promotion);
    }
    if (depth < -4 || !moves.length) return Math.max(alpha, stand);
  }
  let best = depth <= 0 && !b.inCheck() ? alpha : -Infinity;
  for (const m of moves) {
    b.move(m.san); const s = -solve(b, depth - 1, -beta, -alpha); b.undo();
    best = Math.max(best, s); alpha = Math.max(alpha, s);
    if (alpha >= beta) break;
  }
  return best;
}
test("every puzzle is solvable and really wins", () => {
  for (const p of PUZZLES) {
    const b = new Chess(p.fen);
    const me = b.turn(), before = diff(b, me);
    const first = new Chess(p.fen).move(p.solution[0]).san;
    assert.equal(first, p.solution[0], `${p.id}: SAN must match exactly`);
    for (const s of p.solution) assert.ok(b.move(s), `${p.id} ${s}`);
    if (b.isCheckmate()) continue;
    assert.notEqual(p.theme, "mate", `${p.id}: mate theme must end in mate`);
    assert.ok(!b.isDraw(), `${p.id}: ends in a draw`);
    const value = b.turn() === me ? solve(b, 3, -Infinity, Infinity) : -solve(b, 3, -Infinity, Infinity);
    assert.ok(value - before >= 3, `${p.id}: gains only ${value - before}`);
  }
}, 120000);

test("conversion bot: the player starts a piece up, with either colour", () => {
  for (const c of ["w", "b"] as const) assert.ok(diff(new Chess(startFen("conversion", c)), c) >= 3, c);
  assert.equal(diff(new Chess(startFen("endgame", "w")), "w"), diff(new Chess(startFen("endgame", "b")), "b"));
  assert.ok(STARTS.conversion && STARTS.endgame);
});
test("openings need their defining moves", () => {
  const id = (l: string) => recognise(l.split(" "))?.opening.id;
  assert.equal(id("e4 e5 Nf3 Nf6"), undefined);
  assert.equal(id("e4 e5 Nf3 f5"), undefined);
  assert.equal(id("e4 e5 Nf3 Nc6 Bc4"), "italian");
  assert.equal(id("e4 e5 Nf3 Nc6 d4 f6"), "scotch");
  assert.equal(id("d4 d5 c4 e5"), "queens-gambit");
  assert.equal(id("d4 d5 c4 c6"), "slav");
});
test("time controls", () => {
  assert.deepEqual(parseTimeControl("600"), { base: 600, inc: 0 });
  assert.deepEqual(parseTimeControl("180+2"), { base: 180, inc: 2 });
  assert.equal(parseTimeControl("1/86400"), null);
  assert.deepEqual(secondsUsed([179, 170], "180+2"), [3, 11]);
  assert.deepEqual(secondsUsed([80000], "1/86400"), []);
});

import { sanitizeProgress, EMPTY } from "../lib/storage";
import { analyse, coachSteps, toRows, type Snapshot } from "../lib/analysis";
import { coachExplanations, openingExplanation } from "../lib/explain";
import { DICT, LANGS } from "../lib/i18n";

const game = (i: number, over: Record<string, unknown> = {}) => ({
  uuid: String(i), url: "", endTime: 1700000000 + i * 86400, timeClass: "rapid", timeControl: "600",
  white: "tester", black: "opp", whiteRating: 800, blackRating: 800, whiteResult: "win", blackResult: "resigned",
  eco: "", ecoUrl: "", sans: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5"], clocks: [595, 590, 585, 580, 575, 570], accWhite: null, accBlack: null, ...over,
});
const snapOf = (games: ReturnType<typeof game>[]): Snapshot => ({ username: "tester", fetchedAt: "", profile: { username: "tester" }, stats: {}, games, dailyPuzzle: null });

test("time statistics follow each game's time control and skip daily games", () => {
  const blitz = toRows(snapOf([game(1, { timeControl: "180+2", timeClass: "blitz", clocks: [179, 178, 178, 177] })]));
  assert.equal(analyse(blitz).medianSecMove, 3);
  const daily = toRows(snapOf([game(1, { timeControl: "1/86400", timeClass: "daily" })]));
  assert.equal(analyse(daily).medianSecMove, 0);
  assert.ok(!coachSteps(analyse(daily)).some((s) => s.id === "time"));
});
test("no invented mistakes", () => {
  const rows = toRows(snapOf(Array.from({ length: 40 }, (_, i) => game(i))));
  const e = coachExplanations(rows, analyse(rows));
  assert.equal(e.antiblunder.enough, false, "never checkmated, so no checkmate habit");
  assert.equal(e.endgame.example, undefined, "no queenless game lost");
  const italian = openingExplanation(rows, "italian")!;
  assert.equal(italian.enough, false);
  assert.equal(italian.seen, 40, "enough games, just no repeated mistake");
});
test("no repeated boilerplate phrases", () => {
  for (const l of LANGS) for (const k of ["exactError", "dontDoDo", "errorBecause"]) assert.ok(!(k in DICT[l]), `${l}.${k}`);
});
test("saved and imported progress is cleaned", () => {
  const p = sanitizeProgress({ botGames: "x", mastery: null, personalPuzzles: [null, { id: 1 }], lang: "xx", puzzleRating: "a", username: "u" });
  assert.deepEqual(p.botGames, []); assert.deepEqual(p.mastery, {}); assert.deepEqual(p.personalPuzzles, []);
  assert.equal(p.puzzleRating, EMPTY.puzzleRating); assert.equal(p.lang, ""); assert.equal(p.username, "u");
  assert.deepEqual(sanitizeProgress(null), EMPTY);
});
