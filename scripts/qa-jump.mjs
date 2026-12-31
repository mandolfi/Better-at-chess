// Regression QA: the board (and commands) must not move a single pixel
// after a move, in any context. Cause of the 2026-12-31 regression: the
// "bot thinking" pill squeezed the long anti-blunder bot name onto two
// lines, growing the bar above the board by 16.5px on every move.
import { chromium } from "playwright-core";
import fs from "node:fs";
const BASE = process.env.QA_BASE || "http://localhost:3100";
fs.mkdirSync("qa", { recursive: true });
const browser = await chromium.launch();
let failures = 0;
let prev = null;
async function measure(page, label, { reset = false } = {}) {
  const m = await page.evaluate(() => {
    const r = document.querySelector(".board")?.getBoundingClientRect();
    const q = (s) => { const el = document.querySelector(s); if (!el) return null; const b = el.getBoundingClientRect(); return { y: +b.y.toFixed(1), h: +b.height.toFixed(1) }; };
    return {
      boardY: r ? +r.y.toFixed(1) : null, boardX: r ? +r.x.toFixed(1) : null,
      boardW: r ? +r.width.toFixed(1) : null, boardH: r ? +r.height.toFixed(1) : null,
      scrollY: +window.scrollY.toFixed(1), docH: document.documentElement.scrollHeight,
      playerTop: q(".player-bar"), tutor: q(".tutor-box"), commands: q(".command-bar"),
      thinking: !!document.querySelector(".thinking"),
    };
  });
  let verdict = "";
  if (!reset && prev) {
    const dY = +(m.boardY - prev.boardY).toFixed(1);
    const dS = +(m.scrollY - prev.scrollY).toFixed(1);
    const dC = m.commands && prev.commands ? +(m.commands.y - prev.commands.y).toFixed(1) : 0;
    const ok = dY === 0 && dS === 0 && dC === 0;
    if (!ok) failures++;
    verdict = ` ΔboardY=${dY} Δscroll=${dS} ΔcommandsY=${dC} ${ok ? "OK" : "*** JUMP ***"}`;
  }
  console.log(label, JSON.stringify(m), verdict);
  prev = m; return m;
}
async function tapSq(page, sq) {
  const box = await page.locator(`.board button[aria-label="${sq}"]`).boundingBox();
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}
async function newPage(height, lang = "it") {
  const ctx = await browser.newContext({
    viewport: { width: 390, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
    userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36",
  });
  await ctx.addInitScript((l) => {
    localStorage.setItem("better-at-chess-v1", JSON.stringify({
      username: "", lang: l, puzzleRating: 800, puzzlesSolved: 0, puzzlesTried: 0,
      mastery: {}, personalPuzzles: [], botGames: [], completedSteps: [], lessonsDone: [],
    }));
  }, lang);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { failures++; console.log("PAGEERROR", String(e)); });
  page.on("console", (msg) => { if (msg.type() === "error") { failures++; console.log("CONSOLE", msg.text()); } });
  return { ctx, page };
}

// Play vs anti-blunder bot (coach bot, longest name), all tutor modes
for (const tutor of ["guide", "hints", "off"]) {
  for (const height of [844, 700]) {
    console.log(`\n=== PLAY antiblunder tutor=${tutor} 390x${height} IT ===`);
    const { ctx, page } = await newPage(height);
    await page.goto(BASE, { waitUntil: "networkidle" });
    await page.click("nav.tabs button:nth-child(3)");
    await page.waitForTimeout(400);
    await page.locator(".card select").first().selectOption("antiblunder");
    await page.locator(".card select").nth(2).selectOption(tutor);
    await page.locator(".card button.primary").click();
    await page.waitForTimeout(400);
    await measure(page, "start", { reset: true });
    if (tutor === "guide" && height === 844) await page.screenshot({ path: "qa/50-play-stable.png" });
    for (const [f, t] of [["e2", "e4"], ["g1", "f3"], ["f1", "c4"], ["d2", "d3"]]) {
      await tapSq(page, f); await page.waitForTimeout(120);
      await measure(page, `select ${f}`);
      await tapSq(page, t); await page.waitForTimeout(250);
      await measure(page, `after ${f}-${t} (thinking)`);
      if (tutor === "guide" && height === 844 && f === "e2") await page.screenshot({ path: "qa/51-play-thinking-stable.png" });
      await page.waitForTimeout(4800);
      await measure(page, `after bot reply to ${t}`);
    }
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(250);
    await measure(page, "scrolled bottom", { reset: true });
    await tapSq(page, "b1"); await page.waitForTimeout(120);
    await tapSq(page, "c3"); await page.waitForTimeout(250);
    await measure(page, "after Nb1-c3 scrolled (thinking)");
    await page.waitForTimeout(4800);
    await measure(page, "after bot reply scrolled");
    await ctx.close();
  }
}

