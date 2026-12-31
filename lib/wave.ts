/** Evaluation-wave geometry for the game report (viewBox 0 0 100 100). */
export interface WavePoint { ply: number; evalCp: number }
export const clampEval = (e: number) => Math.max(-600, Math.min(600, e));
export const yForEval = (e: number) => 50 - clampEval(e) / 14;
/** x position (0–100) for a cursor showing `idx` plies played of `total`. */
export function xForIdx(idx: number, total: number): number {
  return total <= 0 ? 0 : (Math.max(0, Math.min(total, idx)) / total) * 100;
}
/** Ply index nearest to a tapped x ratio (0–1) across the wave. */
export function idxForRatio(ratio: number, total: number): number {
  return Math.max(0, Math.min(total, Math.round(ratio * total)));
}
/** Interpolated evaluation (centipawns, White perspective) at a ply cursor. */
export function evalAt(points: WavePoint[], idx: number): number {
  if (!points.length) return 0;
  const sorted = [...points].sort((a, b) => a.ply - b.ply);
  if (idx <= sorted[0].ply + 1) return sorted[0].evalCp;
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1], b = sorted[i];
    if (idx <= b.ply + 1) {
      const span = Math.max(1, b.ply - a.ply);
      const f = Math.max(0, Math.min(1, (idx - 1 - a.ply) / span));
      return a.evalCp + (b.evalCp - a.evalCp) * f;
    }
  }
  return sorted[sorted.length - 1].evalCp;
}
export function wavePoints(points: WavePoint[], total: number): string {
  return points.map((p) => `${xForIdx(p.ply + 1, total)},${yForEval(p.evalCp)}`).join(" ");
}
