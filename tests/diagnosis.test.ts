import { test } from "vitest";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { reviewMove } from "../lib/engine";
import { addGame, classifyError, diagnoseGame, pendingGames, trend, weaknesses, type ErrorRec, type GameSummary } from "../lib/diagnosis";
import { schedule, todayCards } from "../lib/training";
import { sanitizeProgress } from "../lib/storage";
import type { Row } from "../lib/analysis";

const kind = (fen: string, san: string) => classifyError(fen, san, reviewMove(new Chess(fen), san, 2)!);

test("each kind of mistake is recognised", () => {
  assert.equal(kind("3r2k1/5ppp/8/8/8/8/5PPP/1R4K1 w - - 0 1", "Rb7"), "mated");
  assert.equal(kind("6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", "h3"), "missed-mate");
  // Nc6 lets the pawn attack rook and knight... here: black pawn d5-d4 forks Nc3 and Ne3.
  assert.equal(kind("4k3/8/8/3p4/8/2N5/6N1/4K3 w - - 0 1", "Ne3"), "fork");
  assert.equal(kind("3qk3/8/8/8/8/8/8/3RK3 w - - 0 1", "Rd5"), "gave-piece");
  assert.equal(kind("4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1", "Ke2"), "missed-win");
});

const row = (over: Partial<Row> & { uuid: string; sans: string[] }): Row => ({
  g: { uuid: over.uuid, timeClass: "rapid", timeControl: "600", endTime: 1, clocks: over.sans.map(() => 500) } as Row["g"],
  me: "w", score: 0, result: "resigned", oppName: "x", ...over,
} as Row);

test("a game gives its big mistakes, with the position to retry", () => {
  const errs = diagnoseGame(row({ uuid: "a", sans: ["e4", "e5", "Qh5", "Nc6", "Qxf7+", "Kxf7"] }));
  assert.equal(errs.length, 1);
  assert.equal(errs[0].kind, "gave-piece");
  assert.equal(errs[0].played, "Qxf7+");
  assert.equal(errs[0].game, "a");
  assert.equal(new Chess(errs[0].fen).turn(), "w");
  assert.deepEqual(diagnoseGame(row({ uuid: "b", sans: ["zz9"] })), []);
});
test("only rapid games not yet analysed are pending, newest 50", () => {
  const rows = Array.from({ length: 60 }, (_, i) => row({ uuid: String(i), sans: ["e4"] }));
  rows.push(row({ uuid: "blitz", sans: ["e4"], g: { uuid: "blitz", timeClass: "blitz" } as Row["g"] }));
  const p = pendingGames(rows, ["59", "58"]);
  assert.equal(p.length, 48);
  assert.ok(!p.some((r) => r.g.uuid === "blitz" || r.g.uuid === "59" || r.g.uuid === "9"));
});

const err = (game: string, k: ErrorRec["kind"], ply = 10): ErrorRec =>
  ({ id: `${game}-${ply}`, game, kind: k, ply, fen: "4k3/8/8/8/8/8/8/4K3 w - - 0 1", played: "Ke2", best: "Kd2", haste: false, ahead: false, phase: "middlegame" });
const games = (n: number, score = 0): GameSummary[] => Array.from({ length: n }, (_, i) => ({ id: String(i), at: i, score }));

test("weaknesses are ordered by the points they cost; 'other' comes last", () => {
  const w = weaknesses([err("0", "fork", 30), err("0", "gave-piece", 12), err("1", "gave-piece"), err("2", "fork"), err("3", "other"), err("4", "other"), err("5", "other")], games(6));
  assert.deepEqual(w.map((x) => x.kind), ["gave-piece", "fork", "other"]);
  assert.equal(w[0].cost, 2);
  assert.equal(w[0].count, 2);
});
test("no trend until both periods have 10 games", () => {
  assert.equal(trend([], games(19), "fork"), null);
  assert.deepEqual(trend([err("25", "fork"), err("2", "fork"), err("3", "fork")], games(40), "fork"), { now: 0.05, before: 0.1 });
});
test("cards come back later when right, tomorrow when wrong, then retire", () => {
  const day = 86400000;
  let c = schedule(undefined, true, 0);
  assert.equal(c.due, day);
  c = schedule(c, true, 0); assert.equal(c.due, 3 * day);
  c = schedule(c, false, 0); assert.deepEqual(c, { level: 0, due: day });
  for (let i = 0; i < 4; i++) c = schedule(c, true, 0);
  const errs = [err("1", "fork"), err("2", "gave-piece"), err("3", "gave-piece")];
  const today = todayCards(errs, { "2-10": c }, [{ kind: "gave-piece", cost: 2, count: 2 }, { kind: "fork", cost: 1, count: 1 }], 0);
  assert.deepEqual(today.map((e) => e.id), ["3-10", "1-10"]);
});
test("old saves still load and bad new data is dropped", () => {
  const p = sanitizeProgress({ username: "u", botGames: [] });
  assert.deepEqual(p.diagnosis, { user: "", errors: [], games: [] });
  assert.equal(p.goal, 1000);
  assert.deepEqual(sanitizeProgress({ diagnosis: { user: "u", errors: [{ id: 1 }], games: "x" }, cards: [], goal: "a" }).diagnosis.errors, []);
});

test("the quick scan finds exactly the same big mistakes as the full one", () => {
  const line = "e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7 Qxg2 Rf1 Qxe4+ Be2 Nf3#".split(" ");
  const b = new Chess();
  for (const s of line) {
    const full = reviewMove(b, s, 2)!, quick = reviewMove(b, s, 2, 220);
    if (full.cpl >= 220) {
      assert.ok(quick, `${s} missed`);
      assert.equal(quick.cpl, full.cpl, s);
      assert.equal(quick.allowsMate, full.allowsMate, s);
    } else assert.equal(quick, null, `${s} wrongly flagged`);
    b.move(s);
  }
});

test("memory stays bounded without losing whole games, so trends stay true", () => {
  let d = { user: "u", errors: [] as ErrorRec[], games: [] as GameSummary[] };
  for (let i = 0; i < 70; i++) d = addGame(d, { id: String(i), at: i, score: 0 }, Array.from({ length: 15 }, (_, j) => err(String(i), "fork", j)));
  assert.equal(d.games.length, 60);
  assert.equal(d.errors.length, 720);
  assert.equal(d.errors.filter((e) => e.game === "10").length, 12);
  assert.equal(d.errors.filter((e) => e.game === "9").length, 0);
  assert.equal(Math.min(...d.errors.filter((e) => e.game === "10").map((e) => e.ply)), 0, "the first mistake is kept");
  assert.equal(addGame(d, d.games[59], []).games.length, 60, "analysing a game again does not count it twice");
});
