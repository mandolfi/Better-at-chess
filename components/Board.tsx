"use client";
import { Chess, type Square } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";
import Piece from "./Pieces";
import { t, type Lang } from "@/lib/i18n";

export interface Arrow { from: string; to: string; color?: string }
interface Props {
  fen: string; orientation?: "w" | "b"; interactive?: boolean;
  onMove?: (from: string, to: string, promotion?: string) => boolean;
  arrows?: Arrow[]; highlights?: string[]; lastMove?: { from: string; to: string } | null;
  playerColor?: "w" | "b";
  lang?: Lang;
}
export default function Board({ fen, orientation = "w", interactive = false, onMove, arrows = [], highlights = [], lastMove, playerColor, lang = "en" }: Props) {
  const [sel, setSel] = useState<string | null>(null);
  const chess = useMemo(() => { try { return new Chess(fen); } catch { return new Chess(); } }, [fen]);
  const board = chess.board();
  const files = orientation === "w" ? "abcdefgh" : "hgfedcba";
  const ranks = orientation === "w" ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const legal = sel ? chess.moves({ square: sel as Square, verbose: true }) : [];
  const kingSq = chess.inCheck()
    ? board.flat().find((p) => p?.type === "k" && p.color === chess.turn())?.square : null;
  const xy = (sq: string) => {
    const f = files.indexOf(sq[0]), r = ranks.indexOf(+sq[1]);
    return { x: f * 12.5 + 6.25, y: r * 12.5 + 6.25, f, r };
  };
  const [anim, setAnim] = useState<{ key: string; color: "w" | "b"; type: string; from: string; to: string; go: boolean } | null>(null);
  const prevFen = useRef(fen);
  useEffect(() => {
    if (prevFen.current === fen) return;
    prevFen.current = fen;
    if (!lastMove) return;
    const piece = chess.get(lastMove.to as Square);
    if (!piece) return;
    const key = `${fen}-${lastMove.from}-${lastMove.to}`;
    setAnim({ key, color: piece.color, type: piece.type, from: lastMove.from, to: lastMove.to, go: false });
    const raf = requestAnimationFrame(() => requestAnimationFrame(() =>
      setAnim((a) => (a && a.key === key ? { ...a, go: true } : a))));
    const done = setTimeout(() => setAnim((a) => (a && a.key === key ? null : a)), 300);
    return () => { cancelAnimationFrame(raf); clearTimeout(done); };
  }, [fen, lastMove, chess]);

  function tap(sq: string) {
    if (!interactive || !onMove) return;
    if (sel && legal.some((m) => m.to === sq)) {
      const mv = legal.find((m) => m.to === sq);
      if (onMove(sel, sq, mv?.promotion ? "q" : undefined)) setSel(null);
      return;
    }
    const p = chess.get(sq as Square);
    if (p && p.color === chess.turn() && (!playerColor || p.color === playerColor)) setSel(sq === sel ? null : sq);
    else setSel(null);
  }
  return (
    <div className="board" role="grid" aria-label="chessboard">
      {ranks.map((rank) => files.split("").map((file) => {
        const sq = `${file}${rank}`;
        const piece = board[8 - rank][file.charCodeAt(0) - 97];
        const dark = (file.charCodeAt(0) - 97 + rank) % 2 === 0;
        const isTarget = legal.some((m) => m.to === sq);
        const isCapture = legal.some((m) => m.to === sq && m.captured);
        const hidden = anim && anim.to === sq;
        return (
          <button key={sq} type="button" aria-label={piece ? `${sq}, ${t(lang, `piece${piece.type.toUpperCase()}` as never)} ${t(lang, piece.color === "w" ? "white" : "black")}` : sq} onClick={() => tap(sq)}
            onMouseDown={(e) => e.preventDefault() /* no focus => browser never scrolls the tapped square into view */}
            className={`sq ${dark ? "dark" : "light"} ${sel === sq ? "sel" : ""} ${lastMove && (lastMove.from === sq || lastMove.to === sq) ? "last" : ""} ${highlights.includes(sq) ? "hl" : ""} ${kingSq === sq ? "check" : ""}`}>
            {file === files[0] && <span className="coord rank">{rank}</span>}
            {rank === ranks[7] && <span className="coord file">{file}</span>}
            {isTarget && <span className={isCapture ? "ring" : "dot"} />}
            {piece && !hidden && <Piece color={piece.color} type={piece.type} />}
          </button>
        );
      }))}
      {anim && (() => {
        const f = xy(anim.from), t2 = xy(anim.to);
        const cur = anim.go ? t2 : f;
        return (
          <div className="anim-piece" style={{ left: `${cur.f * 12.5}%`, top: `${cur.r * 12.5}%` }}>
            <Piece color={anim.color} type={anim.type} />
          </div>
        );
      })()}
      {arrows.length > 0 && (
        <svg className="arrows" viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs><marker id="ah" markerWidth="4" markerHeight="4" refX="2.4" refY="2" orient="auto">
            <path d="M0,0 L4,2 L0,4 z" fill="rgba(38,110,60,.85)" /></marker></defs>
          {arrows.map((a, i) => {
            const f = xy(a.from), t2 = xy(a.to);
            return <line key={i} x1={f.x} y1={f.y} x2={t2.x} y2={t2.y}
              stroke={a.color ?? "rgba(38,110,60,.75)"} strokeWidth="2.2" markerEnd="url(#ah)" />;
          })}
        </svg>
      )}
    </div>
  );
}
