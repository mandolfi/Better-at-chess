import { afterEach, test, vi } from "vitest";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { GET } from "../app/api/chesscom/route";

const pgn = '[ECO "C50"]\n\n1. e4 {[%clk 0:09:58]} 1... e5 {[%clk 0:09:55]} 1-0';
const g = (i: number) => ({ uuid: String(i), rules: "chess", pgn, end_time: i, time_class: "rapid", time_control: "600",
  white: { username: "a", rating: 1, result: "win" }, black: { username: "b", rating: 1, result: "resigned" } });
function stub(months: number, perMonth: number, broken: number[] = [], profileStatus = 200) {
  vi.stubGlobal("fetch", async (url: string) => {
    const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    if (url.endsWith("/archives")) return reply({ archives: Array.from({ length: months }, (_, i) => `https://x/m/${i}`) });
    const m = /\/m\/(\d+)$/.exec(url);
    if (m) return broken.includes(+m[1]) ? reply({}, 500) : reply({ games: Array.from({ length: perMonth }, (_, i) => g(+m[1] * perMonth + i)) });
    if (/\/player\/[^/]+$/.test(url)) return reply({ username: "tester" }, profileStatus);
    return reply({});
  });
}
const call = async (user: string) => {
  const r = await GET(new NextRequest(`http://localhost/api/chesscom?username=${user}`, { headers: { "x-forwarded-for": user } }));
  return { status: r.status, body: await r.json() };
};
afterEach(() => vi.unstubAllGlobals());

test("keeps only the newest games when the history is huge", async () => {
  stub(40, 100);
  const { body } = await call("huge");
  assert.equal(body.games.length, 2500);
  assert.equal(body.capped, true);
  assert.equal(body.games[0].uuid, "3999", "newest first");
  assert.deepEqual(body.games[0].sans, ["e4", "e5"]);
});
test("one broken month does not lose the rest", async () => {
  stub(3, 2, [1]);
  const { status, body } = await call("broken");
  assert.equal(status, 200);
  assert.equal(body.games.length, 4);
});
test("unknown user and Chess.com trouble are told apart", async () => {
  stub(0, 0, [], 404);
  assert.equal((await call("nobody")).status, 404);
  stub(0, 0, [], 500);
  assert.equal((await call("down")).status, 502);
});
