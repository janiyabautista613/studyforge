// StudyForge screenshots: serves the app locally, drives it through four
// states in Chromium, saves 4 JPEG shots into screenshots/.
// Run: node tools/shoot.mjs
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { chromium } from "playwright";

const appDir = "/home/hatch/workspace/slay-hacks";
const outDir = "/home/hatch/workspace/slay-hacks/screenshots";
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };

const server = createServer(async (req, res) => {
  const path = req.url.split("?")[0].split("#")[0] || "/";
  const file = join(appDir, path === "/" ? "index.html" : decodeURIComponent(path));
  try {
    const data = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

await page.goto(base, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 15000 });
await page.click("#sampleBtn");
await page.waitForTimeout(400);

// 1. Analysis: topics + summary
await page.screenshot({ path: join(outDir, "1-analysis.jpg"), type: "jpeg", quality: 85 });
console.log("1-analysis.jpg");

// 2. Study plan
await page.click('[data-tab="plan"]');
await page.click("#planBtn");
await page.waitForTimeout(400);
await page.screenshot({ path: join(outDir, "2-plan.jpg"), type: "jpeg", quality: 85 });
console.log("2-plan.jpg");

// 3. Flashcards (flipped, showing the answer + grades)
await page.click('[data-tab="cards"]');
await page.click("#cardsBtn");
await page.waitForTimeout(400);
await page.click("#flashcard");
await page.waitForTimeout(300);
await page.screenshot({ path: join(outDir, "3-flashcards.jpg"), type: "jpeg", quality: 85 });
console.log("3-flashcards.jpg");

// 4. Quiz + tutor answer
await page.click('[data-tab="quiz"]');
await page.click("#quizBtn");
await page.waitForTimeout(400);
await page.screenshot({ path: join(outDir, "4-quiz.jpg"), type: "jpeg", quality: 85 });
console.log("4-quiz.jpg");

await page.click('[data-tab="tutor"]');
await page.fill("#chatInput", "What is photosynthesis?");
await page.click("#chatSend");
await page.waitForTimeout(400);
await page.screenshot({ path: join(outDir, "5-tutor.jpg"), type: "jpeg", quality: 85 });
console.log("5-tutor.jpg");

console.log("errors:", errors.length ? errors.join(" | ") : "none");
await browser.close();
server.close();
console.log("done");
