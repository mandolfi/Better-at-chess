"use client";
import { Chess } from "chess.js";
import { useEffect, useMemo, useState } from "react";
import Board from "./Board";
import { accuracyFromCpl, reviewMove, type MoveReview } from "@/lib/engine";
import { recognise } from "@/lib/openings";
import { san as lsan, t, fmtNum, type Lang } from "@/lib/i18n";

interface Props {
  lang: Lang; pgn?: string; sansIn?: string[]; clocksIn?: number[]; color: "w" | "b"; title: string;
  onRetry: (fen: string, solution: string) => void; onClose: () => void;
}
export default function Report({ lang, pgn = "", sansIn, clocksIn, color, title, onRetry, onClose }: Props) {
  const sans = useMemo(() => { if (sansIn?.length) return sansIn; try { const c = new Chess(); c.loadPgn(pgn); return c.history(); } catch { return []; } }, [pgn, sansIn]);
  const clocks = useMemo(() => {
    if (clocksIn?.length) return clocksIn;
    const out: number[] = [];
    for (const m of pgn.matchAll(/\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/g)) out.push(+m[1] * 3600 + +m[2] * 60 + +m[3]);
    return out;
  }, [pgn, clocksIn]);
  const [reviews, setReviews] = useState<MoveReview[]>([]);
  const [progress, setProgress] = useState(0);
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const out: MoveReview[] = [];
    const b = new Chess();
    let i = 0;
    const step = () => {
      const t0 = performance.now();
      while (i < sans.length && performance.now() - t0 < 40) {
        if (b.turn() === color) { const r = reviewMove(b, sans[i], 2); if (r) out.push(r); }
        try { b.move(sans[i]); } catch { break; }
        i++;
      }
      if (cancelled) return;
      setReviews([...out]); setProgress(sans.length ? Math.round((i / sans.length) * 100) : 100);
      if (i < sans.length) setTimeout(step, 0);
    };
    step();
    return () => { cancelled = true; };
  }, [sans, color]);
  const fenAt = useMemo(() => {
    const b = new Chess();
    for (let i = 0; i < idx && i < sans.length; i++) { try { b.move(sans[i]); } catch { break; } }
    return b.fen();
  }, [idx, sans]);
  const cur = reviews.find((r) => r.ply === idx - 1);
  const acc = accuracyFromCpl(reviews.map((r) => r.cpl));
  const turning = [...reviews].sort((a, b) => b.cpl - a.cpl).slice(0, 3);
  const rec = recognise(sans);
  const deviation = rec && rec.matched < Math.min(sans.length, rec.variant.line.length) ? Math.floor(rec.matched / 2) + 1 : null;
  const phaseBlunders = (ph: string) => reviews.filter((r) => r.phase === ph && r.cpl >= 220).length;
  const lessons: string[] = [];
  if (phaseBlunders("middlegame") >= phaseBlunders("opening") && phaseBlunders("middlegame") > 0) lessons.push(t(lang, "lessonAntiBlunder"));
  if (phaseBlunders("endgame") > 0) lessons.push(t(lang, "lessonEndgame"));
  if (deviation) lessons.push(t(lang, "openingDeviation", { n: deviation }));
  if (lessons.length < 3) lessons.push(t(lang, "lessonKingSafety"));
  if (lessons.length < 3) lessons.push(t(lang, "lessonConversion"));
  const evals = reviews.map((r) => r.evalAfter);
  const points = evals.map((e, i) => `${(i / Math.max(1, evals.length - 1)) * 100},${50 - Math.max(-600, Math.min(600, e)) / 14}`).join(" ");
  const clsKey = (c: string) => (`cls${c[0].toUpperCase()}${c.slice(1)}`) as never;
  const timeUsed = (ply: number) => {
    if (!clocks.length) return null;
    const mine = clocks.filter((_, i) => (color === "w" ? i % 2 === 0 : i % 2 === 1));
    const k = Math.floor(ply / 2);
    if (mine[k] == null) return null;
    return Math.max(0, (k === 0 ? 600 : mine[k - 1]) - mine[k]);
  };
  return (
    <section className="card">
      <div className="row spread"><h2>{t(lang, "report")}: {title}</h2><button onClick={onClose}>{t(lang, "close")}</button></div>
      {progress < 100 && <p>{t(lang, "analysing", { p: progress })}</p>}
      <div className="stats-row">
        <div><strong>{fmtNum(lang, acc)}%</strong><span>{t(lang, "accuracy")}</span></div>
        <div><strong>{reviews.filter((r) => r.cls === "blunder").length}</strong><span>{t(lang, "clsBlunder")}</span></div>
        <div><strong>{reviews.filter((r) => r.cls === "mistake").length}</strong><span>{t(lang, "clsMistake")}</span></div>
        <div><strong>{rec ? rec.opening.name[lang] : "—"}</strong><span>{t(lang, "openings")}</span></div>
      </div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="eval-graph" aria-label={t(lang, "evalGraph")}>
        <line x1="0" y1="50" x2="100" y2="50" stroke="#888" strokeWidth="0.5" />
        {points && <polyline points={points} fill="none" stroke="#81b64c" strokeWidth="1.6" />}
      </svg>
      <Board fen={fenAt} orientation={color} />
      <div className="row">
        <button onClick={() => setIdx(0)}>⏮</button>
        <button onClick={() => setIdx(Math.max(0, idx - 1))}>{t(lang, "prev")}</button>
        <span>{idx}/{sans.length}{idx > 0 ? ` · ${lsan(lang, sans[idx - 1])}` : ""}</span>
        <button onClick={() => setIdx(Math.min(sans.length, idx + 1))}>{t(lang, "next")}</button>
        <button onClick={() => setIdx(sans.length)}>⏭</button>
      </div>
      {cur && (
        <p className={`cls cls-${cur.cls}`}>
          {lsan(lang, cur.san)} · {t(lang, clsKey(cur.cls))}
          {cur.cls !== "best" && <> · {t(lang, "bestAlt", { x: lsan(lang, cur.bestSan) })}</>}
          {timeUsed(cur.ply) != null && <> · {t(lang, "moveTime", { s: fmtNum(lang, timeUsed(cur.ply)!, 0) })}</>}
        </p>
      )}
      <details><summary>{t(lang, "turningPoints")}</summary>
        <ul>{turning.map((r) => (
          <li key={r.ply}>
            <button className="link" onClick={() => setIdx(r.ply + 1)}>
              {Math.floor(r.ply / 2) + 1}. {lsan(lang, r.san)} ({t(lang, clsKey(r.cls))}) → {lsan(lang, r.bestSan)}
            </button>
            {" "}<button className="link" onClick={() => onRetry(r.fenBefore, r.bestSan)}>{t(lang, "retryErrors")}</button>
          </li>))}</ul>
      </details>
      <details open><summary>{t(lang, "lessons")}</summary>
        <ol>{lessons.slice(0, 3).map((l, i) => <li key={i}>{l}</li>)}</ol>
      </details>
      <details><summary>{t(lang, "details")}</summary>
        <div className="movelist">
          {sans.map((s, i) => {
            const r = reviews.find((x) => x.ply === i);
            return <button key={i} className={`move-chip ${r ? `cls-${r.cls}` : ""}`} onClick={() => setIdx(i + 1)}>
              {i % 2 === 0 ? `${i / 2 + 1}. ` : ""}{lsan(lang, s)}</button>;
          })}
        </div>
      </details>
    </section>
  );
}
