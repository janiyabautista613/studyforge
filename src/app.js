// StudyForge UI: wires the on-device AI engine to the page.
import { extractKeyTerms, summarize, extractDates } from "./nlp.js";
import { buildPlan, sm2, GRADE_TO_QUALITY } from "./planner.js";
import { makeFlashcards, makeQuiz } from "./cards.js";
import { answerQuestion } from "./tutor.js";
import { getProgress, recordReview, recordQuiz, resetProgress, touchDay } from "./store.js";
import { SAMPLE_NOTES, SAMPLE_EXAM_DATE } from "./sample.js";

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let analysis = null; // { text, terms, summary, dates }
let cards = [];
let cardIdx = 0;
let cardState = {};
let quiz = [];
let quizAnswered = 0;
let quizCorrect = 0;

// ---- Tabs ----
document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    $("tab-" + btn.dataset.tab).classList.add("active");
    if (btn.dataset.tab === "progress") renderProgress();
  });
});
function goTab(name) {
  document.querySelector(`.tab[data-tab="${name}"]`).click();
}

// ---- Streak ----
function renderStreak() {
  $("streakNum").textContent = getProgress().streak;
}
renderStreak();

// ---- Analyze ----
function analyze(text) {
  const trimmed = (text || "").trim();
  if (trimmed.length < 40) {
    $("analyzeStatus").textContent = "Paste a bit more first — at least a paragraph of notes.";
    return null;
  }
  const terms = extractKeyTerms(trimmed, 12);
  const summary = summarize(trimmed, 3);
  const dates = extractDates(trimmed);
  const words = trimmed.split(/\s+/).length;
  analysis = { text: trimmed, terms, summary, dates };
  $("analysis").hidden = false;
  $("statWords").textContent = words;
  $("statTopics").textContent = terms.length;
  $("statDates").textContent = dates.length;
  $("statRead").textContent = Math.max(1, Math.round(words / 200)) + " min";
  $("topicsBox").innerHTML = terms.map((t) => `<span class="chip">${escapeHtml(t.term)}</span>`).join("");
  $("summaryBox").innerHTML =
    "<strong>Summary</strong><br>" + summary.map(escapeHtml).join(" ");
  const examInput = $("examDate");
  const latest = dates[dates.length - 1];
  if (latest && !examInput.value) {
    examInput.value = latest.date.toISOString().slice(0, 10);
  }
  $("analyzeStatus").textContent = `Found ${terms.length} key topics and ${dates.length} deadline${dates.length === 1 ? "" : "s"}.`;
  touchDay();
  renderStreak();
  return analysis;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

$("analyzeBtn").addEventListener("click", () => analyze($("notesInput").value));
$("sampleBtn").addEventListener("click", () => {
  $("notesInput").value = SAMPLE_NOTES;
  $("examDate").value = SAMPLE_EXAM_DATE;
  analyze(SAMPLE_NOTES);
});
$("clearBtn").addEventListener("click", () => {
  $("notesInput").value = "";
  $("analysis").hidden = true;
  $("analyzeStatus").textContent = "";
  analysis = null;
});
$("fileInput").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  $("notesInput").value = await f.text();
  analyze($("notesInput").value);
});

// ---- Plan ----
$("planBtn").addEventListener("click", () => {
  if (!analysis) {
    $("planOut").innerHTML = '<p class="empty">Analyze your notes first — the plan is built from your topics and deadlines.</p>';
    goTab("plan");
    return;
  }
  const mins = Math.max(10, Math.min(180, parseInt($("minsPerDay").value, 10) || 30));
  const plan = buildPlan(analysis.terms, analysis.dates, $("examDate").value || null, mins);
  if (!plan.length) {
    $("planOut").innerHTML = '<p class="empty">No sessions to schedule — add an exam date or more notes.</p>';
    return;
  }
  $("planOut").innerHTML = plan
    .map(
      (d) =>
        `<div class="plan-day"><span class="plan-date">${escapeHtml(d.date)}${d.due ? ' <span class="plan-due">● due</span>' : ""}</span><span class="plan-task">${d.tasks.map(escapeHtml).join(" · ")}</span></div>`
    )
    .join("") +
    `<p class="status" style="margin-top:10px">Sessions use 25-minute focus blocks with spaced reviews 1, 3 and 7 days after first learning — the SM-2 schedule.</p>`;
  touchDay();
  renderStreak();
});

// ---- Flashcards ----
$("cardsBtn").addEventListener("click", () => {
  if (!analysis) {
    $("cardsStatus").textContent = "Analyze your notes first.";
    return;
  }
  cards = makeFlashcards(analysis.text, analysis.terms, 14);
  cardState = {};
  cardIdx = 0;
  $("cardsStatus").textContent = `${cards.length} cards generated. Click a card to flip it, then grade yourself.`;
  showCard();
  touchDay();
  renderStreak();
});

