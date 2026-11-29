// StudyForge demo video: serves the app locally, drives a scripted 6-scene
// walkthrough in Chromium with video recording. Scene lengths match the
// narration segments in demo/segN.mp3 (plus a small buffer).
// Run: node tools/record-demo.mjs  (prints the recorded video path)
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { chromium } from "playwright";

const appDir = "/home/hatch/workspace/slay-hacks";
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: "/home/hatch/workspace/slay-hacks/demo", size: { width: 1280, height: 720 } },
});
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

await page.goto(base, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 15000 });

// Scene 1 — intro + load sample + analyze (17s)
await sleep(2000);
await page.click("#sampleBtn");
await sleep(2500);
await page.click("#analyzeBtn");
await sleep(12500);

// Scene 2 — analysis: topics + summary (14s)
await page.evaluate(() => document.querySelector("#analysis")?.scrollIntoView({ block: "start" }));
await sleep(14000);

// Scene 3 — study plan (15s)
await page.click('[data-tab="plan"]');
await sleep(1000);
await page.click("#planBtn");
await sleep(3000);
await page.evaluate(() => document.querySelector("#planOut")?.scrollIntoView({ block: "start" }));
await sleep(11000);

// Scene 4 — flashcards + quiz (17s)
await page.click('[data-tab="cards"]');
await sleep(800);
await page.click("#cardsBtn");
await sleep(1500);
await page.click("#flashcard");
await sleep(1500);
await page.click('.grade[data-grade="2"]');
await sleep(1500);
await page.click('[data-tab="quiz"]');
await sleep(800);
await page.click("#quizBtn");
await sleep(1500);
// Answer all 5 questions correctly (read answers from the app state), so the
// score and the progress tab update for real.
await page.evaluate(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const quiz = window.__studyforge.quiz;
  for (let i = 0; i < quiz.length; i++) {
    const item = document.querySelectorAll(".quiz-item")[i];
    const btn = [...item.querySelectorAll(".quiz-opt")].find(
      (b) => b.textContent.trim() === quiz[i].answer
    );
    btn?.click();
    await wait(900);
  }
});
await sleep(2000);

// Scene 5 — AI tutor (16s)
await page.click('[data-tab="tutor"]');
await sleep(800);
await page.fill("#chatInput", "What is photosynthesis?");
await page.click("#chatSend");
await sleep(5000);
await page.fill("#chatInput", "When is the midterm?");
await page.click("#chatSend");
await sleep(9000);

// Scene 6 — progress + close (16s)
await page.click('[data-tab="progress"]');
await sleep(2000);
await page.evaluate(() => document.querySelector("#progressOut")?.scrollIntoView({ block: "start" }));
await sleep(14000);

const videoPath = await page.video().path();
await ctx.close();
await browser.close();
server.close();
console.log("VIDEO:", videoPath);
console.log("errors:", errors.length ? errors.join(" | ") : "none");
