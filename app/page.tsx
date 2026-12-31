"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Play, { type BotConfig } from "@/components/Play";
import Report from "@/components/Report";
import Learn from "@/components/Learn";
import Puzzles from "@/components/Puzzles";
import { analyse, coachSteps, toRows, type CoachStep, type Row, type Snapshot } from "@/lib/analysis";
import { coachExplanations, openingExplanation, type Explanation } from "@/lib/explain";
import Explain from "@/components/Explain";
import Plan from "@/components/Plan";
import { useDiagnosis } from "@/components/useDiagnosis";
import { schedule } from "@/lib/training";
import { reviewMove } from "@/lib/engine";
import { Chess } from "chess.js";
import { OPENINGS } from "@/lib/openings";
import { t, fmtDate, fmtNum, fmtPct, resultName, LANGS, type Lang, type MsgKey } from "@/lib/i18n";
import { loadProgress, saveProgress, sanitizeProgress, type BotGame, type PersonalPuzzle, type Progress } from "@/lib/storage";

type Tab = "home" | "analysis" | "play" | "learn" | "puzzles";
export default function Page() {
  const [lang, setLang] = useState<Lang>("en");
  const [tab, setTab] = useState<Tab>("home");
  const [username, setUsername] = useState("");
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<MsgKey | "">("");
  const [playSeen, setPlaySeen] = useState(false);
  const [shown, setShown] = useState(5);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [botCfg, setBotCfg] = useState<BotConfig | null>(null);
  const [report, setReport] = useState<{ pgn?: string; sans?: string[]; clocks?: number[]; timeControl?: string; color: "w" | "b"; title: string } | null>(null);
  const [retry, setRetry] = useState<{ fen: string; solution: string } | null>(null);
  const [initialDrill, setInitialDrill] = useState<string | null>(null);
  const [backTo, setBackTo] = useState<Tab | null>(null);
  const [phase, setPhase] = useState<{ opening: number; middlegame: number; endgame: number; n: number } | null>(null);
  const [phasePct, setPhasePct] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const p = loadProgress();
    setProgress(p);
    const own = navigator.language.slice(0, 2);
    const first = (p.lang || (LANGS.includes(own as Lang) ? own : "en")) as Lang;
    setLang(first);
    if (p.username) { setUsername(p.username); void load(p.username); }
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []); // eslint-disable-line
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { window.scrollTo(0, 0); if (tab === "play") setPlaySeen(true); }, [tab, report]);
  const update = useCallback((fn: (p: Progress) => Progress) => {
    setProgress((prev) => { const next = fn(prev ?? loadProgress()); saveProgress(next); return next; });
  }, []);
  async function load(u: string, fresh = false) {
    const name = u.trim();
    if (!name) return;
    setLoading(true); setError("");
    try {
      const r = await fetch(`/api/chesscom?username=${encodeURIComponent(name)}${fresh ? "&fresh=1" : ""}`);
      if (!r.ok) { setError(r.status === 404 ? "errNotFound" : r.status === 429 ? "errBusy" : "errNet"); return; }
      const data = (await r.json()) as Snapshot;
      setSnap(data); setPhase(null);
      update((p) => ({ ...p, username: data.username }));
    } catch { setError("errNet"); }
    finally { setLoading(false); }
  }
  const rows = useMemo(() => (snap ? toRows(snap) : []), [snap]);
  const analysis = useMemo(() => (rows.length ? analyse(rows) : null), [rows]);
  const steps = useMemo(() => (analysis ? coachSteps(analysis) : []), [analysis]);
  const rapid = (snap?.stats as Record<string, { last?: { rating: number }; best?: { rating: number }; record?: { win: number; draw: number; loss: number } }>)?.chess_rapid;
  const rating = rapid?.last?.rating ?? 800;
  const explanations = useMemo(() => (analysis ? coachExplanations(rows, analysis) : {}), [rows, analysis]);
  const openingExplanations = useMemo(() => {
    const out: Record<string, Explanation> = {};
    for (const id of ["scotch", "ruy-lopez", "four-knights", "london", "slav", "italian"]) {
      const e = openingExplanation(rows, id);
      if (e) out[id] = e;
    }
    return out;
  }, [rows]);
  function trainExplanation(exp: Explanation) {
    setBackTo(tab);
    if (exp.train.kind === "drill" && exp.train.openingId) {
      setInitialDrill(null);
      setTimeout(() => setInitialDrill(exp.train.openingId!), 0);
      setTab("learn");
    } else if (exp.train.kind === "bot") {
      setBotCfg({ bot: exp.train.bot ?? "level", color: "w", level: 2 });
      setTab("play");
    } else setTab("puzzles");
  }
  function openExample(row: Row) {
    setReport({ sans: row.sans, clocks: row.g.clocks, timeControl: row.g.timeControl, color: row.me, title: row.oppName });
  }
  const openingName = (id: string | null | undefined, fallback = "") =>
    OPENINGS.find((o) => o.id === id)?.name[lang] ?? fallback;
  const stepTitle = (s: CoachStep) => t(lang, s.titleKey,
    s.id === "black-opening" ? { ...s.vars, x: openingName(s.openingId, String(s.vars.x)) } : s.vars);
  const botName = (b: string) => t(lang, ({ sparring: "botSparring", antiblunder: "botAntiBlunder", conversion: "botConversion", endgame: "botEndgame" } as Record<string, MsgKey>)[b] ?? "botLevel");
  /** Start the exercise that trains this step. */
  function trainStep(s: CoachStep) {
    const exp = explanations[s.id];
    if (exp) return trainExplanation(exp);
    setBackTo(tab);
    if (s.target === "learn" && s.openingId) {
      setInitialDrill(null);
      setTimeout(() => setInitialDrill(s.openingId!), 0);
    } else if (s.target === "play") setBotCfg({ bot: s.id === "conversion" ? "conversion" : "antiblunder", color: "w", level: 2 });
    setTab(s.target);
  }
  /** Where you are today, next to the goal. */
  function stepNow(s: CoachStep): string {
    if (!analysis) return "";
    const pct = (a: { pct: number; n: number }) => t(lang, "openingScore", { p: fmtNum(lang, a.pct), n: a.n });
    if (s.id === "conversion") return pct(analysis.upPiece);
    if (s.id === "endgame") return pct(analysis.queenless);
    if (s.id === "white") return pct(analysis.recentWhite);
    if (s.id === "time") return t(lang, "medianSecMove", { s: fmtNum(lang, analysis.medianSecMove, 1) });
    if (s.id === "black-opening") {
      const o = analysis.openings.find((x) => x.color === "b" && x.id === (s.openingId ?? null));
      return o ? pct(o.a) : "";
    }
    return t(lang, "checkmatedLosses", { n: analysis.checkmateLosses, d: analysis.lossesRecent });
  }
  const day = new Date().toLocaleDateString("sv");
  const isDone = (kind: string) => !!progress?.completedSteps.includes(`${day}:${kind}`);
  function session(kind: "lesson" | "puzzles" | "bot" | "review") {
    update((p) => ({ ...p, completedSteps: [...new Set([...p.completedSteps.filter((x) => x.startsWith(day)), `${day}:${kind}`])] }));
    const top = steps[0];
    setBackTo("home");
    if (kind === "lesson") {
      const id = top?.openingId;
      if (id) { setInitialDrill(null); setTimeout(() => setInitialDrill(id), 0); }
      setTab("learn");
    } else if (kind === "puzzles") setTab("puzzles");
    else if (kind === "bot") {
      setBotCfg({ bot: top?.id === "conversion" ? "conversion" : top?.id === "endgame" ? "endgame" : "antiblunder", color: top?.id === "black-opening" ? "b" : "w", level: 2 });
      setTab("play");
    } else setTab("analysis");
  }
  const SESSION = [["lesson", "sessionLesson", 5], ["puzzles", "sessionPuzzles", 8], ["bot", "sessionBot", 10], ["review", "sessionReview", 2]] as const;
  // Pause while playing: the engine needs the phone for the bot.
  const reading = useDiagnosis(rows, snap?.username ?? "", progress, tab === "play", update);
  const hasPlan = !!progress?.diagnosis.errors.length && progress.diagnosis.user === snap?.username;
  const openingScores = useMemo(() => {
    const out: Record<string, { pct: number; n: number }> = {};
    for (const o of analysis?.openings ?? []) if (o.id) out[o.id] = { pct: o.a.pct, n: o.a.n };
    return out;
  }, [analysis]);

  function runPhase() {
    const recent = rows.slice(-30);
    const counts = { opening: [0, 0], middlegame: [0, 0], endgame: [0, 0] } as Record<string, [number, number]>;
    let gi = 0;
    const step = () => {
      const t0 = performance.now();
      while (gi < recent.length && performance.now() - t0 < 50) {
        const r = recent[gi++];
        const b = new Chess();
        for (const s of r.sans) {
          if (b.turn() === r.me) {
            const rev = reviewMove(b, s, 1);
            if (rev) { counts[rev.phase][1]++; if (rev.cpl >= 220) counts[rev.phase][0]++; }
          }
          try { b.move(s); } catch { break; }
        }
      }
      setPhasePct(Math.round((gi / Math.max(1, recent.length)) * 100));
      if (gi < recent.length) setTimeout(step, 0);
      else {
        setPhasePct(null);
        setPhase({
          opening: counts.opening[1] ? (counts.opening[0] / counts.opening[1]) * 100 : 0,
          middlegame: counts.middlegame[1] ? (counts.middlegame[0] / counts.middlegame[1]) * 100 : 0,
          endgame: counts.endgame[1] ? (counts.endgame[0] / counts.endgame[1]) * 100 : 0,
          n: recent.length,
        });
      }
    };
    step();
  }
  const aggLine = (a?: { n: number; w: number; d: number; l: number; pct: number }) =>
    a ? `${fmtPct(lang, a.pct)} · ${a.w}${t(lang, "wins")} ${a.d}${t(lang, "draws")} ${a.l}${t(lang, "losses")} (${fmtNum(lang, a.n)})` : "—";

  return (
    <>
      <header className="top"><div className="inner">
        <div className="brand"><span className="logo">♞</span> Better at Chess
          <select className="lang-pick" aria-label={t(lang, "language")} value={lang}
            onChange={(e) => { const l = e.target.value as Lang; setLang(l); update((p) => ({ ...p, lang: l })); }}>
            {LANGS.map((l) => <option key={l} value={l}>{l.toUpperCase()}</option>)}
          </select>
        </div>
      </div></header>

      <main className="wrap">
        {!report && tab === "home" && (
          <>
            <h1 className="screen-title">{t(lang, "tabHome")}</h1>
            <div className="user-row">
              <input type="text" value={username} placeholder={t(lang, "usernamePh")}
                aria-label={t(lang, "username")} autoCapitalize="none" autoCorrect="off"
                onChange={(e) => setUsername(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") void load(username); }} />
              <button className="primary" onClick={() => void load(username, !!snap)} disabled={loading}>
                {loading ? t(lang, "loading") : snap ? t(lang, "update") : t(lang, "analyse")}
              </button>
            </div>
            {error && <p role="alert" className="mistake">{t(lang, error)}</p>}
            {snap?.capped && <p className="muted">{t(lang, "capped", { n: fmtNum(lang, snap.games.length) })}</p>}
            {!snap && <div className="card"><p className="big">{t(lang, "tagline")}</p><p>{t(lang, "noUser")}</p>
              <details><summary>{t(lang, "details")}</summary><p>{t(lang, "chesscomNote")} {t(lang, "dataNote")}</p></details></div>}
            {snap && analysis && (
              <>
                <div className="stats-row">
                  <div><strong>{fmtNum(lang, rating)}</strong><span>{t(lang, "rapid")}</span></div>
                  <div><strong>{fmtNum(lang, rapid?.best?.rating ?? rating)}</strong><span>{t(lang, "best")}</span></div>
                  <div><strong>{fmtNum(lang, analysis.total.n)}</strong><span>{t(lang, "games")}</span></div>
                  <div><strong>{fmtPct(lang, analysis.recent.pct)}</strong><span>{t(lang, "lastGames", { n: analysis.recent.n })}</span></div>
                </div>
                <p className="muted">{t(lang, "sample", { n: fmtNum(lang, analysis.total.n), from: fmtDate(lang, analysis.from), to: fmtDate(lang, analysis.to) })}</p>
                {progress && <Plan lang={lang} rating={rating} progress={progress} reading={reading}
                  onAnswer={(id, right) => update((p) => ({ ...p, cards: { ...p.cards, [id]: schedule(p.cards[id], right, Date.now()) } }))}
                  onGoal={(goal) => update((p) => ({ ...p, goal }))}
                  onBot={(bot) => { setBackTo("home"); setBotCfg({ bot, color: "w", level: 2 }); setTab("play"); }} />}
                {!hasPlan && steps[0] && (
                  <div className="card coach-now">
                    <h2>🎯 {t(lang, "coachNow")}</h2>
                    <p className="big">{stepTitle(steps[0])}</p>
                    <button className="primary wide" onClick={() => trainStep(steps[0])}>{t(lang, "trainThis")}</button>
                    {explanations[steps[0].id]
                      ? <Explain lang={lang} exp={explanations[steps[0].id]} onExample={openExample} />
                      : <details><summary>{t(lang, "coachWhy")}</summary><p>{t(lang, steps[0].whyKey, steps[0].vars)}</p></details>}
                    <p className="muted">{t(lang, "criterion")}: {t(lang, steps[0].critKey)}<br />{t(lang, "now", { x: stepNow(steps[0]) })}</p>
                  </div>
                )}
                {!hasPlan && <details className="card"><summary>{t(lang, "todaySession")} · {t(lang, "session", { n: SESSION.filter(([k]) => isDone(k)).length })}</summary>
                  {SESSION.map(([kind, key, min]) => (
                    <button key={kind} className="session-step" onClick={() => session(kind)}>
                      <span>{isDone(kind) ? "✅" : "▶"} {t(lang, key, { n: 10 })}</span>
                      <span className="muted">{isDone(kind) ? t(lang, "doneToday") : t(lang, "minutes", { n: min })}</span>
                    </button>
                  ))}
                </details>}
                <details className="card"><summary>{t(lang, "steps")}</summary>
                  {steps.map((s, i) => (
                    <details key={s.id} className="variant-row">
                      <summary>{i + 1}. {stepTitle(s)}</summary>
                      {explanations[s.id]
                        ? <Explain lang={lang} exp={explanations[s.id]} onTrain={trainExplanation} onExample={openExample} />
                        : <p>{t(lang, s.whyKey, s.vars)}</p>}
                      <p className="muted">{t(lang, "criterion")}: {t(lang, s.critKey)}<br />{t(lang, "now", { x: stepNow(s) })}</p>
                    </details>
                  ))}
                </details>
                <details className="card"><summary>{t(lang, "settings")}</summary>
                  <p>{t(lang, "dataNote")} {t(lang, "chesscomNote")}</p>
                  <div className="row">
                    <button onClick={() => {
                      const blob = new Blob([JSON.stringify(progress, null, 2)], { type: "application/json" });
                      const a = document.createElement("a");
                      a.href = URL.createObjectURL(blob); a.download = "better-at-chess-progress.json"; a.click();
                    }}>{t(lang, "exportData")}</button>
                    <button onClick={() => fileRef.current?.click()}>{t(lang, "importData")}</button>
                    <input ref={fileRef} type="file" accept="application/json" hidden onChange={async (e) => {
                      const f = e.target.files?.[0]; if (!f) return;
                      try {
                        const data = JSON.parse(await f.text());
                        if (!data || typeof data !== "object" || !("botGames" in data || "mastery" in data)) throw new Error("shape");
                        update((p) => sanitizeProgress({ ...p, ...data }));
                        const clean = sanitizeProgress(data);
                        if (clean.lang) setLang(clean.lang as Lang);
                        if (clean.username) { setUsername(clean.username); void load(clean.username); }
                        alert(t(lang, "imported"));
                      } catch { alert(t(lang, "importBad")); }
                      e.target.value = "";
                    }} />
                  </div>
                </details>
              </>
            )}
          </>
        )}

        {!report && tab === "analysis" && (
          !analysis ? <div className="card"><p>{t(lang, "analysisEmpty")}</p>
            <button className="primary" onClick={() => setTab("home")}>{t(lang, "tabHome")}</button></div> : (
            <>
              <h1 className="screen-title">{t(lang, "tabAnalysis")}</h1>
              <div className="card">
                <h2>{t(lang, "analysis")} · {snap?.username}</h2>
                <p className="muted">{t(lang, "sample", { n: fmtNum(lang, analysis.total.n), from: fmtDate(lang, analysis.from), to: fmtDate(lang, analysis.to) })}
                  {analysis.total.n < 50 ? ` · ${t(lang, "insufficient")}` : ""}</p>
                <div className="stats-row">
                  <div><strong>{fmtPct(lang, analysis.recentWhite.pct)}</strong><span>{t(lang, "asWhite")}</span></div>
                  <div><strong>{fmtPct(lang, analysis.recentBlack.pct)}</strong><span>{t(lang, "asBlack")}</span></div>
                  <div><strong>{analysis.accuracy != null ? `${fmtNum(lang, analysis.accuracy, 1)}%` : "—"}</strong><span>{t(lang, "accuracy")} ({analysis.accuracyN})</span></div>
                </div>
                <details><summary>{t(lang, "strengths")} / {t(lang, "weaknesses")}</summary>
                  <ul>
                    <li>{t(lang, "asWhite")}: {aggLine(analysis.recentWhite)} · {t(lang, "asBlack")}: {aggLine(analysis.recentBlack)}</li>
                    <li>{t(lang, "checkmatedLosses", { n: analysis.checkmateLosses, d: analysis.lossesRecent })}</li>
                    <li>{t(lang, "upPiece")}: {aggLine(analysis.upPiece)}</li>
                    <li>{t(lang, "queenless")}: {aggLine(analysis.queenless)}</li>
                  </ul></details>
              </div>
              <div className="card">
                <h2>{t(lang, "weaknesses")}</h2>
                {steps.map((s) => explanations[s.id] && (
                  <details key={s.id} className="variant-row">
                    <summary>{stepTitle(s)}</summary>
                    <Explain lang={lang} exp={explanations[s.id]} onTrain={trainExplanation} onExample={openExample} />
                  </details>
                ))}
              </div>
              <details className="card"><summary>{t(lang, "openingsTable")}</summary>
                <table><tbody>
                  {analysis.openings.slice(0, 16).map((o, i) => (
                    <tr key={i}><td>{o.color === "w" ? "⚪" : "⚫"} {openingName(o.id, o.name || t(lang, "unknownOpening"))}</td>
                      <td>{fmtPct(lang, o.a.pct)}</td><td>{fmtNum(lang, o.a.n)}</td></tr>
                  ))}
                </tbody></table></details>
              <details className="card"><summary>{t(lang, "timeUse")} · {t(lang, "terminations")}</summary>
                <p>{t(lang, "medianSecMove", { s: fmtNum(lang, analysis.medianSecMove, 1) })} · {t(lang, "clockLeft", { m: fmtNum(lang, analysis.medianClockLeftMin, 1) })}</p>
                <p>{analysis.terminations.map(([k, n]) => `${resultName(lang, k)}: ${n}`).join(" · ")}</p>
                <p>{t(lang, "conversion")}: {aggLine(analysis.upPiece)} · {t(lang, "endgames")}: {aggLine(analysis.queenless)}</p>
              </details>
              <div className="card">
                <h2>{t(lang, "phaseErrors")}</h2>
                {phase ? (
                  <div className="stats-row">
                    <div><strong>{fmtPct(lang, phase.opening)}</strong><span>{t(lang, "phaseOpening")}</span></div>
                    <div><strong>{fmtPct(lang, phase.middlegame)}</strong><span>{t(lang, "phaseMiddlegame")}</span></div>
                    <div><strong>{fmtPct(lang, phase.endgame)}</strong><span>{t(lang, "phaseEndgame")}</span></div>
                  </div>
                ) : <button className="primary" onClick={runPhase} disabled={phasePct != null}>
                  {phasePct != null ? t(lang, "analysing", { p: phasePct }) : t(lang, "runPhase", { n: 30 })}</button>}
              </div>
              <details className="card"><summary>{t(lang, "ratingTrend")}</summary>
                <p>{analysis.ratingByMonth.map(([m, r]) => `${m}: ${fmtNum(lang, r)}`).join(" · ")}</p></details>
              <div className="card">
                <h2>{t(lang, "recentGames")}</h2>
                {rows.slice(-shown).reverse().map((r) => (
                  <div key={r.g.uuid} className="row spread variant-row">
                    <span>{fmtDate(lang, r.g.endTime)} · {r.me === "w" ? "⚪" : "⚫"} {t(lang, "vsBot", { x: r.oppName })} · {resultName(lang, r.result)}</span>
                    <button onClick={() => { setReport({ sans: r.sans, clocks: r.g.clocks, timeControl: r.g.timeControl, color: r.me, title: r.oppName }); }}>{t(lang, "openReport")}</button>
                  </div>
                ))}
                {rows.length > shown && <button onClick={() => setShown(shown + 10)}>{t(lang, "more")}</button>}
                {(progress?.botGames.length ?? 0) > 0 && <h2>{t(lang, "botGames")}</h2>}
                {progress?.botGames.slice(-8).reverse().map((g) => (
                  <div key={g.id} className="row spread variant-row">
                    <span>{new Intl.DateTimeFormat(lang).format(g.createdAt)} · {botName(g.bot)} · {resultName(lang, g.result)}</span>
                    <button onClick={() => setReport({ pgn: g.pgn, color: g.color, title: botName(g.bot) })}>{t(lang, "openReport")}</button>
                  </div>
                ))}
              </div>
            </>
          )
        )}
        {report && (
          <Report lang={lang} pgn={report.pgn} sansIn={report.sans} clocksIn={report.clocks} timeControl={report.timeControl} color={report.color} title={report.title}
            onClose={() => setReport(null)}
            onRetry={(fen, solution) => { setBackTo(tab); setRetry({ fen, solution }); setReport(null); setTab("puzzles"); }} />
        )}
        {(playSeen || tab === "play") && (
          <div className="game-slot" hidden={!!report || tab !== "play"}>
          <Play lang={lang} rating={rating} username={snap?.username} initial={botCfg}
            onBack={backTo ? () => { setTab(backTo); setBackTo(null); setBotCfg(null); } : undefined}
            onFinish={(g: BotGame, puzzles: PersonalPuzzle[]) => update((p) => ({
              ...p, botGames: [...p.botGames, g].slice(-100),
              personalPuzzles: [...p.personalPuzzles, ...puzzles].slice(-100),
            }))}
            onReport={(pgn, color) => setReport({ pgn, color, title: t(lang, "botGames") })} />
          </div>
        )}
        {!report && tab === "learn" && (
          <>
          <h1 className="screen-title">{t(lang, "tabLearn")}</h1>
          <Learn lang={lang} mastery={progress?.mastery ?? {}} openingScores={openingScores}
            onBack={backTo ? () => { setTab(backTo); setBackTo(null); setInitialDrill(null); } : undefined}
            explanations={openingExplanations} initialDrill={initialDrill} onExample={openExample}
            onMastery={(id, m) => update((p) => ({ ...p, mastery: { ...p.mastery, [id]: m } }))}
            onSparring={(cfg) => { setBackTo("learn"); setBotCfg(cfg); setTab("play"); }} />
          </>
        )}
        {!report && tab === "puzzles" && (
          <Puzzles lang={lang} daily={snap?.dailyPuzzle ?? null} personal={progress?.personalPuzzles ?? []}
            onBack={backTo ? () => { setTab(backTo); setBackTo(null); setRetry(null); } : undefined}
            puzzleRating={progress?.puzzleRating ?? 800} retry={retry}
            onResult={(solved, pr) => update((p) => {
              const exp = 1 / (1 + Math.pow(10, (pr - p.puzzleRating) / 400));
              return { ...p, puzzleRating: Math.round(p.puzzleRating + 24 * ((solved ? 1 : 0) - exp)),
                puzzlesSolved: p.puzzlesSolved + (solved ? 1 : 0), puzzlesTried: p.puzzlesTried + 1 };
            })} />
        )}
      </main>

      <nav className="tabs">
        {([["home", "tabHome", "⌂"], ["analysis", "tabAnalysis", "📊"], ["play", "tabPlay", "♞"],
          ["learn", "tabLearn", "🎓"], ["puzzles", "tabPuzzles", "🧩"]] as const).map(([id, key, icon]) => (
          <button key={id} className={tab === id && !report ? "on" : ""} aria-current={tab === id && !report ? "page" : undefined}
            onClick={() => { setReport(null); setBackTo(null); setBotCfg(null); setRetry(null); setInitialDrill(null);
              setTab(id); }}>
            {icon}<br />{t(lang, key)}
          </button>
        ))}
      </nav>
    </>
  );
}
