"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Play, { type BotConfig } from "@/components/Play";
import Report from "@/components/Report";
import Learn from "@/components/Learn";
import Puzzles from "@/components/Puzzles";
import { analyse, coachSteps, toRows, type Row, type Snapshot } from "@/lib/analysis";
import { coachExplanations, openingExplanation, type Explanation } from "@/lib/explain";
import Explain from "@/components/Explain";
import { reviewMove } from "@/lib/engine";
import { Chess } from "chess.js";
import { t, fmtDate, fmtNum, fmtPct, LANGS, type Lang } from "@/lib/i18n";
import { loadProgress, saveProgress, type BotGame, type PersonalPuzzle, type Progress } from "@/lib/storage";

type Tab = "home" | "analysis" | "play" | "learn" | "puzzles";
export default function Page() {
  const [lang, setLang] = useState<Lang>("en");
  const [tab, setTab] = useState<Tab>("home");
  const [username, setUsername] = useState("");
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<Progress | null>(null);
  const [botCfg, setBotCfg] = useState<BotConfig | null>(null);
  const [report, setReport] = useState<{ pgn?: string; sans?: string[]; clocks?: number[]; color: "w" | "b"; title: string } | null>(null);
  const [retry, setRetry] = useState<{ fen: string; solution: string } | null>(null);
  const [initialDrill, setInitialDrill] = useState<string | null>(null);
  const [backTo, setBackTo] = useState<Tab | null>(null);
  const [phase, setPhase] = useState<{ opening: number; middlegame: number; endgame: number; n: number } | null>(null);
  const [phasePct, setPhasePct] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const p = loadProgress();
    setProgress(p);
    if (p.lang === "it" || p.lang === "de" || p.lang === "en") setLang(p.lang);
    if (p.username) { setUsername(p.username); void load(p.username); }
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []); // eslint-disable-line
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { window.scrollTo(0, 0); }, [tab, report]);
  const update = useCallback((fn: (p: Progress) => Progress) => {
    setProgress((prev) => { const next = fn(prev ?? loadProgress()); saveProgress(next); return next; });
  }, []);
  async function load(u: string) {
    const name = u.trim();
    if (!name) return;
    setLoading(true); setError("");
    try {
      const r = await fetch(`/api/chesscom?username=${encodeURIComponent(name)}`);
      if (!r.ok) throw new Error(String(r.status));
      const data = (await r.json()) as Snapshot;
      setSnap(data); setPhase(null);
      update((p) => ({ ...p, username: data.username }));
    } catch { setError(t(lang, "loadError")); }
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
    setReport({ sans: row.sans, clocks: row.g.clocks, color: row.me, title: row.oppName });
  }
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
          <span className="lang-row" style={{ marginLeft: "auto" }} role="group" aria-label={t(lang, "language")}>
            {LANGS.map((l) => (
              <button key={l} className={lang === l ? "chip on" : "chip"}
                onClick={() => { setLang(l); update((p) => ({ ...p, lang: l })); }}>{l.toUpperCase()}</button>
            ))}
          </span>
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
              <button className="primary" onClick={() => void load(username)} disabled={loading}>
                {loading ? t(lang, "loading") : snap ? t(lang, "update") : t(lang, "analyse")}
              </button>
            </div>
            {error && <p role="alert" style={{ color: "#f2a0a0" }}>{error}</p>}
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
                {steps[0] && (
                  <div className="card coach-now">
                    <h2>🎯 {t(lang, "coachNow")}</h2>
                    <p className="big">{t(lang, steps[0].titleKey, steps[0].vars)}</p>
                    {explanations[steps[0].id]
                      ? <Explain lang={lang} exp={explanations[steps[0].id]} onTrain={trainExplanation} onExample={openExample} />
                      : <details><summary>{t(lang, "coachWhy")}</summary>
                          <p>{t(lang, steps[0].whyKey, steps[0].vars)}</p></details>}
                    <p className="muted">{t(lang, "criterion")}: {t(lang, steps[0].critKey)}</p>
                    <div className="row">
                      <button className="primary" onClick={() => { setBackTo("home"); setTab(steps[0].target); }}>{t(lang, "start")}</button>
                      <span className="muted">{t(lang, "todaySession")} · {t(lang, "minutes", { n: 25 })}</span>
                    </div>
                    <details><summary>{t(lang, "todaySession")}</summary>
                      <ol>
                        <li>{t(lang, "sessionLesson")} ({t(lang, "minutes", { n: 5 })})</li>
                        <li>{t(lang, "sessionPuzzles", { n: 10 })} ({t(lang, "minutes", { n: 8 })})</li>
                        <li>{t(lang, "sessionBot")} ({t(lang, "minutes", { n: 10 })})</li>
                        <li>{t(lang, "sessionReview")} ({t(lang, "minutes", { n: 2 })})</li>
                      </ol></details>
                  </div>
                )}
                <details className="card"><summary>{t(lang, "steps")}</summary>
                  {steps.map((s, i) => (
                    <div key={s.id} className="variant-row">
                      <strong>{i + 1}. {t(lang, s.titleKey, s.vars)}</strong>
                      {explanations[s.id]
                        ? <Explain lang={lang} exp={explanations[s.id]} onTrain={trainExplanation} onExample={openExample} />
                        : <details><summary>{t(lang, "coachWhy")}</summary>
                            <p>{t(lang, s.whyKey, s.vars)}</p></details>}
                      <p className="muted">{t(lang, "criterion")}: {t(lang, s.critKey)}</p>
                    </div>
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
                        update((p) => ({ ...p, ...data }));
                        if (data.lang) setLang(data.lang);
                        if (data.username) { setUsername(data.username); void load(data.username); }
                        alert(t(lang, "imported"));
                      } catch { alert(t(lang, "loadError")); }
                    }} />
                  </div>
                </details>
              </>
            )}
          </>
        )}

        {!report && tab === "analysis" && (
          !analysis ? <div className="card"><p>{t(lang, "noUser")}</p>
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
                  <div key={s.id} className="variant-row">
                    <strong>{t(lang, s.titleKey, s.vars)}</strong>
                    <Explain lang={lang} exp={explanations[s.id]} onTrain={trainExplanation} onExample={openExample} />
                  </div>
                ))}
              </div>
              <details className="card"><summary>{t(lang, "openingsTable")}</summary>
                <table><tbody>
                  {analysis.openings.slice(0, 16).map((o, i) => (
                    <tr key={i}><td>{o.color === "w" ? "⚪" : "⚫"} {o.name || o.id}</td>
                      <td>{fmtPct(lang, o.a.pct)}</td><td>{fmtNum(lang, o.a.n)}</td></tr>
                  ))}
                </tbody></table></details>
              <details className="card"><summary>{t(lang, "timeUse")} · {t(lang, "terminations")}</summary>
                <p>{t(lang, "medianSecMove", { s: fmtNum(lang, analysis.medianSecMove, 1) })} · {t(lang, "clockLeft", { m: fmtNum(lang, analysis.medianClockLeftMin, 1) })}</p>
                <p>{analysis.terminations.map(([k, n]) => `${k}: ${n}`).join(" · ")}</p>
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
                {rows.slice(-12).reverse().map((r) => (
                  <div key={r.g.uuid} className="row spread variant-row">
                    <span>{fmtDate(lang, r.g.endTime)} · {r.me === "w" ? "⚪" : "⚫"} {t(lang, "vsBot", { x: r.oppName })} · {r.result}</span>
                    <button onClick={() => { setReport({ sans: r.sans, clocks: r.g.clocks, color: r.me, title: r.oppName }); }}>{t(lang, "openReport")}</button>
                  </div>
                ))}
                {(progress?.botGames.length ?? 0) > 0 && <h2>{t(lang, "botGames")}</h2>}
                {progress?.botGames.slice(-8).reverse().map((g) => (
                  <div key={g.id} className="row spread variant-row">
                    <span>{new Intl.DateTimeFormat(lang).format(g.createdAt)} · {g.bot} · {g.result}</span>
                    <button onClick={() => setReport({ pgn: g.pgn, color: g.color, title: g.bot })}>{t(lang, "openReport")}</button>
                  </div>
                ))}
              </div>
            </>
          )
        )}
        {report && (
          <Report lang={lang} pgn={report.pgn} sansIn={report.sans} clocksIn={report.clocks} color={report.color} title={report.title}
            onClose={() => setReport(null)}
            onRetry={(fen, solution) => { setBackTo(tab); setRetry({ fen, solution }); setReport(null); setTab("puzzles"); }} />
        )}
        {!report && tab === "play" && (
          <Play lang={lang} rating={rating} username={snap?.username} initial={botCfg}
            onBack={backTo ? () => { setTab(backTo); setBackTo(null); setBotCfg(null); } : undefined}
            onFinish={(g: BotGame, puzzles: PersonalPuzzle[]) => update((p) => ({
              ...p, botGames: [...p.botGames, g].slice(-100),
              personalPuzzles: [...p.personalPuzzles, ...puzzles].slice(-100),
            }))}
            onReport={(pgn, color) => setReport({ pgn, color, title: t(lang, "botGames") })} />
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
              setTab(id === "analysis" && !snap ? "home" : id); }}>
            {icon}<br />{t(lang, key)}
          </button>
        ))}
      </nav>
    </>
  );
}
