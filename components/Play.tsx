"use client";
import { Chess } from "chess.js";
import { useEffect, useRef, useState } from "react";
import Board, { type Arrow } from "./Board";
import { bestMove, botMove, hangingPieces, reviewMove } from "@/lib/engine";
import { OPENINGS, recognise } from "@/lib/openings";
import { botDelayMs } from "@/lib/timing";
import { startFen } from "@/lib/starts";
import { fmtNum, san as lsan, t, type Lang } from "@/lib/i18n";
import type { BotGame, PersonalPuzzle } from "@/lib/storage";

export interface BotConfig { bot: string; color: "w" | "b"; level: number; openingId?: string }
interface Props {
  lang: Lang; rating: number; username?: string; initial?: BotConfig | null;
  onFinish: (g: BotGame, puzzles: PersonalPuzzle[]) => void;
  onReport: (pgn: string, color: "w" | "b") => void;
  onBack?: () => void;
}
const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
);
export default function Play({ lang, rating, username, initial, onFinish, onReport, onBack }: Props) {
  const [bot, setBot] = useState(initial?.bot ?? "level");
  const [color, setColor] = useState<"w" | "b">(initial?.color ?? "w");
  const [level, setLevel] = useState(initial?.level ?? 2);
  const [tutor, setTutor] = useState<"off" | "hints" | "guide">("guide");
  const [fen, setFen] = useState(new Chess().fen());
  const [sans, setSans] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [why, setWhy] = useState("");
  const [hintLvl, setHintLvl] = useState(0);
  const [pending, setPending] = useState<{ from: string; to: string; promotion?: string; san: string; loss: number; best: string; mate: boolean } | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  // The running game. The option fields above only apply from the next "New game".
  const [game, setGame] = useState<BotConfig>({ bot: initial?.bot ?? "level", color: initial?.color ?? "w", level: initial?.level ?? 2 });
  const tutorRef = useRef(tutor);
  tutorRef.current = tutor;
  const gameRef = useRef(new Chess());
  const timesRef = useRef<number[]>([]);
  const lastTs = useRef(Date.now());
  const savedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const genRef = useRef(0);
  const ratingFor = (l: number) => rating + (l - 2) * 150;
  const botRating = ratingFor(game.level);

  function cancelBot() {
    genRef.current++;
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    setThinking(false);
  }
  useEffect(() => () => cancelBot(), []); // eslint-disable-line
  /** Bot replies at human pace: 2.8–4.2s, with a thinking indicator. */
  function scheduleBot(cfg: BotConfig = game) {
    cancelBot();
    const gen = genRef.current;
    setThinking(true);
    timerRef.current = setTimeout(() => {
      if (genRef.current !== gen) return; // undone / aborted / new game: no ghost move
      timerRef.current = null;
      setThinking(false);
      botTurn(cfg);
    }, botDelayMs());
  }

  const firstMoveTip = (hist: string[], c: "w" | "b") =>
    !gameRef.current.header().FEN && hist.length === (c === "w" ? 0 : 1) ? t(lang, "bookMove", { x: lsan(lang, c === "w" ? "e4" : "e5") }) : "";
  function start(cfg: BotConfig = { bot, color, level }) {
    cancelBot(); setShowOptions(false);
    const fen0 = startFen(cfg.bot, cfg.color);
    gameRef.current = fen0 ? new Chess(fen0) : new Chess();
    setGame(cfg);
    setFen(gameRef.current.fen()); setSans([]); setOver(null); setPending(null); setHintLvl(0); setStarted(true);
    setMsg(tutorRef.current !== "off" ? firstMoveTip([], cfg.color) : ""); setWhy(t(lang, "lessonKingSafety"));
    savedRef.current = false; timesRef.current = []; lastTs.current = Date.now();
    window.scrollTo(0, 0);
    if (gameRef.current.turn() !== cfg.color) scheduleBot(cfg);
  }
  useEffect(() => { if (initial) { setBot(initial.bot); setColor(initial.color); setLevel(initial.level); start(initial); } }, [initial]); // eslint-disable-line

  /** Record the finished game once, with a puzzle for every big mistake. */
  function save(cfg: BotConfig, result: "win" | "loss" | "draw") {
    if (savedRef.current) return;
    savedRef.current = true;
    const g = gameRef.current;
    const puzzles: PersonalPuzzle[] = [];
    let blunders = 0;
    const replay = new Chess(startFen(cfg.bot, cfg.color));
    for (const s of g.history()) {
      if (replay.turn() === cfg.color) {
        const r = reviewMove(replay, s, 2);
        if (r && r.cpl >= 220) {
          blunders++;
          puzzles.push({ id: `err-${Date.now()}-${puzzles.length}`, fen: r.fenBefore, solution: r.bestSan, theme: "hanging", createdAt: Date.now() });
        }
      }
      replay.move(s);
    }
    onFinish({ id: `bot-${Date.now()}`, bot: cfg.bot, color: cfg.color, result, pgn: g.pgn(), blunders, moveTimes: timesRef.current, createdAt: Date.now() }, puzzles);
  }
  function finishIfOver(cfg: BotConfig) {
    const g = gameRef.current;
    if (!g.isGameOver()) return false;
    cancelBot();
    const result = g.isCheckmate() ? (g.turn() === cfg.color ? "loss" : "win") : "draw";
    setOver(result === "win" ? t(lang, "youWin") : result === "loss" ? t(lang, "youLose") : t(lang, "draw"));
    setMsg(""); setWhy("");
    save(cfg, result);
    return true;
  }
  function botTurn(cfg: BotConfig) {
    const g = gameRef.current;
    if (g.isGameOver() || g.turn() === cfg.color) return;
    let mv = null;
    if (cfg.bot === "sparring") {
      const hist = g.history();
      const chosen = OPENINGS.filter((o) => !cfg.openingId || o.id === cfg.openingId);
      const cands = chosen.flatMap((o) => o.variants)
        .filter((vr) => vr.line.length > hist.length && vr.line.slice(0, hist.length).every((s, i) => s === hist[i]))
        .map((vr) => vr.line[hist.length]);
      if (cands.length) { try { mv = g.move(cands[Math.floor(Math.random() * cands.length)]); } catch { mv = null; } }
    }
    if (!mv) { const bm = botMove(g, ratingFor(cfg.level) + (cfg.bot === "antiblunder" ? 120 : 0)); if (bm) mv = g.move(bm); }
    setFen(g.fen()); setSans(g.history()); lastTs.current = Date.now();
    tutorUpdate(g.history(), cfg.color);
    finishIfOver(cfg);
  }
  function tutorUpdate(hist: string[], c = game.color) {
    setMsg(""); setWhy("");
    if (tutorRef.current === "off") return;
    const g = gameRef.current;
    const standard = !g.header().FEN;
    const rec = standard ? recognise(hist) : null;
    const hang = hangingPieces(g, c).filter((h) => h.value >= 300);
    if (hang.length && g.turn() === c) {
      setMsg(t(lang, "hanging", { piece: t(lang, `piece${hang[0].type.toUpperCase()}` as never), sq: hang[0].square }));
      setWhy(t(lang, "lessonAntiBlunder")); return;
    }
    if (firstMoveTip(hist, c)) {
      setMsg(firstMoveTip(hist, c)); setWhy(t(lang, "lessonKingSafety"));
    } else if (rec) {
      const next = rec.variant.line[hist.length];
      setMsg(`${rec.opening.name[lang]} · ${rec.variant.name[lang]}`);
      setWhy(`${rec.opening.idea[lang]} ${next && rec.matched === hist.length && g.turn() === c ? t(lang, "bookMove", { x: lsan(lang, next) }) : ""}`);
    } else if (standard && hist.length >= 6) { setMsg(t(lang, "outOfBook", { x: "—" })); setWhy(t(lang, "lessonAntiBlunder")); }
  }
  function tryMove(from: string, to: string, promotion?: string, force = false): boolean {
    const g = gameRef.current;
    if (g.turn() !== game.color || over || thinking) return false;
    const probe = new Chess(g.fen());
    let mv;
    try { mv = probe.move({ from, to, promotion }); } catch { return false; }
    if (!mv) return false;
    if (tutor === "guide" && !force) {
      const r = reviewMove(g, mv.san, 2);
      if (r && r.cpl >= 220) {
        setPending({ from, to, promotion, san: mv.san, loss: Math.round(r.cpl / 100 * 10) / 10, best: r.bestSan, mate: r.allowsMate });
        return false;
      }
    }
    timesRef.current.push((Date.now() - lastTs.current) / 1000);
    g.move(mv);
    setFen(g.fen()); setSans(g.history()); setHintLvl(0); setPending(null); setMsg(""); setWhy("");
    if (!finishIfOver(game)) scheduleBot(game);
    return true;
  }
  function undo() {
    if (!started || over) return;
    cancelBot(); // kill any pending bot reply first: no ghost moves
    const g = gameRef.current;
    // Take back until it is the player's turn again (usually a full round).
    let undone = 0;
    while (g.history().length && (g.turn() !== game.color || undone === 0)) {
      if (!g.undo()) break;
      undone++;
      if (undone >= 2) break;
    }
    setFen(g.fen()); setSans(g.history()); setPending(null); setHintLvl(0);
    lastTs.current = Date.now();
    tutorUpdate(g.history());
  }
  function abort() {
    if (!started || over) return;
    cancelBot();
    const moved = sans.length > 1;
    if (moved && !window.confirm(t(lang, "confirmResign"))) { if (gameRef.current.turn() !== game.color) scheduleBot(); return; }
    setPending(null); setMsg(""); setWhy("");
    setOver(t(lang, "youLose"));
    if (moved) save(game, "loss");
  }
  const arrows: Arrow[] = [];
  if (tutor === "guide" && started && !over && !thinking && gameRef.current.turn() === game.color && !gameRef.current.header().FEN) {
    const rec = recognise(sans);
    const next = (rec?.matched === sans.length ? rec.variant.line[sans.length] : undefined) ?? (sans.length === 0 && game.color === "w" ? "e4" : undefined);
    if (next) {
      const probe = new Chess(fen);
      try { const m = probe.move(next); if (m) arrows.push({ from: m.from, to: m.to }); } catch { /* ignore */ }
    }
  }
  function hint() {
    const g = gameRef.current;
    if (g.turn() !== game.color) return;
    const best = bestMove(g, 2);
    if (!best) return;
    const lvl = hintLvl + 1; setHintLvl(lvl);
    if (lvl === 1) setMsg(t(lang, "hintTheme", { x: best.move.captured ? t(lang, "themeHanging") : best.move.san.includes("+") ? t(lang, "themeMate") : t(lang, "idea") }));
    else if (lvl === 2) setMsg(t(lang, "hintPiece", { x: t(lang, `piece${best.move.piece.toUpperCase()}` as never) }));
    else { setMsg(t(lang, "hintMove", { x: lsan(lang, best.move.san) })); }
  }
  const last = gameRef.current.history({ verbose: true }).at(-1);
  const botLabel = game.bot === "sparring" ? t(lang, "botSparring") : game.bot === "antiblunder" ? t(lang, "botAntiBlunder")
    : game.bot === "conversion" ? t(lang, "botConversion") : game.bot === "endgame" ? t(lang, "botEndgame") : t(lang, "botLevel");
  // Games from a set position may start with Black to move.
  const blackFirst = started && !!gameRef.current.header().FEN?.includes(" b ");
  const optionsForm = (
    <div className="controls">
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
      <label>{t(lang, "level", { n: level })} ({t(lang, "ratingApprox", { n: ratingFor(level) })})
        <input type="range" min={1} max={4} value={level} onChange={(e) => setLevel(+e.target.value)} /></label>
      <label>{t(lang, "tutor")}
        <select value={tutor} onChange={(e) => setTutor(e.target.value as never)}>
          <option value="off">{t(lang, "tutorOff")}</option>
          <option value="hints">{t(lang, "tutorHints")}</option>
          <option value="guide">{t(lang, "tutorGuide")}</option>
        </select></label>
      <button className="primary" onClick={() => { setShowOptions(false); start(); }}>{t(lang, "newGame")}</button>
    </div>
  );
  const back = initial && onBack && (
    <div className="back-bar"><button className="back-btn" onClick={onBack}>← {t(lang, "back")}</button></div>
  );
  if (!started) return (
    <section>
      {back}
      <h1 className="screen-title">{t(lang, "tabPlay")}</h1>
      <div className="card">{optionsForm}</div>
    </section>
  );
  return (
    <section className="game-screen">
      {back}
      <div className="player-bar">
        <div className="avatar" aria-hidden="true">♞</div>
        <div>
          <div className="who">{botLabel}</div>
          <div className="sub">{t(lang, "ratingApprox", { n: botRating })} · {game.color === "w" ? t(lang, "black") : t(lang, "white")}</div>
        </div>
        {thinking && (
          <span className="thinking" aria-live="polite">{t(lang, "botThinking")}
            <span className="dots"><i /><i /><i /></span></span>
        )}
      </div>
      <Board lang={lang} fen={fen} orientation={game.color} interactive={started && !over && !thinking} playerColor={game.color}
        onMove={(f, to, pr) => tryMove(f, to, pr)} arrows={arrows}
        lastMove={last ? { from: last.from, to: last.to } : null} />
      <div className="player-bar">
        <div className="avatar me" aria-hidden="true">♟</div>
        <div>
          <div className="who">{username || t(lang, "you")}</div>
          <div className="sub">{rating} · {game.color === "w" ? t(lang, "white") : t(lang, "black")}</div>
        </div>
      </div>
      <div className="game-tutor">
        <div className="tutor-box" aria-live="polite">
          <strong>{over ?? (!thinking && gameRef.current.turn() === game.color ? t(lang, "yourMove") : t(lang, "botThinking"))}</strong>
          {msg && <span> {msg}</span>}
          {why && <details><summary>{t(lang, "why")}</summary><p>{why}</p></details>}
        </div>
      </div>
      {over ? (
        <div className="command-bar over-bar">
          <button onClick={() => setShowOptions(true)}>
            <Icon d="M4 7h16M4 12h16M4 17h16" />{t(lang, "options")}</button>
          <button className="primary" onClick={() => onReport(gameRef.current.pgn(), game.color)}>{t(lang, "report")}</button>
          <button className="primary" onClick={() => start(game)}>{t(lang, "newGame")}</button>
        </div>
      ) : (
      <div className="command-bar">
        <button onClick={() => setShowOptions(true)}>
          <Icon d="M4 7h16M4 12h16M4 17h16" />{t(lang, "options")}</button>
        <button onClick={abort}>
          <Icon d="M5 21V4m0 1h11l-2.5 3.5L16 12H5" />{t(lang, "abort")}</button>
        <button onClick={hint} disabled={thinking}>
          <Icon d="M9 18h6M10 21h4M12 3a6 6 0 0 1 3.5 10.9c-.7.5-1 1.2-1 2.1h-5c0-.9-.3-1.6-1-2.1A6 6 0 0 1 12 3z" />
          {t(lang, "hint")}{hintLvl ? ` ${hintLvl}/3` : ""}</button>
        <button onClick={undo} disabled={sans.length === 0}>
          <Icon d="M9 14 4 9l5-5M4 9h9a7 7 0 0 1 0 14h-3" />{t(lang, "undo")}</button>
      </div>
      )}
      <div className="movelist">{sans.map((s, i) => { const p = i + (blackFirst ? 1 : 0); return <span key={i}>{p % 2 === 0 ? `${p / 2 + 1}. ` : i === 0 ? "1… " : ""}{lsan(lang, s)} </span>; })}</div>
      {showOptions && (
        <div className="sheet-backdrop" onClick={() => setShowOptions(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="row spread"><h2>{t(lang, "options")}</h2>
              <button onClick={() => setShowOptions(false)}>{t(lang, "close")}</button></div>
            {optionsForm}
          </div>
        </div>
      )}
      {pending && (
        <div className="sheet-backdrop" onClick={() => setPending(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <p className="mistake">❌ {pending.mate ? t(lang, "allowsMate", { x: lsan(lang, pending.san) }) : t(lang, "blunderWarn", { x: lsan(lang, pending.san), p: fmtNum(lang, pending.loss, 1) })}</p>
            <p><strong>✅ {t(lang, "better", { x: lsan(lang, pending.best) })}</strong></p>
            <div className="row">
              <button className="primary" onClick={() => setPending(null)}>{t(lang, "rethink")}</button>
              <button onClick={() => tryMove(pending.from, pending.to, pending.promotion, true)}>{t(lang, "playAnyway")}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
