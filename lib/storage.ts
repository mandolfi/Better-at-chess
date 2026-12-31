import type { Diagnosis, ErrorRec, GameSummary } from "./diagnosis";
import type { Card } from "./training";
export interface Mastery { seen: number; correct: number; wrong: number; due: number; level: number }
export interface PersonalPuzzle { id: string; fen: string; solution: string; theme: string; createdAt: number }
export interface BotGame { id: string; bot: string; color: "w" | "b"; result: string; pgn: string; blunders: number; moveTimes: number[]; createdAt: number }
export interface Progress {
  username: string; lang: string; puzzleRating: number; puzzlesSolved: number; puzzlesTried: number;
  mastery: Record<string, Mastery>; personalPuzzles: PersonalPuzzle[]; botGames: BotGame[];
  completedSteps: string[]; lessonsDone: string[];
  diagnosis: Diagnosis; cards: Record<string, Card>; goal: number;
}
export const EMPTY: Progress = {
  username: "", lang: "", puzzleRating: 800, puzzlesSolved: 0, puzzlesTried: 0,
  mastery: {}, personalPuzzles: [], botGames: [], completedSteps: [], lessonsDone: [],
  diagnosis: { user: "", errors: [], games: [] }, cards: {}, goal: 1000,
};
const KEY = "better-at-chess-v1";
/** Keep only well-formed data: a bad import or old save must never break the app. */
export function sanitizeProgress(raw: unknown): Progress {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
  const list = <T,>(v: unknown, ok: (x: Record<string, unknown>) => boolean): T[] =>
    (Array.isArray(v) ? v.filter((x) => obj(x) && ok(x)) : []) as T[];
  const str = (v: unknown) => typeof v === "string";
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  const d = obj(r.diagnosis) ? r.diagnosis : {};
  const numeric = (v: unknown) => typeof v === "number" && Number.isFinite(v);
  return {
    diagnosis: {
      user: str(d.user) ? (d.user as string) : "",
      errors: list<ErrorRec>(d.errors, (x) => str(x.id) && str(x.game) && str(x.kind) && str(x.fen) && str(x.best) && str(x.played) && numeric(x.ply)).slice(-720),
      games: list<GameSummary>(d.games, (x) => str(x.id) && numeric(x.at) && numeric(x.score)).slice(-60),
    },
    cards: Object.fromEntries(Object.entries(obj(r.cards) ? r.cards : {}).filter(([, c]) => obj(c) && numeric(c.level) && numeric(c.due))) as Progress["cards"],
    goal: Math.min(3000, Math.max(100, num(r.goal, 1000))),
    username: str(r.username) ? (r.username as string) : "",
    lang: r.lang === "en" || r.lang === "it" || r.lang === "de" ? r.lang : "",
    puzzleRating: num(r.puzzleRating, EMPTY.puzzleRating),
    puzzlesSolved: num(r.puzzlesSolved, 0), puzzlesTried: num(r.puzzlesTried, 0),
    mastery: Object.fromEntries(Object.entries(obj(r.mastery) ? r.mastery : {}).filter(([, m]) => obj(m))) as Progress["mastery"],
    personalPuzzles: list<PersonalPuzzle>(r.personalPuzzles, (x) => str(x.id) && str(x.fen) && str(x.solution)),
    botGames: list<BotGame>(r.botGames, (x) => str(x.id) && str(x.pgn)),
    completedSteps: Array.isArray(r.completedSteps) ? r.completedSteps.filter(str) as string[] : [],
    lessonsDone: Array.isArray(r.lessonsDone) ? r.lessonsDone.filter(str) as string[] : [],
  };
}
export function loadProgress(): Progress {
  try { return sanitizeProgress(JSON.parse(localStorage.getItem(KEY) ?? "null")); }
  catch { return sanitizeProgress(null); }
}
export function saveProgress(p: Progress) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage full/blocked */ }
}
export function srsUpdate(m: Mastery | undefined, correct: boolean): Mastery {
  const cur = m ?? { seen: 0, correct: 0, wrong: 0, due: 0, level: 0 };
  const level = correct ? Math.min(6, cur.level + 1) : Math.max(0, cur.level - 1);
  const days = [0, 1, 2, 4, 8, 16, 32][level];
  return {
    seen: cur.seen + 1, correct: cur.correct + (correct ? 1 : 0),
    wrong: cur.wrong + (correct ? 0 : 1), level,
    due: Date.now() + days * 86400000,
  };
}
