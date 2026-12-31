import { NextRequest, NextResponse } from "next/server";

const MAX_GAMES = 2500; // keeps the response under Vercel's 4.5 MB body limit
const TTL = 3600_000, FRESH_AFTER = 300_000, MAX_CACHED = 50;
const cache = new Map<string, { at: number; body: unknown }>();
const hits = new Map<string, number[]>();
const UA = "BetterAtChess/1.0 (personal chess coach; public read-only data)";

class Upstream extends Error { constructor(public status: number) { super(`Chess.com ${status}`); } }
async function getJson(url: string, fresh: boolean) {
  const r = await fetch(url, { headers: { "User-Agent": UA }, ...(fresh ? { cache: "no-store" as const } : { next: { revalidate: 3600 } }) });
  if (!r.ok) throw new Upstream(r.status);
  return r.json();
}
/** Best-effort limit per server instance: 20 uncached lookups per address every 10 minutes. */
function limited(ip: string): boolean {
  const now = Date.now();
  if (hits.size > 1000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 600_000);
  recent.push(now); hits.set(ip, recent);
  return recent.length > 20;
}
/* eslint-disable @typescript-eslint/no-explicit-any */
function compact(g: any) {
  const pgn: string = g.pgn ?? "";
  // Fast SAN extraction (loadPgn on 1,451 games took ~14s; verified identical output).
  const sans = pgn.replace(/\[[^\]]*\]/g, " ").replace(/\{[^}]*\}/g, " ").replace(/\([^)]*\)/g, " ").replace(/\d+\.(\.\.)?/g, " ")
    .split(/\s+/).filter((x) => x && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(x));
  const clocks = [...pgn.matchAll(/\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/g)].map((m) => +m[1] * 3600 + +m[2] * 60 + +m[3]);
  return {
    uuid: g.uuid, url: g.url, endTime: g.end_time, timeClass: g.time_class, timeControl: g.time_control,
    white: g.white.username, black: g.black.username, whiteRating: g.white.rating, blackRating: g.black.rating,
    whiteResult: g.white.result, blackResult: g.black.result,
    eco: /\[ECO "([^"]+)"\]/.exec(pgn)?.[1] ?? "", ecoUrl: /\[ECOUrl "([^"]+)"\]/.exec(pgn)?.[1] ?? "",
    sans, clocks, accWhite: g.accuracies?.white ?? null, accBlack: g.accuracies?.black ?? null,
  };
}
export async function GET(req: NextRequest) {
  const username = (req.nextUrl.searchParams.get("username") ?? "").trim().toLowerCase();
  if (!/^[a-z0-9_-]{2,40}$/.test(username)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const fresh = req.nextUrl.searchParams.get("fresh") === "1";
  const headers = { "Cache-Control": fresh ? "no-store" : "public, s-maxage=3600, stale-while-revalidate=86400" };
  const hit = cache.get(username);
  if (hit && Date.now() - hit.at < (fresh ? FRESH_AFTER : TTL)) return NextResponse.json(hit.body, { headers });
  if (limited(req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local"))
    return NextResponse.json({ error: "busy" }, { status: 429 });
  try {
    const base = `https://api.chess.com/pub/player/${username}`;
    const profile = await getJson(base, fresh);
    const [stats, archivesRes, puzzle] = await Promise.all([
      getJson(`${base}/stats`, fresh), getJson(`${base}/games/archives`, fresh),
      getJson("https://api.chess.com/pub/puzzle", fresh).catch(() => null),
    ]);
    // Newest months first, a few at a time, until there are enough games.
    const archives: string[] = [...(archivesRes.archives ?? [])].reverse();
    const games: ReturnType<typeof compact>[] = [];
    let failed = 0, i = 0;
    for (; i < archives.length && games.length < MAX_GAMES; i += 4) {
      const months = await Promise.allSettled(archives.slice(i, i + 4).map((url) => getJson(url, fresh)));
      for (const m of months) {
        if (m.status === "rejected") { failed++; continue; }
        for (const g of [...(m.value.games ?? [])].reverse()) if (g.rules === "chess") games.push(compact(g));
      }
    }
    if (failed && !games.length) throw new Upstream(502);
    const capped = games.length > MAX_GAMES || i < archives.length;
    const body = {
      username: profile.username, fetchedAt: new Date().toISOString(), profile, stats,
      games: games.slice(0, MAX_GAMES), capped,
      dailyPuzzle: puzzle ? { title: puzzle.title, fen: puzzle.fen, pgn: puzzle.pgn, url: puzzle.url } : null,
    };
    // A partial download is not remembered, so the next try can complete it.
    if (!failed) {
      cache.delete(username); cache.set(username, { at: Date.now(), body });
      if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value!);
    }
    return NextResponse.json(body, { headers: failed ? { "Cache-Control": "no-store" } : headers });
  } catch (e) {
    const status = e instanceof Upstream ? e.status : 502;
    if (status === 404) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (status === 429) return NextResponse.json({ error: "busy" }, { status: 429 });
    console.error("chesscom", e);
    return NextResponse.json({ error: "upstream" }, { status: 502 });
  }
}