function showCard() {
  const box = $("cardBox");
  if (!cards.length) {
    box.innerHTML = '<p class="empty">No cards yet. Generate them from your notes.</p>';
    $("gradeRow").hidden = true;
    return;
  }
  const c = cards[cardIdx];
  const state = cardState[c.id] || {};
  box.innerHTML = `
    <div class="flashcard" id="flashcard">
      <div class="q">${escapeHtml(c.question)}</div>
      <div class="a" id="cardAnswer">${escapeHtml(c.answer)}</div>
      <div class="flip-hint">Click to reveal the answer</div>
    </div>
    <div class="card-meta">Card ${cardIdx + 1} of ${cards.length} · ${escapeHtml(c.kind)} · ${state.nextReview ? "next review " + state.nextReview : "not reviewed yet"}</div>`;
  $("gradeRow").hidden = true;
  $("flashcard").addEventListener("click", () => {
    $("cardAnswer").classList.add("show");
    $("gradeRow").hidden = false;
  });
}

document.querySelectorAll(".grade").forEach((btn) => {
  btn.addEventListener("click", () => {
    const c = cards[cardIdx];
    if (!c) return;
    const grade = parseInt(btn.dataset.grade, 10);
    const quality = GRADE_TO_QUALITY[grade];
    cardState[c.id] = sm2(cardState[c.id] || { id: c.id }, quality);
    recordReview(c.id, quality);
    renderStreak();
    cardIdx = (cardIdx + 1) % cards.length;
    showCard();
  });
});

// ---- Quiz ----
$("quizBtn").addEventListener("click", () => {
  if (!analysis) {
    $("quizScore").textContent = "Analyze your notes first.";
    return;
  }
  quiz = makeQuiz(analysis.text, analysis.terms, 5);
  quizAnswered = 0;
  quizCorrect = 0;
  $("quizScore").textContent = "";
  renderQuiz();
  touchDay();
  renderStreak();
});

function renderQuiz() {
  const box = $("quizBox");
  if (!quiz.length) {
    box.innerHTML = '<p class="empty">Could not build a quiz from these notes — try pasting more material.</p>';
    return;
  }
  box.innerHTML = quiz
    .map(
      (q, i) => `
    <div class="quiz-item" data-i="${i}">
      <div class="quiz-q">${i + 1}. ${escapeHtml(q.stem)}</div>
      ${q.options.map((o) => `<button class="quiz-opt" data-opt="${escapeHtml(o)}">${escapeHtml(o)}</button>`).join("")}
      <div class="quiz-feedback" hidden></div>
    </div>`
    )
    .join("");
  box.querySelectorAll(".quiz-item").forEach((item) => {
    const i = parseInt(item.dataset.i, 10);
    const q = quiz[i];
    let done = false;
    item.querySelectorAll(".quiz-opt").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (done) return;
        done = true;
        const correct = btn.dataset.opt === q.answer;
        item.querySelectorAll(".quiz-opt").forEach((b) => {
          b.disabled = true;
          if (b.dataset.opt === q.answer) b.classList.add("correct");
          else if (b === btn) b.classList.add("wrong");
        });
        const fb = item.querySelector(".quiz-feedback");
        fb.hidden = false;
        fb.textContent = (correct ? "Correct! " : "Not quite — the answer is " + q.answer + ". ") + q.explanation;
        quizAnswered += 1;
        if (correct) quizCorrect += 1;
        if (quizAnswered === quiz.length) {
          $("quizScore").textContent = `Score: ${quizCorrect}/${quiz.length}`;
          recordQuiz(quizCorrect, quiz.length);
          renderStreak();
          renderProgress();
        }
      });
    });
  });
}

// ---- Tutor ----
function askTutor() {
  const input = $("chatInput");
  const q = input.value.trim();
  if (!q) return;
  const log = $("chatLog");
  log.insertAdjacentHTML("beforeend", `<div class="chat-msg user">${escapeHtml(q)}</div>`);
  input.value = "";
  const answer = analysis
    ? answerQuestion(q, analysis.text, $("simpleToggle").checked)
    : "Paste your notes and press Analyze first, then ask me anything about them.";
  log.insertAdjacentHTML("beforeend", `<div class="chat-msg tutor">${escapeHtml(answer)}</div>`);
  log.scrollTop = log.scrollHeight;
  touchDay();
  renderStreak();
}
$("chatSend").addEventListener("click", askTutor);
$("chatInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") askTutor();
});

// ---- Progress ----
function renderProgress() {
  const p = getProgress();
  const mastered = Object.keys(p.mastered).length;
  $("progressOut").innerHTML = `
    <div class="progress-row"><span>Study streak</span><strong>${p.streak} day${p.streak === 1 ? "" : "s"}</strong></div>
    <div class="progress-row"><span>Flashcard reviews</span><strong>${p.reviews}</strong></div>
    <div class="progress-row"><span>Cards mastered</span><strong>${mastered}</strong></div>
    <div class="progress-row"><span>Quizzes taken</span><strong>${p.quizTaken}</strong></div>
    <div class="progress-row"><span>Best quiz score</span><strong>${p.quizBest}%</strong></div>
    <p class="status">Mastery</p>
    <div class="bar"><div style="width:${Math.min(100, mastered * 12)}%"></div></div>`;
}
renderProgress();
$("resetProgress").addEventListener("click", () => {
  resetProgress();
  renderProgress();
  renderStreak();
});

// Exposed for automated tests / screenshots.
window.__studyforge = {
  analyze,
  get analysis() {
    return analysis;
  },
  get cards() {
    return cards;
  },
  get quiz() {
    return quiz;
  },
};
window.__shotReady = true;
