"use client";
import { useEffect, useRef, useState } from "react";
import { addGame, diagnoseSteps, pendingGames } from "@/lib/diagnosis";
import type { Row } from "@/lib/analysis";
import type { Progress } from "@/lib/storage";

/** Diagnoses new games in small slices, saving after each, so it can stop and resume. */
export function useDiagnosis(rows: Row[], user: string, progress: Progress | null, paused: boolean, update: (fn: (p: Progress) => Progress) => void) {
  const [state, setState] = useState<{ done: number; total: number } | null>(null);
  const saved = useRef(progress);
  saved.current = progress;
  const loaded = !!progress;
  useEffect(() => {
    if (paused || !loaded || !user || !rows.length) return;
    const stored = saved.current!.diagnosis;
    const queue = pendingGames(rows, stored.user === user ? stored.games.map((g) => g.id) : []);
    // A different username starts from nothing.
    if (stored.user !== user) update((p) => ({ ...p, diagnosis: { user, errors: [], games: [] }, cards: {} }));
    let timer: ReturnType<typeof setTimeout>, i = 0, steps: ReturnType<typeof diagnoseSteps> | null = null;
    const run = () => {
      const row = queue[i];
      steps ??= diagnoseSteps(row);
      const t0 = performance.now();
      let step = steps.next();
      while (!step.done && performance.now() - t0 < 40) step = steps.next();
      if (step.done) {
        const found = step.value;
        update((p) => ({ ...p, diagnosis: addGame(p.diagnosis, { id: row.g.uuid, at: row.g.endTime, score: row.score }, found) }));
        steps = null; i++;
        setState(i < queue.length ? { done: i, total: queue.length } : null);
      }
      if (i < queue.length) timer = setTimeout(run, 16);
    };
    setState(queue.length ? { done: 0, total: queue.length } : null);
    if (queue.length) timer = setTimeout(run, 300);
    return () => clearTimeout(timer);
  }, [rows, user, paused, loaded, update]);
  return state;
}
