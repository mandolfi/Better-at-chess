export interface Mastery { seen: number; correct: number; wrong: number; due: number; level: number }
export interface PersonalPuzzle { id: string; fen: string; solution: string; theme: string; createdAt: number }
export interface BotGame { id: string; bot: string; color: "w" | "b"; result: string; pgn: string; blunders: number; moveTimes: number[]; createdAt: number }
export interface Progress {
  username: string; lang: string; puzzleRating: number; puzzlesSolved: number; puzzlesTried: number;
  mastery: Record<string, Mastery>; personalPuzzles: PersonalPuzzle[]; botGames: BotGame[];
  completedSteps: string[]; lessonsDone: string[];
}
export const EMPTY: Progress = {
  username: "", lang: "en", puzzleRating: 800, puzzlesSolved: 0, puzzlesTried: 0,
  mastery: {}, personalPuzzles: [], botGames: [], completedSteps: [], lessonsDone: [],
};
const KEY = "better-at-chess-v1";
export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...EMPTY };
    return { ...EMPTY, ...JSON.parse(raw) };
  } catch { return { ...EMPTY }; }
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
