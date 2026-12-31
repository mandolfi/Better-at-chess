import { test } from "vitest";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { bestMove, botMove, hangingPieces, reviewMove } from "../lib/engine";
import { OPENINGS, variantCount, recognise } from "../lib/openings";
import { PUZZLES } from "../lib/puzzles";
import { DICT, LANGS, san, t } from "../lib/i18n";
import { analyse, coachSteps, toRows, type Snapshot } from "../lib/analysis";
import { srsUpdate } from "../lib/storage";

test("engine finds mate in 1", () => {
  const b = new Chess("6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1");
  assert.equal(bestMove(b, 2)?.move.san, "Rd8#");
});
test("bot move is legal at all levels", () => {
  for (const r of [500, 800, 1100, 1400]) {
    const b = new Chess();
    for (let i = 0; i < 12; i++) { const m = botMove(b, r, () => 0.42); assert.ok(m); b.move(m!); }
  }
});
test("hanging queen detected", () => {
  const b = new Chess("4k3/8/8/3q4/8/8/3R4/4K3 b - - 0 1");
  assert.ok(hangingPieces(b, "b").some((h) => h.type === "q"));
});
test("review classifies blunder", () => {
  const b = new Chess("4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1");
  const r = reviewMove(b, "Kd1", 2);
  assert.ok(r && r.cpl > 300 && r.bestSan === "Rxd5");
});
test("openings: 15 openings, 33 legal variants, localized", () => {
  assert.equal(OPENINGS.length, 15);
  assert.equal(variantCount, 33);
  for (const o of OPENINGS) {
    for (const l of LANGS) assert.ok(o.name[l] && o.idea[l] && o.trap[l] && o.plan[l], `${o.id} ${l}`);
    for (const v of o.variants) {
      const b = new Chess();
      for (const s of v.line) assert.ok(b.move(s), `${o.id}/${v.id} ${s}`);
    }
  }
  assert.equal(recognise(["e4", "e5", "Nf3", "Nc6", "d4"])?.opening.id, "scotch");
});
test("puzzle solutions are legal", () => {
  for (const p of PUZZLES) {
    const b = new Chess(p.fen);
    for (const s of p.solution) assert.ok(b.move(s), `${p.id} ${s}`);
    for (const l of LANGS) assert.ok(p.title[l]);
  }
});
test("i18n complete: same keys, no empty, placeholders match", () => {
  const keys = Object.keys(DICT.en);
  for (const l of LANGS) {
    assert.deepEqual(Object.keys(DICT[l]).sort(), [...keys].sort(), l);
    for (const k of keys) {
      const v = (DICT[l] as Record<string, string>)[k];
      assert.ok(v && v.trim().length > 0, `${l}.${k} empty`);
      const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
      assert.equal(ph(v), ph((DICT.en as Record<string, string>)[k]), `${l}.${k} placeholders`);
    }
  }
});
test("SAN localization", () => {
  assert.equal(san("en", "Nf3"), "Nf3");
  assert.equal(san("it", "Nf3"), "Cf3");
  assert.equal(san("de", "Nf3"), "Sf3");
  assert.equal(san("it", "Qxf7#"), "Dxf7#");
  assert.equal(san("de", "Bxc6"), "Lxc6");
  assert.equal(san("it", "O-O"), "O-O");
  assert.equal(san("it", "e8=Q"), "e8=D");
  assert.ok(t("de", "coachNow").length > 0);
});
test("analysis + coach from synthetic games", () => {
  const mk = (i: number, white: boolean, win: boolean) => ({
    uuid: String(i), url: "", endTime: 1700000000 + i * 86400, timeClass: "rapid", timeControl: "600",
    white: white ? "tester" : "opp", black: white ? "opp" : "tester",
    whiteRating: 800, blackRating: 800,
    whiteResult: white ? (win ? "win" : "checkmated") : (win ? "checkmated" : "win"),
    blackResult: white ? (win ? "checkmated" : "win") : (win ? "win" : "checkmated"),
    eco: "C45", ecoUrl: "https://www.chess.com/openings/Scotch-Game",
    pgn: '[Event "x"]\n\n1. e4 {[%clk 0:09:55]} e5 {[%clk 0:09:55]} 2. Nf3 {[%clk 0:09:50]} Nc6 {[%clk 0:09:50]} 3. d4 {[%clk 0:09:45]} f6 {[%clk 0:09:45]} *',
    accWhite: 70, accBlack: 65,
  });
  const snap: Snapshot = {
    username: "tester", fetchedAt: "", profile: { username: "tester" }, stats: {},
    games: Array.from({ length: 40 }, (_, i) => mk(i, i % 2 === 0, i % 3 !== 0)),
    dailyPuzzle: null,
  };
  const rows = toRows(snap);
  const a = analyse(rows);
  assert.equal(a.total.n, 40);
  assert.ok(a.medianSecMove > 0);
  const steps = coachSteps(a);
  assert.ok(steps.length >= 3);
  for (const s of steps) for (const l of LANGS) assert.ok(t(l, s.titleKey, s.vars).length > 3);
});
test("spaced repetition grows and shrinks", () => {
  let m = srsUpdate(undefined, true);
  assert.equal(m.level, 1);
  m = srsUpdate(m, true); assert.equal(m.level, 2);
  m = srsUpdate(m, false); assert.equal(m.level, 1);
});
