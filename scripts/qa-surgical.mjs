import { chromium } from "playwright-core";
import fs from "node:fs";
const BASE = process.env.QA_BASE || "http://localhost:3100";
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

await page.goto(BASE, { waitUntil: "networkidle" });
await page.fill('input[type="text"]', process.env.QA_USER || "");
await page.click("text=Analyse");
await page.waitForFunction(() => document.body.innerText.includes("766"), { timeout: 120000 });
await page.waitForTimeout(600);
console.log("home title:", await page.locator(".screen-title").innerText());
console.log("username bar on home:", await page.locator(".user-row input").count());
await shot("40-home-top"); await overflow("home");
// scroll: username bar must go away (not sticky)
await page.evaluate(() => window.scrollTo(0, 700));
await page.waitForTimeout(400);
const barY = await page.evaluate(() => document.querySelector(".user-row").getBoundingClientRect().y);
console.log("username bar y after scroll (expect < 0):", Math.round(barY));
await shot("41-home-scrolled");
// analysis: no username bar, clear title, active tab
await page.click("nav.tabs button:nth-child(2)");
await page.waitForTimeout(600);
console.log("analysis title:", await page.locator(".screen-title").innerText());
console.log("username bar on analysis (expect 0):", await page.locator(".user-row input").count());
console.log("active tab:", await page.locator("nav.tabs button.on").innerText().then((s) => s.replace(/\n/g, " ")));
await shot("42-analysis-no-bar"); await overflow("analysis");
// Scotch explanation, simple Italian
await page.click("text=IT");
await page.waitForTimeout(400);
await page.click("nav.tabs button:nth-child(4)");
await page.waitForTimeout(600);
console.log("learn title:", await page.locator(".screen-title").innerText());
console.log("username bar on learn (expect 0):", await page.locator(".user-row input").count());
const scotch = page.locator(".opening-card", { hasText: "Scozzese" }).first();
await scotch.locator("summary").first().click();
await page.waitForTimeout(400);
await scotch.locator(".explain details summary").click();
await page.waitForTimeout(400);
await scotch.scrollIntoViewIfNeeded();
console.log("scotch explain IT:", (await scotch.locator(".explain").innerText()).replace(/\n+/g, " | ").slice(0, 420));
await shot("43-scotch-it-simple"); await overflow("learn-it");
// drill from explanation, back returns to provenance (Learn list here)
await scotch.locator(".explain button.primary").click();
await page.waitForTimeout(700);
console.log("drill back button:", await page.locator(".back-btn").first().innerText());
await shot("44-drill-back");
await page.locator(".back-btn").first().click();
await page.waitForTimeout(500);
console.log("after drill back, learn title:", await page.locator(".screen-title").innerText().catch(() => "NONE"));
// report: back button returns to Analysis
await page.click("nav.tabs button:nth-child(2)");
await page.waitForTimeout(600);
await page.locator("text=Report").first().click();
await page.waitForTimeout(2000);
console.log("report back button:", await page.locator(".back-btn").first().innerText());
await shot("45-report-back");
await page.locator(".back-btn").first().click();
await page.waitForTimeout(500);
console.log("after report back, title:", await page.locator(".screen-title").innerText().catch(() => "NONE"));
// DE home overflow
await page.click("text=DE");
await page.waitForTimeout(400);
await page.click("nav.tabs button:nth-child(1)");
await page.waitForTimeout(600);
console.log("home title DE:", await page.locator(".screen-title").innerText());
await shot("46-home-de"); await overflow("home-de");
console.log("console errors:", errors.length, errors.slice(0, 3));
await browser.close();
