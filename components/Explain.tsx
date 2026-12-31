"use client";
import { Chess } from "chess.js";
import Board from "./Board";
import type { Explanation } from "@/lib/explain";
import { resultName, san as lsan, sanLine, t, fmtDate, type Lang } from "@/lib/i18n";
import type { Row } from "@/lib/analysis";

interface Props {
  lang: Lang; exp: Explanation;
  onTrain?: (exp: Explanation) => void;
  onExample?: (row: Row) => void;
}
/** One short line stays visible; everything else is one tap away. */
export default function Explain({ lang, exp, onTrain, onExample }: Props) {
  const enoughGames = (exp.seen ?? 0) >= 3;
  let fen: string | null = null, last: { from: string; to: string } | null = null;
  if (exp.line.length) {
    const b = new Chess();
    try {
      for (const s of exp.line) { const m = b.move(s); last = { from: m.from, to: m.to }; }
      fen = b.fen();
    } catch { fen = null; }
  }
  return (
    <div className="explain">
      {exp.enough
        ? <p className="mistake">❌ {exp.errorLabel[lang]}</p>
        : <p className="muted">{t(lang, enoughGames ? "noRepeat" : "notEnoughData")}</p>}
      <details>
        <summary>{t(lang, "coachWhy")}</summary>
        <p>{exp.what[lang]}</p>
        {fen && <div className="mini-board"><Board lang={lang} fen={fen} orientation={exp.lineColor} lastMove={last} /></div>}
        {exp.line.length > 0 && <p className="movelist">{sanLine(lang, exp.line)}</p>}
        {exp.enough && <p>{exp.why[lang]}</p>}
        <p>{exp.numbers[lang]}</p>
        <p><strong>✅ {exp.doInstead[lang]}</strong>{exp.doSan ? ` (${lsan(lang, exp.doSan)})` : ""}</p>
        {exp.enough && exp.example && (
          <p>{t(lang, "exampleFromGames")}: {fmtDate(lang, exp.example.g.endTime)} · {t(lang, "vsBot", { x: exp.example.oppName })} · {resultName(lang, exp.example.result)}
            {onExample && <> <button className="link" onClick={() => onExample(exp.example!)}>{t(lang, "openExample")}</button></>}
          </p>
        )}
      </details>
      {onTrain && <button className="primary" onClick={() => onTrain(exp)}>{t(lang, "trainThis")}</button>}
    </div>
  );
}
