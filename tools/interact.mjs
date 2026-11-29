// StudyForge browser interaction test: serves the app locally, drives every
// feature in Chromium, asserts the UI updates, and reports console errors.
// Run: node tools/interact.mjs
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { chromium } from "playwright";

const appDir = "/home/hatch/workspace/slay-hacks";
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
page.on("pageerror", (e) => errors.push("pageerror: " + String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });

let pass = 0, fail = 0;
function check(name, cond, extra = "") {
  if (cond) { pass++; console.log("PASS", name); }
  else { fail++; console.log("FAIL", name, extra); }
}

await page.goto(base, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 15000 });
check("app loads", true);

// 1. Load sample + analyze
await page.click("#sampleBtn");
await page.waitForTimeout(300);
const topics = await page.$$eval("#topicsBox .chip", (els) => els.map((e) => e.textContent));
check("analysis shows key topics", topics.length >= 8, topics.join(", "));
check("topics include photosynthesis", topics.some((t) => t.includes("photosynthesis")), topics.join(", "));
const summary = await page.textContent("#summaryBox");
check("summary shown and mentions photosynthesis", /photosynthesis/i.test(summary), summary.slice(0, 120));
const statDates = await page.textContent("#statDates");
check("3 deadlines found", statDates.trim() === "3", statDates);

// 2. Study plan
await page.click('[data-tab="plan"]');
await page.click("#planBtn");
await page.waitForTimeout(300);
const planText = await page.textContent("#planOut");
check("plan has Learn tasks", /Learn:/.test(planText), planText.slice(0, 200));
check("plan has Review tasks", /Review:/.test(planText));
check("plan marks exam day", /Exam day/.test(planText));
check("plan includes due dates", /Due:/.test(planText));

// 3. Flashcards
await page.click('[data-tab="cards"]');
await page.click("#cardsBtn");
await page.waitForTimeout(300);
const cardQ = await page.textContent("#cardBox .flashcard .q");
check("flashcard shows a question", cardQ && cardQ.length > 10, cardQ || "");
await page.click("#flashcard");
await page.waitForTimeout(200);
const answerVisible = await page.$eval("#cardAnswer", (el) => el.classList.contains("show"));
check("clicking card reveals answer", answerVisible);
const gradeVisible = await page.$eval("#gradeRow", (el) => !el.hidden);
check("grading buttons appear after flip", gradeVisible);
await page.click('.grade[data-grade="2"]');
await page.waitForTimeout(200);
const nextQ = await page.textContent("#cardBox .flashcard .q");
check("grading advances to next card", nextQ !== cardQ);

// 4. Quiz
await page.click('[data-tab="quiz"]');
await page.click("#quizBtn");
await page.waitForTimeout(300);
const quizQs = await page.$$eval(".quiz-item", (els) => els.length);
check("quiz has 5 questions", quizQs === 5, String(quizQs));
const opts = await page.$$eval(".quiz-item:first-child .quiz-opt", (els) => els.length);
check("each question has 4 options", opts === 4, String(opts));
// Answer all questions (click first option each time) and check score appears.
for (let i = 0; i < 5; i++) {
  await page.click(`.quiz-item:nth-child(${i + 1}) .quiz-opt`);
  await page.waitForTimeout(120);
}
const score = await page.textContent("#quizScore");
check("quiz score shown after finishing", /Score: \d\/5/.test(score), score);

// 5. Tutor
await page.click('[data-tab="tutor"]');
await page.fill("#chatInput", "What is photosynthesis?");
await page.click("#chatSend");
await page.waitForTimeout(300);
const chat = await page.textContent("#chatLog");
check("tutor answers from notes", /photosynthesis is the process/i.test(chat), chat.slice(-200));
await page.fill("#chatInput", "What is quantum chromodynamics?");
await page.click("#chatSend");
await page.waitForTimeout(300);
const chat2 = await page.textContent("#chatLog");
check("tutor admits when not in notes", /could not find/i.test(chat2));

// 6. Progress — values must reflect what just happened (regression test:
// recordReview/recordQuiz used to lose their own updates).
await page.click('[data-tab="progress"]');
await page.waitForTimeout(200);
const prog = await page.textContent("#progressOut");
const progRows = await page.$$eval("#progressOut .progress-row", (els) =>
  els.map((e) => e.textContent.replace(/\s+/g, " ").trim())
);
check("progress shows reviews", /Flashcard reviews/.test(prog));
check("progress shows quiz taken", /Quizzes taken/.test(prog));
check("progress records 1 quiz taken", progRows.some((r) => r.startsWith("Quizzes taken") && r.endsWith("1")), progRows.join(" | "));
check("progress records 1-day streak", progRows.some((r) => r.startsWith("Study streak") && r.includes("1 day")), progRows.join(" | "));
check("progress records 1 flashcard review", progRows.some((r) => r.startsWith("Flashcard reviews") && r.endsWith("1")), progRows.join(" | "));

// 7. Non-blank canvas check: the page renders real content.
const text = await page.evaluate(() => document.body.innerText.length);
check("page renders substantial text", text > 500, String(text));

console.log("console/page errors:", errors.length ? errors.join(" | ") : "none");
console.log(`\n${pass} passed, ${fail} failed`);
await browser.close();
server.close();
process.exit(fail || errors.length ? 1 : 0);
