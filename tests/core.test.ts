import { test } from "vitest";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { bestMove, botMove, hangingPieces, reviewMove } from "../lib/engine";
import { OPENINGS, variantCount, recognise } from "../lib/openings";
import { PUZZLES } from "../lib/puzzles";
import { DICT, LANGS, san, t } from "../lib/i18n";
import { analyse, coachSteps, toRows, type Snapshot } from "../lib/analysis";
import { srsUpdate } from "../lib/storage";
import { coachExplanations, openingExplanation } from "../lib/explain";
import { botDelayMs, drillDelayMs } from "../lib/timing";
import { evalAt, idxForRatio, xForIdx } from "../lib/wave";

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

test("bot delay is human-paced 2.8-4.2s, drill quicker but not instant", () => {
  assert.equal(botDelayMs(() => 0), 2800);
  assert.equal(botDelayMs(() => 1), 4200);
  assert.ok(botDelayMs(() => 0.5) >= 3000 && botDelayMs(() => 0.5) <= 4000);
  assert.equal(drillDelayMs(() => 0), 800);
  assert.equal(drillDelayMs(() => 1), 1200);
});
test("wave cursor geometry and tap-to-jump", () => {
  assert.equal(xForIdx(0, 40), 0);
  assert.equal(xForIdx(20, 40), 50);
  assert.equal(xForIdx(40, 40), 100);
  assert.equal(idxForRatio(0.5, 40), 20);
  assert.equal(idxForRatio(0, 40), 0);
  assert.equal(idxForRatio(1, 40), 40);
  const pts = [{ ply: 0, evalCp: 0 }, { ply: 10, evalCp: 200 }, { ply: 20, evalCp: -100 }];
  assert.equal(evalAt(pts, 1), 0);
  assert.ok(evalAt(pts, 11) === 200);
  assert.ok(evalAt(pts, 16) > 0 && evalAt(pts, 16) < 200);
});
test("concrete Scotch explanation from the player's own games", () => {
  const mk = (i: number, blackMove: string, blackWins: boolean) => ({
    uuid: String(i), url: "", endTime: 1700000000 + i * 86400, timeClass: "rapid", timeControl: "600",
    white: "opp", black: "tester", whiteRating: 800, blackRating: 800,
    whiteResult: blackWins ? "checkmated" : "win", blackResult: blackWins ? "win" : "checkmated",
    eco: "C45", ecoUrl: "https://www.chess.com/openings/Scotch-Game",
    pgn: `[Event "x"]\n\n1. e4 e5 2. Nf3 Nc6 3. d4 ${blackMove} *`,
    accWhite: 70, accBlack: 65,
  });
  const games = [
    ...Array.from({ length: 8 }, (_, i) => mk(i, "f6", i === 0)),
    ...Array.from({ length: 6 }, (_, i) => mk(100 + i, "exd4", i < 3)),
  ];
  const snap: Snapshot = { username: "tester", fetchedAt: "", profile: { username: "tester" }, stats: {}, games, dailyPuzzle: null };
  const rows = toRows(snap);
  const exp = openingExplanation(rows, "scotch");
  assert.ok(exp && exp.enough);
  assert.equal(exp!.errorSan, "f6");
  assert.match(exp!.errorLabel.it, /3\.\.\.f6/);
  assert.match(exp!.numbers.it, /8 volte, quasi sempre perso/);
  assert.match(exp!.numbers.it, /13%/); // 1 win of 8 = 12.5 -> 13
  assert.match(exp!.doInstead.it, /exd4/);
  assert.ok(exp!.example && exp!.example.score === 0);
  for (const l of LANGS) {
    assert.ok(exp!.what[l].length > 30 && exp!.why[l].length > 30 && exp!.doInstead[l].length > 10);
  }
  const a = analyse(rows);
  const coach = coachExplanations(rows, a);
  assert.ok(coach["antiblunder"].errorLabel.it.length > 10);
  assert.ok(coach["conversion"].numbers.en.includes("%"));
});
test("explanation is honest when data is too thin", () => {
  const snap: Snapshot = { username: "tester", fetchedAt: "", profile: { username: "tester" }, stats: {}, games: [], dailyPuzzle: null };
  const exp = openingExplanation(toRows(snap), "scotch");
  assert.ok(exp && !exp.enough && exp.errorSan === "");
});

test("explanations use simple words, no jargon (EN/IT/DE)", () => {
  const games = Array.from({ length: 8 }, (_, i) => ({
    uuid: String(i), url: "", endTime: 1700000000 + i * 86400, timeClass: "rapid", timeControl: "600",
    white: "opp", black: "tester", whiteRating: 800, blackRating: 800,
    whiteResult: i === 0 ? "checkmated" : "win", blackResult: i === 0 ? "win" : "checkmated",
    eco: "C45", ecoUrl: "https://www.chess.com/openings/Scotch-Game",
    pgn: "[Event \"x\"]\n\n1. e4 e5 2. Nf3 Nc6 3. d4 f6 *", accWhite: 70, accBlack: 65,
  }));
  const snap: Snapshot = { username: "tester", fetchedAt: "", profile: { username: "tester" }, stats: {}, games, dailyPuzzle: null };
  const rows = toRows(snap);
  const exp = openingExplanation(rows, "scotch")!;
  assert.match(exp.why.it, /re resta debole/);
  assert.match(exp.why.it, /pezzi non escono/);
  assert.match(exp.doInstead.it, /Prendi in d4/);
  const jargon = /svilupp|diagonal|controgioco|mediogioco|inchiod|convert|repertorio|develop|pin\b|counterplay|middlegame|entwickl|Fessel|Gegenspiel|Mittelspiel/i;
  const texts: string[] = [];
  for (const o of OPENINGS) for (const l of LANGS) texts.push(o.idea[l], o.trap[l], o.plan[l]);
  const coach = coachExplanations(rows, analyse(rows));
  for (const e of [exp, ...Object.values(coach)]) for (const l of LANGS)
    texts.push(e.what[l], e.why[l], e.numbers[l], e.doInstead[l], e.errorLabel[l]);
  for (const txt of texts) assert.ok(!jargon.test(txt), `jargon: ${txt}`);
});
