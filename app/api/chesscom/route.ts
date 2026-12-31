import { NextRequest, NextResponse } from "next/server";

const cache = new Map<string, { at: number; body: unknown }>();
const UA = "BetterAtChess/1.0 (personal chess coach; public read-only data)";
async function getJson(url: string) {
  const r = await fetch(url, { headers: { "User-Agent": UA }, next: { revalidate: 3600 } });
  if (!r.ok) throw new Error(`Chess.com ${r.status}`);
  return r.json();
}
export async function GET(req: NextRequest) {
  const username = (req.nextUrl.searchParams.get("username") ?? "").trim().toLowerCase();
  if (!/^[a-z0-9_-]{2,40}$/.test(username))
    return NextResponse.json({ error: "invalid username" }, { status: 400 });
  const hit = cache.get(username);
  if (hit && Date.now() - hit.at < 3600_000) return NextResponse.json(hit.body);
  try {
    const base = `https://api.chess.com/pub/player/${username}`;
    const [profile, stats, archivesRes, puzzle] = await Promise.all([
      getJson(base), getJson(`${base}/stats`), getJson(`${base}/games/archives`),
      getJson("https://api.chess.com/pub/puzzle").catch(() => null),
    ]);
    const archives: string[] = archivesRes.archives ?? [];
    const games: unknown[] = [];
    const chunks: string[][] = [];
    for (let i = 0; i < archives.length; i += 10) chunks.push(archives.slice(i, i + 10));
    for (const chunk of chunks) {
      const datas = await Promise.all(chunk.map((url) => getJson(url)));
      for (const data of datas) {
      for (const g of data.games ?? []) {
        if (g.rules !== "chess") continue;
        const eco = /\[ECO "([^"]+)"\]/.exec(g.pgn ?? "")?.[1] ?? "";
        const ecoUrl = /\[ECOUrl "([^"]+)"\]/.exec(g.pgn ?? "")?.[1] ?? "";
        // Fast SAN extraction (loadPgn on 1,451 games took ~14s; verified identical output).
        const sans: string[] = (g.pgn ?? "").replace(/\[[^\]]*\]/g, " ").replace(/\{[^}]*\}/g, " ")
          .replace(/\([^)]*\)/g, " ").replace(/\d+\.(\.\.)?/g, " ").split(/\s+/)
          .filter((x: string) => x && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(x));
        const clocks: number[] = [];
        for (const m of (g.pgn ?? "").matchAll(/\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/g))
          clocks.push(+m[1] * 3600 + +m[2] * 60 + +m[3]);
        games.push({
          uuid: g.uuid, url: g.url, endTime: g.end_time, timeClass: g.time_class,
          timeControl: g.time_control, white: g.white.username, black: g.black.username,
          whiteRating: g.white.rating, blackRating: g.black.rating,
          whiteResult: g.white.result, blackResult: g.black.result,
          eco, ecoUrl, sans, clocks,
          accWhite: g.accuracies?.white ?? null, accBlack: g.accuracies?.black ?? null,
        });
      }
      }
    }
    const body = {
      username: profile.username, fetchedAt: new Date().toISOString(), profile, stats, games,
      dailyPuzzle: puzzle ? { title: puzzle.title, fen: puzzle.fen, pgn: puzzle.pgn, url: puzzle.url } : null,
    };
    cache.set(username, { at: Date.now(), body });
    return NextResponse.json(body, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
