import { chromium } from "playwright-core";
import fs from "node:fs";
const BASE = "http://localhost:3100";
fs.mkdirSync("qa", { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", (e) => errors.push(String(e)));
const shot = async (name) => { await page.screenshot({ path: `qa/${name}.png`, fullPage: false }); console.log("shot", name); };
const overflow = async (label) => {
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  console.log("overflow", label, w, w <= 390 ? "OK" : "OVERFLOW!");
};
await page.goto(BASE, { waitUntil: "networkidle" });
await shot("01-home-en-empty"); await overflow("home-en");
// nonexistent user
await page.fill('input[type="text"]', "nonexistent-user-zzz-123");
await page.click("text=Analyse");
await page.waitForTimeout(3500);
console.log("bad user error shown:", await page.locator('[role="alert"]').count());
await shot("02-bad-user");
// real user
await page.fill('input[type="text"]', process.env.QA_USER || "");
const t0 = Date.now();
await page.click("text=Analyse");
await page.waitForSelector("text=766", { timeout: 120000 });
console.log("load user ms:", Date.now() - t0);
await page.waitForTimeout(800);
await shot("03-home-en"); await overflow("home-en-loaded");
console.log("coach text:", (await page.locator(".coach-now").innerText()).split("\n").slice(0, 3).join(" | "));
// analysis
await page.click("nav.tabs button:nth-child(2)");
await page.waitForTimeout(600);
await shot("04-analysis-en"); await overflow("analysis");
const t1 = Date.now();
await page.click("text=Analyse errors");
await page.waitForSelector(".stats-row strong", { timeout: 120000 });
await page.waitForFunction(() => !document.body.innerText.includes("Analysing"), { timeout: 120000 }).catch(() => {});
console.log("phase analysis ms:", Date.now() - t1);
await shot("05-analysis-phase");
// report from recent game
await page.locator("text=Report").first().click();
await page.waitForTimeout(2500);
await shot("06-report-en"); await overflow("report");
console.log("report has accuracy:", (await page.locator("body").innerText()).includes("Accuracy"));
await page.click("text=Close");
// play with tutor
await page.click("nav.tabs button:nth-child(3)");
await page.waitForTimeout(400);
await page.click("text=New game");
await page.waitForTimeout(500);
const bbox1 = await page.locator(".board").boundingBox();
await page.click('button[aria-label="e2"]');
await page.click('button[aria-label="e4"]');
await page.waitForTimeout(1500);
const bbox2 = await page.locator(".board").boundingBox();
console.log("board bbox before/after:", JSON.stringify(bbox1), JSON.stringify(bbox2));
console.log("tutor:", (await page.locator(".tutor-box").innerText()).replace(/\n/g, " | "));
await shot("07-play-tutor-en"); await overflow("play");
// blunder attempt: move queen out early repeatedly? try Qh5 then see
await page.click('button[aria-label="d1"]');
await page.click('button[aria-label="h5"]');
await page.waitForTimeout(1500);
await shot("08-play-move2");
const rethink = page.locator("button", { hasText: "Rethink" });
if (await rethink.count()) { console.log("anti-blunder sheet shown"); await rethink.first().click(); await page.waitForTimeout(400); }
// learn drill
await page.click("nav.tabs button:nth-child(4)");
await page.waitForTimeout(500);
await shot("09-learn-en"); await overflow("learn");
const scotch = page.locator("details.opening-card", { hasText: "Scotch" }).first();
await scotch.locator("summary").first().click();
await page.waitForTimeout(300);
await scotch.locator("button", { hasText: "Drill" }).first().click();
await page.waitForTimeout(500);
console.log("drill feedback area:", (await page.locator("body").innerText()).includes("Find the repertoire move"));
// drill as black: white played e4, correct e5
await page.click('button[aria-label="e7"]');
await page.click('button[aria-label="e5"]');
await page.waitForTimeout(900);
console.log("drill after e5:", (await page.locator("body").innerText()).match(/Correct!|Not the repertoire/)?.[0]);
await shot("10-drill-scotch");
// wrong drill move test: restart drill, play f6 line later is complex; check puzzles
await page.click("nav.tabs button:nth-child(5)");
await page.waitForTimeout(600);
await shot("11-puzzles-en"); await overflow("puzzles");
// languages
await page.click("text=IT");
await page.waitForTimeout(400);
await page.click("nav.tabs button:nth-child(1)");
await page.waitForTimeout(400);
await shot("12-home-it"); await overflow("home-it");
console.log("IT coach:", (await page.locator(".coach-now").innerText()).split("\n").slice(0, 2).join(" | "));
await page.click("text=DE");
await page.waitForTimeout(400);
await shot("13-home-de"); await overflow("home-de");
console.log("DE coach:", (await page.locator(".coach-now").innerText()).split("\n").slice(0, 2).join(" | "));
await page.click("nav.tabs button:nth-child(3)");
await page.waitForTimeout(400);
await shot("14-play-de"); await overflow("play-de");
await page.click("nav.tabs button:nth-child(2)");
await page.waitForTimeout(400);
await shot("15-analysis-de"); await overflow("analysis-de");
// language persists after reload
await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(1500);
console.log("after reload DE persisted:", (await page.locator("body").innerText()).includes("Jetzt lernen") || (await page.locator("body").innerText()).includes("Analysieren"));
console.log("console errors:", errors.length, errors.slice(0, 5));
await browser.close();
