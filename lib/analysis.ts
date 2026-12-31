import { Chess } from "chess.js";
import { material, replayMove } from "./engine";
import { secondsUsed } from "./timing";
import { recognise } from "./openings";
import type { MsgKey } from "./i18n";

export interface GameRec {
  uuid: string; url: string; endTime: number; timeClass: string; timeControl: string;
  white: string; black: string; whiteRating: number; blackRating: number;
  whiteResult: string; blackResult: string; eco: string; ecoUrl: string; pgn?: string; sans?: string[]; clocks?: number[];
  accWhite: number | null; accBlack: number | null;
}
export interface Snapshot {
  username: string; fetchedAt: string;
  profile: { username: string; avatar?: string; joined?: number; last_online?: number; status?: string };
  stats: Record<string, { last?: { rating: number; date: number }; best?: { rating: number; date: number }; record?: { win: number; loss: number; draw: number } } | unknown>;
  games: GameRec[];
  /** Only the latest games were downloaded. */
  capped?: boolean;
  dailyPuzzle: { title: string; fen: string; pgn: string; url: string } | null;
}
export interface Row {
  g: GameRec; me: "w" | "b"; oppName: string; score: number; result: string; oppResult: string;
  sans: string[]; openingId: string | null; openingName: string; myRating: number; oppRating: number;
  clocks: number[]; acc: number | null;
}
export function parseSans(pgn: string): string[] {
  try {
    const c = new Chess();
    c.loadPgn(pgn);
    return c.history();
  } catch { return []; }
}
export function toRows(snap: Snapshot): Row[] {
  const u = snap.username.toLowerCase();
  return [...snap.games].sort((a, b) => a.endTime - b.endTime).map((g) => {
    const me: "w" | "b" = g.white.toLowerCase() === u ? "w" : "b";
    const result = me === "w" ? g.whiteResult : g.blackResult;
    const oppResult = me === "w" ? g.blackResult : g.whiteResult;
    const score = result === "win" ? 1 : ["draw", "agreed", "repetition", "stalemate", "insufficient", "50move", "timevsinsufficient"].includes(result) ? 0.5 : 0;
    const sans = g.sans ?? parseSans(g.pgn ?? "");
    const rec = recognise(sans);
    const fam = g.ecoUrl ? decodeURIComponent(g.ecoUrl.split("/openings/")[1] ?? "").replace(/-/g, " ").replace(/\s+\d.*$/, "") : "";
    const clocks: number[] = g.clocks ?? [];
    if (!g.clocks) for (const m of (g.pgn ?? "").matchAll(/\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/g))
      clocks.push(+m[1] * 3600 + +m[2] * 60 + +m[3]);
    return {
      g, me, oppName: me === "w" ? g.black : g.white, score, result, oppResult, sans,
      openingId: rec?.opening.id ?? null, openingName: fam,
      myRating: me === "w" ? g.whiteRating : g.blackRating,
      oppRating: me === "w" ? g.blackRating : g.whiteRating,
      clocks: me === "w" ? clocks.filter((_, i) => i % 2 === 0) : clocks.filter((_, i) => i % 2 === 1),
      acc: me === "w" ? g.accWhite : g.accBlack,
    };
  });
}
export interface Agg { n: number; w: number; d: number; l: number; pct: number }
export function agg(rows: Row[]): Agg {
  const n = rows.length, w = rows.filter((r) => r.score === 1).length, d = rows.filter((r) => r.score === 0.5).length;
  return { n, w, d, l: n - w - d, pct: n ? (rows.reduce((a, r) => a + r.score, 0) / n) * 100 : 0 };
}
export interface Analysis {
  total: Agg; white: Agg; black: Agg; recent: Agg; recentWhite: Agg; recentBlack: Agg;
  from: number; to: number; terminations: [string, number][]; winTerminations: [string, number][];
  medianSecMove: number; medianClockLeftMin: number; checkmateLosses: number; lossesRecent: number;
  queenless: Agg; upPiece: Agg; downPiece: Agg; castled: Agg; notCastled: Agg;
  openings: { id: string | null; name: string; color: "w" | "b"; a: Agg }[];
  ratingByMonth: [string, number][]; accuracy: number | null; accuracyN: number;
}
export function analyse(rows: Row[]): Analysis {
  const recent = rows.slice(-300);
  const term = new Map<string, number>(), wterm = new Map<string, number>();
  for (const r of recent) {
    if (r.score === 0) term.set(r.result, (term.get(r.result) ?? 0) + 1);
    if (r.score === 1) wterm.set(r.oppResult, (wterm.get(r.oppResult) ?? 0) + 1);
  }
  // Clock advice is about rapid games; fall back to other live games (never daily ones).
  const live = recent.filter((r) => secondsUsed(r.clocks, r.g.timeControl).length);
  const rapid = live.filter((r) => r.g.timeClass === "rapid");
  const times: number[] = [], finals: number[] = [];
  for (const r of rapid.length >= 20 ? rapid : live) {
    times.push(...secondsUsed(r.clocks, r.g.timeControl));
    finals.push(r.clocks[r.clocks.length - 1]);
  }
  const median = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0);
  const cats = { queenless: [] as Row[], up: [] as Row[], down: [] as Row[] };
  for (const r of recent) {
    const b = new Chess();
    let q = false, up = false, down = false;
    for (const s of r.sans) {
      if (!replayMove(b, s)) break;
      if (!q && b.board().flat().filter((p) => p?.type === "q").length === 0) q = true;
      if (b.moveNumber() >= 25 && (!up || !down)) {
        const diff = material(b, r.me) - material(b, r.me === "w" ? "b" : "w");
        if (diff >= 300) up = true;
        if (diff <= -300) down = true;
      }
      if (q && up && down) break;
    }
    if (q) cats.queenless.push(r);
    if (up) cats.up.push(r);
    if (down) cats.down.push(r);
  }
  const cat = (fn: (r: Row) => boolean) => agg(recent.filter(fn));
  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    const key = `${r.me}|${r.openingId ?? r.openingName}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const openings = [...groups.entries()]
    .map(([key, rs]) => ({ id: rs[0].openingId, name: rs[0].openingName, color: key[0] as "w" | "b", a: agg(rs) }))
    .filter((o) => o.a.n >= 8).sort((a, b) => b.a.n - a.a.n);
  const months = new Map<string, number>();
  for (const r of rows) months.set(new Date(r.g.endTime * 1000).toISOString().slice(0, 7), r.myRating);
  const accs = recent.filter((r) => r.acc != null).map((r) => r.acc as number);
  return {
    total: agg(rows), white: agg(rows.filter((r) => r.me === "w")), black: agg(rows.filter((r) => r.me === "b")),
    recent: agg(recent), recentWhite: agg(recent.filter((r) => r.me === "w")), recentBlack: agg(recent.filter((r) => r.me === "b")),
    from: rows[0]?.g.endTime ?? 0, to: rows[rows.length - 1]?.g.endTime ?? 0,
    terminations: [...term.entries()].sort((a, b) => b[1] - a[1]),
    winTerminations: [...wterm.entries()].sort((a, b) => b[1] - a[1]),
    medianSecMove: median(times), medianClockLeftMin: median(finals) / 60,
    checkmateLosses: recent.filter((r) => r.result === "checkmated").length,
    lossesRecent: recent.filter((r) => r.score === 0).length,
    queenless: agg(cats.queenless), upPiece: agg(cats.up), downPiece: agg(cats.down),
    castled: cat((r) => r.sans.some((s, i) => (r.me === "w" ? i % 2 === 0 : i % 2 === 1) && s.startsWith("O-O"))),
    notCastled: cat((r) => !r.sans.some((s, i) => (r.me === "w" ? i % 2 === 0 : i % 2 === 1) && s.startsWith("O-O"))),
    openings, ratingByMonth: [...months.entries()],
    accuracy: accs.length ? accs.reduce((a, c) => a + c, 0) / accs.length : null, accuracyN: accs.length,
  };
}
export interface CoachStep {
  id: string; titleKey: MsgKey; whyKey: MsgKey; vars: Record<string, string | number>;
  critKey: MsgKey; target: "play" | "learn" | "puzzles"; openingId?: string; priority: number;
}
export function coachSteps(a: Analysis): CoachStep[] {
  const steps: CoachStep[] = [];
  const mateShare = a.lossesRecent ? a.checkmateLosses / a.lossesRecent : 0;
  steps.push({ id: "antiblunder", titleKey: "coachAntiBlunder", whyKey: "coachAntiBlunderWhy",
    vars: { n: a.checkmateLosses, d: a.lossesRecent, s: a.medianSecMove.toFixed(1) },
    critKey: "critBlunder", target: "play", priority: 50 + mateShare * 60 });
  const weakBlack = a.openings.filter((o) => o.color === "b" && o.a.n >= 10).sort((x, y) => x.a.pct - y.a.pct)[0];
  if (weakBlack) steps.push({ id: "black-opening", titleKey: "coachBlackE4", whyKey: "coachBlackE4Why",
    vars: { x: weakBlack.name || weakBlack.id || "", p: Math.round(weakBlack.a.pct), n: weakBlack.a.n },
    critKey: "critOpening", target: "learn", openingId: weakBlack.id ?? undefined, priority: 90 - weakBlack.a.pct });
  if (a.upPiece.n >= 10) steps.push({ id: "conversion", titleKey: "coachConversion", whyKey: "coachConversionWhy",
    vars: { p: Math.round(a.upPiece.pct), n: a.upPiece.n }, critKey: "critConversion", target: "play",
    priority: 85 - a.upPiece.pct * 0.5 });
  if (a.queenless.n >= 10) steps.push({ id: "endgame", titleKey: "coachEndgame", whyKey: "coachEndgameWhy",
    vars: { p: Math.round(a.queenless.pct), n: a.queenless.n }, critKey: "critEndgame", target: "learn",
    priority: 80 - a.queenless.pct * 0.5 });
  steps.push({ id: "white", titleKey: "coachWhite", whyKey: "coachWhiteWhy",
    vars: { p: Math.round(a.recentWhite.pct) }, critKey: "critWhite", target: "learn", priority: 30 });
  if (a.medianSecMove > 0 && a.medianSecMove < 8) steps.push({ id: "time", titleKey: "coachTime", whyKey: "coachTimeWhy",
    vars: { s: a.medianSecMove.toFixed(1), m: a.medianClockLeftMin.toFixed(1) },
    critKey: "critTime", target: "play", priority: 55 });
  return steps.sort((x, y) => y.priority - x.priority);
}
