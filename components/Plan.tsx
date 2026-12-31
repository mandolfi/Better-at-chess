"use client";
import { Chess } from "chess.js";
import { useEffect, useRef, useState } from "react";
import Board from "./Board";
import { BLUNDER, trend, weaknesses, type ErrorKind, type ErrorRec } from "@/lib/diagnosis";
import { todayCards } from "@/lib/training";
import { reviewMove } from "@/lib/engine";
import { fmtNum, san as lsan, t, type Lang, type MsgKey } from "@/lib/i18n";
import type { Progress } from "@/lib/storage";
import type { BotConfig } from "./Play";

const key = (prefix: "k" | "r", kind: ErrorKind) => `${prefix}_${kind.replace("-", "_")}` as MsgKey;
const BOT: Record<ErrorKind, BotConfig["bot"]> = { mated: "antiblunder", fork: "antiblunder", "gave-piece": "antiblunder", "missed-win": "conversion", "missed-mate": "level", other: "level" };

interface Props {
  lang: Lang; rating: number; progress: Progress; reading: { done: number; total: number } | null;
  onAnswer: (id: string, right: boolean) => void;
  onGoal: (goal: number) => void;
  onBot: (bot: BotConfig["bot"]) => void;
}
/** The path from today's rating to the goal, built from the user's own mistakes. */
export default function Plan({ lang, rating, progress, reading, onAnswer, onGoal, onBot }: Props) {
  const { errors, games } = progress.diagnosis;
  const weak = weaknesses(errors, games).slice(0, 3);
  const due = todayCards(errors, progress.cards, weak, Date.now());
  const [deck, setDeck] = useState<ErrorRec[] | null>(null);
  const [i, setI] = useState(0);
  const [answer, setAnswer] = useState<{ right: boolean; fen: string; from: string; to: string } | null>(null);
  const card = deck?.[i];
  // Bring the whole exercise on screen.
  const exercise = useRef<HTMLDivElement>(null);
  useEffect(() => { exercise.current?.scrollIntoView(); }, [card?.id]);

  function move(from: string, to: string, promotion?: string): boolean {
    if (!card || answer) return false;
    const b = new Chess(card.fen);
    let mv;
    try { mv = b.move({ from, to, promotion }); } catch { return false; }
    const review = reviewMove(new Chess(card.fen), mv.san, 2);
    const right = mv.san === card.best || (!!review && review.cpl < 100 && review.cpl < BLUNDER);
    setAnswer({ right, fen: b.fen(), from, to });
    onAnswer(card.id, right);
    return true;
  }
  if (deck && card) {
    const turn = new Chess(card.fen).turn();
    return (
      <div className="card coach-now exercise" ref={exercise}>
        <div className="row spread"><strong>{t(lang, key("k", card.kind))}</strong>
          <span className="muted">{t(lang, "cardCount", { i: i + 1, n: deck.length })}</span></div>
        <p>{t(lang, "cardAsk", { x: lsan(lang, card.played) })}</p>
        <Board lang={lang} fen={answer?.fen ?? card.fen} orientation={turn} interactive={!answer} playerColor={turn}
          lastMove={answer ? { from: answer.from, to: answer.to } : null} onMove={move} />
        <p className="feedback-line" role="status">{answer ? (answer.right ? t(lang, "cardRight") : t(lang, "cardWrong", { x: lsan(lang, card.best) })) : ""}</p>
        <div className="row spread">
          <button onClick={() => setDeck(null)}>{t(lang, "close")}</button>
          <button className="primary" disabled={!answer}
            onClick={() => { setAnswer(null); if (i + 1 < deck.length) setI(i + 1); else setDeck(null); }}>{t(lang, "next")}</button>
        </div>
      </div>
    );
  }
  const goal = progress.goal;
  const top = weak[0];
  return (
    <div className="card coach-now">
      <h2>🎯 {t(lang, "roadTitle", { n: goal })}</h2>
      <p className="big">{fmtNum(lang, rating)} → {fmtNum(lang, goal)}</p>
      <div className="bar"><div style={{ width: `${Math.min(100, (rating / goal) * 100)}%` }} /></div>
      <p className="muted">{rating >= goal ? t(lang, "reached") : t(lang, "toGo", { n: goal - rating })}</p>
      {reading && <p role="status">{t(lang, "reading", { d: reading.done, n: reading.total })}</p>}
      {!top && !reading && <p>{t(lang, games.length ? "noMistakes" : "noRapid")}</p>}
      {top && (
        <>
          <h2>{t(lang, "today20")}</h2>
          <details className="step"><summary>1 · {t(lang, "stepRule")}: {t(lang, key("k", top.kind))}</summary><p>{t(lang, key("r", top.kind))}</p></details>
          <button className="primary wide" disabled={!due.length} onClick={() => { setDeck(due); setI(0); setAnswer(null); }}>2 · {t(lang, "stepCards", { n: due.length })}</button>
          {!due.length && <p className="muted">{t(lang, "cardsNone")}</p>}
          <button className="wide" onClick={() => onBot(BOT[top.kind])}>3 · {t(lang, "stepBot")}</button>
          <h2>{t(lang, "weakTitle")}</h2>
          {weak.map((w, n) => {
            const tr = trend(errors, games, w.kind);
            return (
              <details key={w.kind} className="variant-row">
                <summary>{n + 1}. {t(lang, key("k", w.kind))}</summary>
                <p>{t(lang, "weakLine", { n: w.count, p: fmtNum(lang, w.cost, w.cost % 1 ? 1 : 0) })}</p>
                <p>{t(lang, key("r", w.kind))}</p>
                <p>{tr ? t(lang, "trendNow", { now: fmtNum(lang, tr.now, 1), before: fmtNum(lang, tr.before, 1) }) : t(lang, "trendEarly")}</p>
              </details>
            );
          })}
        </>
      )}
      <details><summary>{t(lang, "goalLabel")}</summary>
        <select value={goal} aria-label={t(lang, "goalLabel")} onChange={(e) => onGoal(+e.target.value)}>
          {[...new Set([goal, 900, 1000, 1100, 1200, 1400, 1600])].sort((a, b) => a - b).map((g) => <option key={g} value={g}>{g}</option>)}
        </select></details>
    </div>
  );
}
