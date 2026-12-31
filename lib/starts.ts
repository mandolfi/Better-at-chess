/** Training start positions, written with the player as White. */
export const STARTS: Record<string, string> = {
  // Black is missing a knight.
  conversion: "r1bq1rk1/pp2ppbp/3p1np1/8/3NP3/2N1BP2/PPP3PP/R2QKB1R w KQ - 0 1",
  // Rook endgame, one pawn up.
  endgame: "3r2k1/5pp1/7p/8/P7/7P/5PP1/3R2K1 w - - 0 1",
};
/** The same position for either colour: mirrored when the player is Black. The player moves first. */
export function startFen(bot: string, color: "w" | "b"): string | undefined {
  const fen = STARTS[bot];
  if (!fen || color === "w") return fen;
  const [board, , castling] = fen.split(" ");
  const swap = (s: string) => s.replace(/[a-z]/gi, (c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()));
  return `${swap(board.split("/").reverse().join("/"))} b ${castling === "-" ? "-" : swap(castling)} - 0 1`;
}