// DE anti-blunder (longest labels) + overflow
console.log("\n=== PLAY antiblunder 390x844 DE ===");
{
  const { ctx, page } = await newPage(844, "de");
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.click("nav.tabs button:nth-child(3)");
  await page.waitForTimeout(400);
  await page.locator(".card select").first().selectOption("antiblunder");
  await page.locator(".card button.primary").click();
  await page.waitForTimeout(400);
  await measure(page, "start DE", { reset: true });
  await tapSq(page, "e2"); await page.waitForTimeout(120);
  await tapSq(page, "e4"); await page.waitForTimeout(250);
  await measure(page, "after e4 DE (thinking)");
  await page.screenshot({ path: "qa/52-play-de-stable.png" });
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  console.log("overflow DE", w, w <= 390 ? "OK" : "OVERFLOW!");
  if (w > 390) failures++;
  await page.waitForTimeout(4800);
  await measure(page, "after bot reply DE");
  await ctx.close();
}

// Drill: correct + wrong feedback
console.log("\n=== DRILL 390x700 IT ===");
{
  const { ctx, page } = await newPage(700);
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.click("nav.tabs button:nth-child(4)");
  await page.waitForTimeout(500);
  const card = page.locator(".opening-card").first();
  await card.locator("summary").first().click();
  await page.waitForTimeout(300);
  await card.locator(".variant-row button").nth(1).click();
  await page.waitForTimeout(500);
  await measure(page, "drill start", { reset: true });
  for (const [f, t] of [["e2", "e4"], ["g1", "f3"], ["d2", "d4"]]) {
    await tapSq(page, f); await page.waitForTimeout(120);
    await tapSq(page, t); await page.waitForTimeout(250);
    await measure(page, `drill after ${f}-${t}`);
    await page.waitForTimeout(1600);
    await measure(page, `drill after reply ${t}`);
  }
  await ctx.close();
}

// Puzzle: wrong then right (Rd8#)
console.log("\n=== PUZZLE 390x700 IT ===");
{
  const { ctx, page } = await newPage(700);
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.click("nav.tabs button:nth-child(5)");
  await page.waitForTimeout(600);
  await measure(page, "puzzle start", { reset: true });
  await tapSq(page, "d1"); await page.waitForTimeout(120);
  await tapSq(page, "d2"); await page.waitForTimeout(300);
  await measure(page, "puzzle wrong move");
  await tapSq(page, "d1"); await page.waitForTimeout(120);
  await tapSq(page, "d8"); await page.waitForTimeout(400);
  await measure(page, "puzzle solved");
  await ctx.close();
}

// Report navigation
console.log("\n=== REPORT 390x700 IT ===");
{
  const { ctx, page } = await newPage(700);
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.click("nav.tabs button:nth-child(3)");
  await page.waitForTimeout(400);
  await page.locator(".card button.primary").click();
  await page.waitForTimeout(400);
  await tapSq(page, "e2"); await page.waitForTimeout(120);
  await tapSq(page, "e4"); await page.waitForTimeout(4800);
  await tapSq(page, "g1"); await page.waitForTimeout(120);
  await tapSq(page, "f3"); await page.waitForTimeout(4800);
  await page.locator(".command-bar button").nth(1).click();
  await page.waitForTimeout(400);
  await page.locator("button.primary", { hasText: /Report/ }).click();
  await page.waitForTimeout(2500);
  // Bring nav buttons into view first (as the user's thumb would see them);
  // otherwise Playwright's click scrolls them into view and fakes a jump.
  await page.locator("section.card .row button").nth(3).scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await measure(page, "report open (nav in view)", { reset: true });
  for (let i = 0; i < 4; i++) {
    await page.locator("section.card .row button").nth(3).click();
    await page.waitForTimeout(350);
    await measure(page, `report next ${i + 1}`);
  }
  for (let i = 0; i < 4; i++) {
    await page.locator("section.card .row button").nth(1).click();
    await page.waitForTimeout(350);
    await measure(page, `report prev ${i + 1}`);
  }
  await ctx.close();
}
console.log(failures === 0 ? "\nALL STABLE: zero jumps" : `\nFAILURES: ${failures}`);
await browser.close();
process.exit(failures ? 1 : 0);
