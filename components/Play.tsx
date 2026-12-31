"use client";
import { Chess } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";
import Board, { type Arrow } from "./Board";
import { bestMove, botMove, hangingPieces, reviewMove } from "@/lib/engine";
import { OPENINGS, recognise } from "@/lib/openings";
import { san as lsan, t, type Lang } from "@/lib/i18n";
import type { BotGame, PersonalPuzzle } from "@/lib/storage";

export interface BotConfig { bot: string; color: "w" | "b"; level: number; openingId?: string }
interface Props {
  lang: Lang; rating: number; initial?: BotConfig | null;
  onFinish: (g: BotGame, puzzles: PersonalPuzzle[]) => void;
  onReport: (pgn: string, color: "w" | "b") => void;
}
const STARTS: Record<string, string> = {
  conversion: "r1bq1rk1/pp2ppbp/2np1np1/8/3NP3/2N1BP2/PPP3PP/R2QKB1R w KQ - 0 1",
  endgame: "8/5pk1/6p1/8/8/6P1/5PK1/3R4 w - - 0 1",
};
export default function Play({ lang, rating, initial, onFinish, onReport }: Props) {
  const [bot, setBot] = useState(initial?.bot ?? "level");
  const [color, setColor] = useState<"w" | "b">(initial?.color ?? "w");
  const [level, setLevel] = useState(initial?.level ?? 2);
  const [tutor, setTutor] = useState<"off" | "hints" | "guide">("guide");
  const [fen, setFen] = useState(new Chess().fen());
  const [sans, setSans] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [why, setWhy] = useState("");
  const [hintLvl, setHintLvl] = useState(0);
  const [pending, setPending] = useState<{ from: string; to: string; san: string; loss: number } | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const gameRef = useRef(new Chess());
  const timesRef = useRef<number[]>([]);
  const lastTs = useRef(Date.now());
  const savedRef = useRef(false);
  const botRating = rating + (level - 2) * 150;
  const opening = useMemo(() => recognise(sans), [sans]);

  function start(cfg?: BotConfig) {
    const b = cfg?.bot ?? bot, c = cfg?.color ?? color;
    const startFen = STARTS[b];
    gameRef.current = startFen ? new Chess(startFen) : new Chess();
    setFen(gameRef.current.fen()); setSans([]); setOver(null); setPending(null);
    setMsg(tutor !== "off" ? t(lang, "bookMove", { x: lsan(lang, c === "w" ? "e4" : "e5") }) : ""); setWhy(t(lang, "lessonKingSafety")); setHintLvl(0); setStarted(true); savedRef.current = false;
    timesRef.current = []; lastTs.current = Date.now();
    if (gameRef.current.turn() !== c) setTimeout(() => botTurn(b, c), 450);
  }
  useEffect(() => { if (initial) { setBot(initial.bot); setColor(initial.color); setLevel(initial.level); start(initial); } }, [initial]); // eslint-disable-line

  function finishIfOver() {
    const g = gameRef.current;
    if (!g.isGameOver()) return false;
    const result = g.isCheckmate() ? (g.turn() === color ? "loss" : "win") : "draw";
    setOver(result === "win" ? t(lang, "youWin") : result === "loss" ? t(lang, "youLose") : t(lang, "draw"));
    if (!savedRef.current) {
      savedRef.current = true;
      const puzzles: PersonalPuzzle[] = [];
      let blunders = 0;
      const replay = new Chess(STARTS[bot] ?? undefined);
      for (const s of g.history()) {
        if (replay.turn() === color) {
          const r = reviewMove(replay, s, 2);
          if (r && r.cpl >= 220) {
            blunders++;
            puzzles.push({ id: `err-${Date.now()}-${puzzles.length}`, fen: r.fenBefore, solution: r.bestSan, theme: "hanging", createdAt: Date.now() });
          }
        }
        replay.move(s);
      }
      onFinish({ id: `bot-${Date.now()}`, bot, color, result, pgn: g.pgn(), blunders, moveTimes: timesRef.current, createdAt: Date.now() }, puzzles);
    }
    return true;
  }
  function botTurn(b = bot, c = color) {
    const g = gameRef.current;
    if (g.isGameOver() || g.turn() === c) return;
    let mv = null;
    if (b === "sparring") {
      const hist = g.history();
      const cands = OPENINGS.flatMap((o) => o.variants)
        .filter((vr) => vr.line.length > hist.length && vr.line.slice(0, hist.length).every((s, i) => s === hist[i]))
        .map((vr) => vr.line[hist.length]);
      if (cands.length) { try { mv = g.move(cands[Math.floor(Math.random() * cands.length)]); } catch { mv = null; } }
    }
    if (!mv) { const bm = botMove(g, botRating + (b === "antiblunder" ? 120 : 0)); if (bm) mv = g.move(bm); }
    setFen(g.fen()); setSans(g.history()); lastTs.current = Date.now();
    tutorUpdate(g.history(), c);
    finishIfOver();
  }
  function tutorUpdate(hist: string[], c = color) {
    if (tutor === "off") { setMsg(""); return; }
    const g = gameRef.current;
    const rec = recognise(hist);
    const hang = hangingPieces(g, c).filter((h) => h.value >= 300);
    if (hang.length && g.turn() === c) {
      setMsg(t(lang, "hanging", { piece: t(lang, `piece${hang[0].type.toUpperCase()}` as never), sq: hang[0].square }));
      setWhy(t(lang, "lessonAntiBlunder")); return;
    }
    if (hist.length < 3) {
      setMsg(t(lang, "bookMove", { x: lsan(lang, c === "w" ? "e4" : "e5") }));
      setWhy(t(lang, "lessonKingSafety"));
    } else if (rec) {
      const next = rec.variant.line[hist.length];
      setMsg(`${rec.opening.name[lang]} · ${rec.variant.name[lang]}`);
      setWhy(`${rec.opening.idea[lang]} ${next && g.turn() === c ? t(lang, "bookMove", { x: lsan(lang, next) }) : ""}`);
    } else if (hist.length >= 6) { setMsg(t(lang, "outOfBook", { x: "—" })); setWhy(t(lang, "lessonAntiBlunder")); }
  }
  function tryMove(from: string, to: string, promotion?: string, force = false): boolean {
    const g = gameRef.current;
    if (g.turn() !== color || over) return false;
    const probe = new Chess(g.fen());
    let mv;
    try { mv = probe.move({ from, to, promotion }); } catch { return false; }
    if (!mv) return false;
    if (tutor === "guide" && !force) {
      const r = reviewMove(g, mv.san, 2);
      if (r && r.cpl >= 220) {
        setPending({ from, to, san: mv.san, loss: Math.round(r.cpl / 100 * 10) / 10 });
        return false;
      }
    }
    timesRef.current.push((Date.now() - lastTs.current) / 1000);
    g.move(mv);
    setFen(g.fen()); setSans(g.history()); setHintLvl(0); setPending(null);
    if (!finishIfOver()) setTimeout(() => botTurn(), 420);
    return true;
  }
  const arrows: Arrow[] = [];
  if (tutor === "guide" && started && !over && gameRef.current.turn() === color) {
    const rec = recognise(sans);
    const next = rec?.variant.line[sans.length] ?? (sans.length === 0 && color === "w" ? "e4" : undefined);
    if (next) {
      const probe = new Chess(fen);
      try { const m = probe.move(next); if (m) arrows.push({ from: m.from, to: m.to }); } catch { /* ignore */ }
    }
  }
  function hint() {
    const g = gameRef.current;
    const best = bestMove(g, 2);
    if (!best) return;
    const lvl = hintLvl + 1; setHintLvl(lvl);
    if (lvl === 1) setMsg(t(lang, "hintTheme", { x: best.move.captured ? t(lang, "themeHanging") : best.move.san.includes("+") ? t(lang, "themeMate") : t(lang, "idea") }));
    else if (lvl === 2) setMsg(t(lang, "hintPiece", { x: t(lang, `piece${best.move.piece.toUpperCase()}` as never) }));
    else { setMsg(t(lang, "hintMove", { x: lsan(lang, best.move.san) })); }
  }
  const last = gameRef.current.history({ verbose: true }).at(-1);
  return (
    <section>
      {!started ? <div className="card controls">
        <label>{t(lang, "playBot")}
          <select value={bot} onChange={(e) => setBot(e.target.value)}>
            <option value="level">{t(lang, "botLevel")}</option>
            <option value="sparring">{t(lang, "botSparring")}</option>
            <option value="antiblunder">{t(lang, "botAntiBlunder")}</option>
            <option value="conversion">{t(lang, "botConversion")}</option>
            <option value="endgame">{t(lang, "botEndgame")}</option>
          </select></label>
        <label>{t(lang, "yourColor")}
          <select value={color} onChange={(e) => setColor(e.target.value as "w" | "b")}>
            <option value="w">{t(lang, "white")}</option><option value="b">{t(lang, "black")}</option>
          </select></label>
        <label>{t(lang, "level", { n: level })} ({t(lang, "ratingApprox", { n: botRating })})
          <input type="range" min={1} max={4} value={level} onChange={(e) => setLevel(+e.target.value)} /></label>
        <label>{t(lang, "tutor")}
          <select value={tutor} onChange={(e) => setTutor(e.target.value as never)}>
            <option value="off">{t(lang, "tutorOff")}</option>
            <option value="hints">{t(lang, "tutorHints")}</option>
            <option value="guide">{t(lang, "tutorGuide")}</option>
          </select></label>
        <button className="primary" onClick={() => start()}>{t(lang, "newGame")}</button>
      </div> : <div className="row"><button onClick={() => setStarted(false)}>{t(lang, "newGame")}</button></div>}
      <p className="hint-line">{bot === "sparring" ? t(lang, "sparringStart", { x: opening?.opening.name[lang] ?? "…" })
        : bot === "antiblunder" ? t(lang, "antiBlunderStart") : bot === "conversion" ? t(lang, "conversionStart")
        : bot === "endgame" ? t(lang, "endgameStart") : t(lang, "levelStart")}</p>
      <div className="play-wrap">
        <Board fen={fen} orientation={color} interactive={started && !over} playerColor={color}
          onMove={(f, to, pr) => tryMove(f, to, pr)} arrows={arrows}
          lastMove={last ? { from: last.from, to: last.to } : null} />
        <div className="tutor-box" aria-live="polite">
          <strong>{over ?? (started ? (gameRef.current.turn() === color ? t(lang, "yourMove") : t(lang, "botThinking")) : t(lang, "newGame"))}</strong>
          {msg && <span> {msg}</span>}
          {why && <details><summary>{t(lang, "why")}</summary><p>{why}</p></details>}
        </div>
        <div className="row">
          <button onClick={hint} disabled={!started || !!over}>{t(lang, "hint")}{hintLvl ? ` ${hintLvl}/3` : ""}</button>
          <button onClick={() => { if (started && !over) { setOver(t(lang, "youLose")); } }} disabled={!started || !!over}>{t(lang, "resign")}</button>
          {over && <button className="primary" onClick={() => onReport(gameRef.current.pgn(), color)}>{t(lang, "report")}</button>}
        </div>
        <div className="movelist">{sans.map((s, i) => <span key={i}>{i % 2 === 0 ? `${i / 2 + 1}. ` : ""}{lsan(lang, s)} </span>)}</div>
      </div>
      {pending && (
        <div className="sheet-backdrop" onClick={() => setPending(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <p>{t(lang, "blunderWarn", { x: lsan(lang, pending.san), p: pending.loss })}</p>
            <div className="row">
              <button className="primary" onClick={() => setPending(null)}>{t(lang, "rethink")}</button>
              <button onClick={() => tryMove(pending.from, pending.to, undefined, true)}>{t(lang, "playAnyway")}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
