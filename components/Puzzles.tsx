"use client";
import { Chess } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";
import Board from "./Board";
import { PUZZLES, THEMES, type Puzzle } from "@/lib/puzzles";
import { san as lsan, t, fmtNum, type Lang } from "@/lib/i18n";
import type { PersonalPuzzle } from "@/lib/storage";

interface Props {
  lang: Lang; daily: { title: string; fen: string; pgn: string; url: string } | null;
  personal: PersonalPuzzle[]; puzzleRating: number;
  onResult: (solved: boolean, puzzleRating: number) => void;
  retry?: { fen: string; solution: string } | null;
  onBack?: () => void;
}
const themeKey = (th: string) => (th === "backrank" ? "themeBackRank" : `theme${th[0].toUpperCase()}${th.slice(1)}`) as never;
export default function Puzzles({ lang, daily, personal, puzzleRating, onResult, retry, onBack }: Props) {
  const [theme, setTheme] = useState<string>("all");
  const [idx, setIdx] = useState(0);
  const [fen, setFen] = useState<string | null>(null);
  const [ply, setPly] = useState(0);
  const [status, setStatus] = useState("");
  const [showSol, setShowSol] = useState(false);
  const gameRef = useRef(new Chess());
  const replyRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rated = useRef(new Set<string>()); // only the first try of each puzzle changes the rating
  const dailyPuzzle: Puzzle | null = useMemo(() => {
    if (!daily) return null;
    try {
      const c = new Chess(daily.fen);
      const moves = daily.pgn.replace(/\[[^\]]*\]|\{[^}]*\}/g, "").replace(/\d+\.(\.\.)?/g, "").trim().split(/\s+/).filter((s) => s && !/^(1-0|0-1|1\/2)/.test(s));
      return { id: "daily", fen: daily.fen, solution: moves, theme: "mate", rating: 1200, title: { en: daily.title, it: daily.title, de: daily.title } };
    } catch { return null; }
  }, [daily]);
  const pool: Puzzle[] = useMemo(() => {
    const personalP: Puzzle[] = personal.map((p) => ({
      id: p.id, fen: p.fen, solution: [p.solution], theme: p.theme, rating: 900,
      title: { en: t("en", "yourErrors"), it: t("it", "yourErrors"), de: t("de", "yourErrors") },
    }));
    const retryP: Puzzle[] = retry ? [{ id: "retry", fen: retry.fen, solution: [retry.solution], theme: "hanging", rating: 900,
      title: { en: t("en", "retryErrors"), it: t("it", "retryErrors"), de: t("de", "retryErrors") } }] : [];
    const all = [...retryP, ...(dailyPuzzle ? [dailyPuzzle] : []), ...personalP, ...PUZZLES];
    return theme === "all" ? all : all.filter((p) => p.theme === theme);
  }, [theme, dailyPuzzle, personal, retry]);
  const puzzle = pool[idx % Math.max(1, pool.length)];
  const stopReply = () => { if (replyRef.current) clearTimeout(replyRef.current); replyRef.current = null; };
  useEffect(() => stopReply, []);
  function rate(solved: boolean, p: Puzzle) {
    if (rated.current.has(p.id)) return;
    rated.current.add(p.id); onResult(solved, p.rating);
  }
  function load(p: Puzzle) {
    stopReply();
    gameRef.current = new Chess(p.fen);
    setFen(p.fen); setPly(0); setStatus(""); setShowSol(false);
  }
  if (!puzzle) return <p className="card">{t(lang, "noGamesYet")}</p>;
  const curFen = fen ?? puzzle.fen;
  const turnColor = new Chess(puzzle.fen).turn();
  function tryMove(from: string, to: string): boolean {
    const g = gameRef.current;
    if (g.fen() !== curFen) { gameRef.current = new Chess(curFen); }
    const probe = new Chess(gameRef.current.fen());
    let mv; try { mv = probe.move({ from, to, promotion: "q" }); } catch { return false; }
    if (!mv) return false;
    const expected = puzzle.solution[ply];
    const ok = mv.san === expected || (expected?.endsWith("#") && mv.san.endsWith("#"));
    if (!ok) {
      setStatus(t(lang, "tryAgain"));
      rate(false, puzzle);
      return false;
    }
    gameRef.current.move(mv);
    const nextPly = ply + 1;
    setFen(gameRef.current.fen()); setPly(nextPly);
    if (nextPly >= puzzle.solution.length || gameRef.current.isCheckmate()) {
      setStatus(t(lang, "solved"));
      rate(true, puzzle);
    } else {
      replyRef.current = setTimeout(() => {
        try { gameRef.current.move(puzzle.solution[nextPly]); } catch { /* end */ }
        setFen(gameRef.current.fen()); setPly(nextPly + 1);
        if (nextPly + 1 >= puzzle.solution.length) { setStatus(t(lang, "solved")); rate(true, puzzle); }
      }, 450);
    }
    return true;
  }
  return (
    <section className="card">
      {retry && onBack && (
        <div className="row"><button className="back-btn" onClick={onBack}>← {t(lang, "back")}</button></div>
      )}
      <div className="row spread">
        <h2>{t(lang, "puzzles")}</h2>
        <span>{t(lang, "puzzleRating")}: <strong>{fmtNum(lang, puzzleRating)}</strong></span>
      </div>
      <label className="theme-pick"><span className="sr">{t(lang, "theme")}</span>
        <select value={theme} onChange={(e) => { stopReply(); setTheme(e.target.value); setIdx(0); setFen(null); setStatus(""); setShowSol(false); }}>
          <option value="all">{t(lang, "byTheme")}</option>
          {THEMES.map((th) => <option key={th} value={th}>{t(lang, themeKey(th))}</option>)}
        </select></label>
      <p className="puzzle-title"><strong>{puzzle.id === "daily" ? `${t(lang, "dailyPuzzle")}: ` : ""}{puzzle.title[lang]}</strong>
        {" · "}{t(lang, themeKey(puzzle.theme))} · ≈{fmtNum(lang, puzzle.rating)}
        {" · "}{t(lang, "yourTurnPuzzle", { color: turnColor === "w" ? t(lang, "white") : t(lang, "black") })}</p>
      <Board lang={lang} fen={curFen} orientation={turnColor} interactive onMove={(f, to) => tryMove(f, to)} playerColor={turnColor} />
      <p className="status-line" aria-live="polite">{status}</p>
      <div className="row">
        <button onClick={() => load(puzzle)}>{t(lang, "tryAgain")}</button>
        <button onClick={() => setShowSol(!showSol)}>{t(lang, "showSolution")}</button>
        <button className="primary" onClick={() => { const n = (idx + 1) % pool.length; setIdx(n); load(pool[n]); }}>{t(lang, "next")}</button>
      </div>
      {showSol && <p>{t(lang, "solutionLine", { x: puzzle.solution.map((s) => lsan(lang, s)).join(" ") })}</p>}
      {daily && <details><summary>{t(lang, "dailyFrom")}</summary><p><a href={daily.url} target="_blank" rel="noreferrer">{daily.title}</a></p></details>}
    </section>
  );
}
