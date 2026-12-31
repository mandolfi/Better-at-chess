import { chromium } from "playwright-core";
import fs from "node:fs";
const BASE = "http://localhost:3100";
fs.mkdirSync("qa", { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", (e) => errors.push(String(e)));
const shot = async (name) => { await page.screenshot({ path: `qa/${name}.png` }); console.log("shot", name); };
const overflow = async (label) => {
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  console.log("overflow", label, w, w <= 390 ? "OK" : "OVERFLOW!");
};
const boardBox = async () => page.evaluate(() => {
  const b = document.querySelector(".board").getBoundingClientRect();
  return { x: b.x, y: b.y, w: b.width, h: b.height };
});

await page.goto(BASE, { waitUntil: "networkidle" });
await page.fill('input[type="text"]', process.env.QA_USER || "");
await page.click("text=Analyse");
await page.waitForFunction(() => document.body.innerText.includes("766"), { timeout: 120000 });
await page.waitForTimeout(600);
await shot("20-home-en"); await overflow("home-en");
console.log("coach exact error:", (await page.locator(".coach-now .exact-error").innerText().catch(() => "NONE")));

// Scotch explanation in Learn (EN), then IT
await page.click("nav.tabs button:nth-child(4)");
await page.waitForTimeout(500);
const scotch = page.locator(".opening-card", { hasText: "Scotch" }).first();
await scotch.locator("summary").first().click();
await page.waitForTimeout(400);
console.log("scotch exact error EN:", await scotch.locator(".exact-error").innerText().catch(() => "NONE"));
await scotch.locator(".explain details summary").click();
await page.waitForTimeout(400);
await scotch.scrollIntoViewIfNeeded();
await shot("21-scotch-explain-en"); await overflow("learn-en");
await page.click("text=IT");
await page.waitForTimeout(500);
const scotchIt = page.locator(".opening-card", { hasText: "Scozzese" }).first();
await scotchIt.scrollIntoViewIfNeeded();
console.log("scotch exact error IT:", await scotchIt.locator(".exact-error").innerText().catch(() => "NONE"));
await shot("22-scotch-explain-it");
// drill from explanation train button
await scotchIt.locator(".explain button.primary").click();
await page.waitForTimeout(600);
await shot("23-drill-it"); await overflow("drill-it");
console.log("drill board", JSON.stringify(await boardBox()));

// Play: immersive game, bot delay, undo during thinking
await page.click("nav.tabs button:nth-child(3)");
await page.waitForTimeout(500);
await page.click(".command-bar button:first-child"); // Options
await page.waitForTimeout(400);
await page.click(".sheet button.primary"); // New game
await page.waitForTimeout(600);
await shot("24-play-immersive"); await overflow("play");
const box1 = await boardBox();
await page.click('button[aria-label="e2"]');
await page.click('button[aria-label="e4"]');
await page.waitForTimeout(700);
const thinkingVisible = await page.locator(".thinking").count();
console.log("thinking indicator after move:", thinkingVisible);
await shot("25-play-thinking");
const box2 = await boardBox();
console.log("board stable during thinking:", JSON.stringify(box1) === JSON.stringify(box2), JSON.stringify(box2));
// undo while bot thinking -> no ghost move
await page.click(".command-bar button:nth-child(4)");
await page.waitForTimeout(5000);
const movesAfterUndo = await page.locator(".movelist").innerText();
console.log("movelist after undo+5s (expect empty):", JSON.stringify(movesAfterUndo.trim()));
await page.click('button[aria-label="e2"]');
await page.click('button[aria-label="e4"]');
const t0 = Date.now();
await page.waitForFunction(() => document.querySelector(".movelist").textContent.trim().split(/\s+/).length >= 3, { timeout: 15000 });
console.log("bot reply delay ms:", Date.now() - t0);
await page.waitForTimeout(500);
await shot("26-play-after-bot");

// Report wave cursor: two positions + tap to jump
await page.click("nav.tabs button:nth-child(2)");
await page.waitForTimeout(600);
await page.locator("text=Report").first().click();
await page.waitForTimeout(2500);
for (let i = 0; i < 6; i++) { await page.click("text=Avanti"); await page.waitForTimeout(150); }
await page.waitForTimeout(400);
const cursor1 = await page.getByTestId("wave-cursor").getAttribute("x1");
await shot("27-report-wave-early");
const svg = page.locator(".eval-graph");
await svg.scrollIntoViewIfNeeded();
await page.evaluate(() => window.scrollBy(0, -220));
await page.waitForTimeout(300);
const bb = await svg.boundingBox();
console.log("wave bbox", JSON.stringify(bb));
await page.mouse.click(bb.x + bb.width * 0.8, bb.y + bb.height / 2);
await page.waitForTimeout(500);
const cursor2 = await page.getByTestId("wave-cursor").getAttribute("x1");
console.log("wave cursor x before/after tap:", cursor1, cursor2);
await shot("28-report-wave-late"); await overflow("report");
console.log("wave label:", await page.locator(".wave-label span").first().innerText());

// DE overflow on home + play command bar
await page.click("text=Chiudi");
await page.click("text=DE");
await page.waitForTimeout(400);
await page.click("nav.tabs button:nth-child(1)");
await page.waitForTimeout(500);
await shot("29-home-de"); await overflow("home-de");
await page.click("nav.tabs button:nth-child(3)");
await page.waitForTimeout(500);
await shot("30-play-de"); await overflow("play-de");
console.log("command bar DE:", (await page.locator(".command-bar").innerText()).replace(/\n/g, " | "));
console.log("console errors:", errors.length, errors.slice(0, 3));
await browser.close();
