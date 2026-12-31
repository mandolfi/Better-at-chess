"use client";
import { Chess } from "chess.js";
import Board from "./Board";
import type { Explanation } from "@/lib/explain";
import { san as lsan, sanLine, t, fmtDate, type Lang } from "@/lib/i18n";
import type { Row } from "@/lib/analysis";

interface Props {
  lang: Lang; exp: Explanation;
  onTrain?: (exp: Explanation) => void;
  onExample?: (row: Row) => void;
}
/** Marco's format: exact error visible, detail in accordion. */
export default function Explain({ lang, exp, onTrain, onExample }: Props) {
  if (!exp.enough) {
    return (
      <div className="explain">
        <p className="muted">{t(lang, "notEnoughData")}</p>
        <details><summary>{t(lang, "whatIsIt")}</summary>
          <p>{exp.what[lang]}</p><p>{exp.numbers[lang]}</p>
          <p><strong>{t(lang, "dontDoDo", { x: exp.doInstead[lang] })}</strong></p>
        </details>
        {onTrain && <button className="primary" onClick={() => onTrain(exp)}>{t(lang, "trainThis")}</button>}
      </div>
    );
  }
  const fen = (() => {
    if (!exp.line.length) return null;
    const b = new Chess();
    try { for (const s of exp.line) b.move(s); return b.fen(); } catch { return null; }
  })();
  const last = exp.line.length >= 2 ? (() => {
    const b = new Chess();
    let m = null;
    try { for (const s of exp.line) m = b.move(s); } catch { /* ignore */ }
    return m ? { from: m.from, to: m.to } : null;
  })() : null;
  return (
    <div className="explain">
      <p className="exact-error">❌ {t(lang, "exactError", { x: exp.errorLabel[lang] })}</p>
      <details>
        <summary>{t(lang, "coachWhy")}</summary>
        <p><strong>{t(lang, "whatIsIt")}</strong> {exp.what[lang]}</p>
        {fen && <div className="mini-board"><Board fen={fen} orientation={exp.lineColor} lastMove={last} /></div>}
        {exp.line.length > 0 && <p className="movelist">{sanLine(lang, exp.line)}</p>}
        <p>{t(lang, "errorBecause", { x: exp.why[lang] })}</p>
        <p>{t(lang, "yourNumbers", { x: exp.numbers[lang] })}</p>
        <p><strong>✅ {t(lang, "dontDoDo", { x: exp.doInstead[lang] })}</strong>
          {exp.doSan ? ` (${lsan(lang, exp.doSan)})` : ""}</p>
        {exp.example && (
          <p>{t(lang, "exampleFromGames")}: {fmtDate(lang, exp.example.g.endTime)} · {t(lang, "vsBot", { x: exp.example.oppName })} · {exp.example.result}
            {onExample && <> <button className="link" onClick={() => onExample(exp.example!)}>{t(lang, "openExample")}</button></>}
          </p>
        )}
      </details>
      {onTrain && <button className="primary" onClick={() => onTrain(exp)}>{t(lang, "trainThis")}</button>}
    </div>
  );
}
