"use client";
import { Chess } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";
import Board from "./Board";
import { OPENINGS, type Opening, type Variant } from "@/lib/openings";
import { san as lsan, sanLine, t, fmtPct, type Lang } from "@/lib/i18n";
import { srsUpdate, type Mastery } from "@/lib/storage";
import type { BotConfig } from "./Play";
import Explain from "./Explain";
import type { Explanation } from "@/lib/explain";
import { drillDelayMs } from "@/lib/timing";
import type { Row } from "@/lib/analysis";

interface Props {
  lang: Lang; mastery: Record<string, Mastery>;
  openingScores: Record<string, { pct: number; n: number }>;
  explanations?: Record<string, Explanation>;
  initialDrill?: string | null;
  onMastery: (id: string, m: Mastery) => void;
  onSparring: (cfg: BotConfig) => void;
  onExample?: (row: Row) => void;
  onBack?: () => void;
}
export default function Learn({ lang, mastery, openingScores, explanations = {}, initialDrill, onMastery, onSparring, onExample, onBack }: Props) {
  const [sel, setSel] = useState<Opening | null>(null);
  const [mode, setMode] = useState<"list" | "lesson" | "drill">("list");
  const [variant, setVariant] = useState<Variant | null>(null);
  const [step, setStep] = useState(0);
  const [drillSans, setDrillSans] = useState<string[]>([]);
  const [feedback, setFeedback] = useState("");
  const [fromOutside, setFromOutside] = useState(false);
  const drillRef = useRef(new Chess());
  const drillTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const drillGen = useRef(0);
  useEffect(() => () => { drillGen.current++; if (drillTimer.current) clearTimeout(drillTimer.current); }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [mode, sel]);
  const sorted = useMemo(() => [...OPENINGS].sort((a, b) => {
    const sa = openingScores[a.id], sb = openingScores[b.id];
    const pa = sa && sa.n >= 8 ? sa.pct : 60, pb = sb && sb.n >= 8 ? sb.pct : 60;
    return pa - pb;
  }), [openingScores]);
  useEffect(() => {
    if (!initialDrill) return;
    const o = OPENINGS.find((x) => x.id === initialDrill);
    if (o) { setFromOutside(true); startDrill(o, o.variants[0]); }
  }, [initialDrill]); // eslint-disable-line
  const due = OPENINGS.filter((o) => mastery[o.id] && mastery[o.id].due < Date.now() && mastery[o.id].seen > 0);

  function startLesson(o: Opening, vr: Variant) { setFromOutside(false); setSel(o); setVariant(vr); setStep(0); setMode("lesson"); }
  function startDrill(o: Opening, vr: Variant) {
    drillGen.current++;
    if (drillTimer.current) clearTimeout(drillTimer.current);
    setSel(o); setVariant(vr); setMode("drill"); setFeedback("");
    drillRef.current = new Chess(); setDrillSans([]);
    if (o.color === "b") {
      drillRef.current.move(vr.line[0]); setDrillSans([vr.line[0]]);
    }
  }
  function drillMove(from: string, to: string): boolean {
    if (!sel || !variant) return false;
    const g = drillRef.current;
    const probe = new Chess(g.fen());
    let mv; try { mv = probe.move({ from, to, promotion: "q" }); } catch { return false; }
    if (!mv) return false;
    // expected: any variant of this opening sharing the prefix
    const hist = g.history();
    const expected = sel.variants
      .filter((vr) => vr.line.length > hist.length && vr.line.slice(0, hist.length).every((s, i) => s === hist[i]))
      .map((vr) => vr.line[hist.length]);
    const ok = expected.includes(mv.san);
    onMastery(sel.id, srsUpdate(mastery[sel.id], ok));
    if (!ok) {
      setFeedback(`❌ ${t(lang, "exactError", { x: lsan(lang, mv.san) })} `
        + `${t(lang, "errorBecause", { x: sel.trap[lang] })} `
        + `✅ ${t(lang, "dontDoDo", { x: lsan(lang, expected[0] ?? "—") })}`);
      return false;
    }
    g.move(mv);
    setFeedback(t(lang, "correct"));
    // opponent reply from a matching variant
    const hist2 = g.history();
    const replies = sel.variants
      .filter((vr) => vr.line.length > hist2.length && vr.line.slice(0, hist2.length).every((s, i) => s === hist2[i]))
      .map((vr) => vr.line[hist2.length]);
    if (replies.length) {
      const gen = drillGen.current;
      drillTimer.current = setTimeout(() => {
        if (drillGen.current !== gen) return;
        try { g.move(replies[Math.floor(Math.random() * replies.length)]); } catch { /* done */ }
        setDrillSans(g.history());
      }, drillDelayMs());
    }
    setDrillSans(g.history());
    return true;
  }
  if (mode !== "list" && sel && variant) {
    const fen = mode === "lesson"
      ? (() => { const b = new Chess(); for (const s of variant.line.slice(0, step)) b.move(s); return b.fen(); })()
      : drillRef.current.fen();
    return (
      <section className="card">
        <div className="row spread">
          <button className="back-btn" onClick={() => (fromOutside && onBack ? onBack() : setMode("list"))}>← {t(lang, "back")}</button>
          <h2>{sel.name[lang]} · {variant.name[lang]}</h2></div>
        <Board fen={fen} orientation={sel.color} interactive={mode === "drill"}
          playerColor={sel.color} onMove={(f, to) => drillMove(f, to)} />
        {mode === "lesson" ? (
          <>
            <p className="movelist drill-moves">{sanLine(lang, variant.line.slice(0, step)) || "…"}</p>
            <div className="row">
              <button onClick={() => setStep(Math.max(0, step - 1))}>{t(lang, "prev")}</button>
              <span>{step}/{variant.line.length}{step < variant.line.length ? ` · ${lsan(lang, variant.line[step])}` : ""}</span>
              <button className="primary" onClick={() => setStep(Math.min(variant.line.length, step + 1))}>{t(lang, "next")}</button>
            </div>
          </>
        ) : (
          <>
            <p>{t(lang, "findMove")}</p>
            <p className="feedback-line" aria-live="polite">{feedback}</p>
            <p className="movelist drill-moves">{sanLine(lang, drillSans)}</p>
          </>
        )}
        <details><summary>{t(lang, "idea")}</summary><p>{sel.idea[lang]}</p></details>
        <details><summary>{t(lang, "trap")}</summary><p>{sel.trap[lang]}</p></details>
        <details><summary>{t(lang, "planAfter")}</summary><p>{sel.plan[lang]}</p></details>
        <div className="row">
          <button onClick={() => { setFromOutside(false); startDrill(sel, variant); }}>{t(lang, "drill")}</button>
          <button onClick={() => onSparring({ bot: "sparring", color: sel.color, level: 2, openingId: sel.id })}>{t(lang, "sparring")}</button>
        </div>
      </section>
    );
  }
  return (
    <section>
      {due.length > 0 && <p className="card">⏰ {t(lang, "dueReview")}: {due.map((o) => o.name[lang]).join(", ")}</p>}
      <h2>{t(lang, "repertoire")}</h2>
      {sorted.map((o) => {
        const sc = openingScores[o.id];
        const m = mastery[o.id];
        const pct = m && m.seen ? Math.round((m.correct / m.seen) * 100) : 0;
        return (
          <details key={o.id} className="card opening-card">
            <summary>
              <span>{o.color === "w" ? "⚪" : "⚫"} {o.name[lang]}</span>
              <span className="muted">
                {sc && sc.n >= 8 ? `${t(lang, "openingScore", { p: fmtPct(lang, sc.pct).replace("%", ""), n: sc.n })} · ` : ""}
                {t(lang, "mastery")} {pct}%
              </span>
            </summary>
            <div className="bar"><div style={{ width: `${pct}%` }} /></div>
            <details><summary>{t(lang, "idea")}</summary><p>{o.idea[lang]}</p></details>
            <details><summary>{t(lang, "trap")}</summary><p>{o.trap[lang]}</p></details>
            <details><summary>{t(lang, "planAfter")}</summary><p>{o.plan[lang]}</p></details>
            {explanations[o.id] && (
              <Explain lang={lang} exp={explanations[o.id]}
                onTrain={() => startDrill(o, o.variants[0])} onExample={onExample} />
            )}
            {o.variants.map((vr) => (
              <div key={vr.id} className="row spread variant-row">
                <span>{vr.name[lang]}</span>
                <span className="row">
                  <button onClick={() => startLesson(o, vr)}>{t(lang, "lesson")}</button>
                  <button onClick={() => { setFromOutside(false); startDrill(o, vr); }}>{t(lang, "drill")}</button>
                  <button onClick={() => onSparring({ bot: "sparring", color: o.color, level: 2, openingId: o.id })}>{t(lang, "sparring")}</button>
                </span>
              </div>
            ))}
          </details>
        );
      })}
      <h2>{t(lang, "middlegame")}</h2>
      <details className="card"><summary>{t(lang, "coachAntiBlunder")}</summary><p>{t(lang, "lessonAntiBlunder")}</p></details>
      <details className="card"><summary>{t(lang, "coachConversion")}</summary><p>{t(lang, "lessonConversion")}</p></details>
      <h2>{t(lang, "finals")}</h2>
      <details className="card"><summary>{t(lang, "coachEndgame")}</summary><p>{t(lang, "lessonEndgame")}</p></details>
      <details className="card"><summary>{t(lang, "lessonKingSafety")}</summary><p>{t(lang, "lessonKingSafety")}</p></details>
    </section>
  );
}
