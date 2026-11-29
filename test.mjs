// StudyForge engine tests — run with: node test.mjs
import { extractKeyTerms, summarize, extractDates, findDefinitions, splitSentences } from "./src/nlp.js";
import { sm2, buildPlan } from "./src/planner.js";
import { makeFlashcards, makeQuiz } from "./src/cards.js";
import { answerQuestion } from "./src/tutor.js";
import { SAMPLE_NOTES } from "./src/sample.js";

let pass = 0;
let fail = 0;
function check(name, cond, extra = "") {
  if (cond) {
    pass++;
    console.log("PASS", name);
  } else {
    fail++;
    console.log("FAIL", name, extra);
  }
}

const terms = extractKeyTerms(SAMPLE_NOTES, 12);
const termNames = terms.map((t) => t.term);
check("key terms include photosynthesis", termNames.some((t) => t.includes("photosynthesis")), termNames.join(", "));
check("key terms include chlorophyll", termNames.some((t) => t.includes("chlorophyll")), termNames.join(", "));
check("key terms include cellular respiration", termNames.some((t) => t.includes("cellular respiration")), termNames.join(", "));
check("key terms include mitochondria", termNames.some((t) => t.includes("mitochondria")), termNames.join(", "));
check("key terms are 8..12", terms.length >= 8 && terms.length <= 12, String(terms.length));

const summary = summarize(SAMPLE_NOTES, 3);
check("summary has 3 sentences", summary.length === 3, JSON.stringify(summary));
check("summary mentions photosynthesis", summary.join(" ").toLowerCase().includes("photosynthesis"));

const dates = extractDates(SAMPLE_NOTES, new Date("2026-11-29T00:00:00"));
check("dates found = 3", dates.length === 3, JSON.stringify(dates.map((d) => d.label)));
check("dates include Dec 12 midterm", dates.some((d) => d.date.getMonth() === 11 && d.date.getDate() === 12));
check("dates include Dec 18 final", dates.some((d) => d.date.getMonth() === 11 && d.date.getDate() === 18));
check("dates sorted ascending", dates.every((d, i) => i === 0 || d.date >= dates[i - 1].date));

const defs = findDefinitions(SAMPLE_NOTES);
check("definitions found >= 5", defs.length >= 5, String(defs.length));
check("definition of photosynthesis found", defs.some((d) => d.term.toLowerCase().includes("photosynthesis")));

const cards = makeFlashcards(SAMPLE_NOTES, terms, 14);
check("flashcards generated >= 8", cards.length >= 8, String(cards.length));
check("flashcards have cloze cards", cards.some((c) => c.kind === "cloze"));
check("flashcards have definition cards", cards.some((c) => c.kind === "definition"));
check("cloze question contains blank", cards.filter((c) => c.kind === "cloze").every((c) => c.question.includes("___")));
check("flashcard answers non-empty", cards.every((c) => c.answer && c.answer.length > 0));

const quiz = makeQuiz(SAMPLE_NOTES, terms, 5, () => 0.5);
check("quiz has 5 questions", quiz.length === 5, String(quiz.length));
check("quiz options are 4 each", quiz.every((q) => q.options.length === 4));
check("quiz answer is among options", quiz.every((q) => q.options.includes(q.answer)));
check("quiz options are unique", quiz.every((q) => new Set(q.options).size === 4));
check("quiz stem has blank", quiz.every((q) => q.stem.includes("_____")));

const c1 = sm2({}, 5);
check("sm2 first good review sets interval 1", c1.interval === 1 && c1.repetitions === 1);
const c2 = sm2(c1, 5);
check("sm2 second good review sets interval 6", c2.interval === 6 && c2.repetitions === 2);
const c3 = sm2(c2, 1);
check("sm2 bad review resets repetitions", c3.repetitions === 0 && c3.interval === 1);
check("sm2 easiness stays >= 1.3", c3.easiness >= 1.3);

const plan = buildPlan(terms, dates, "2026-12-18", 30, new Date("2026-11-29T00:00:00"));
check("plan has days", plan.length >= 5, String(plan.length));
check("plan marks exam day due", plan.some((d) => d.due));
check("plan includes a Learn task", plan.some((d) => d.tasks.some((t) => t.startsWith("Learn:"))));
check("plan includes a Review task", plan.some((d) => d.tasks.some((t) => t.startsWith("Review:"))));
check("plan includes deadline tasks", plan.some((d) => d.tasks.some((t) => t.startsWith("Due:"))));

const a1 = answerQuestion("What is photosynthesis?", SAMPLE_NOTES);
check("tutor answers photosynthesis from notes", /photosynthesis is the process/i.test(a1), a1);
const a2 = answerQuestion("When is the midterm exam?", SAMPLE_NOTES);
check("tutor answers midterm date", /december 12/i.test(a2), a2);
const a3 = answerQuestion("What is quantum chromodynamics?", SAMPLE_NOTES);
check("tutor admits when not in notes", /could not find/i.test(a3), a3);
const a4 = answerQuestion("What is photosynthesis?", SAMPLE_NOTES, true);
check("tutor simple mode answers", /photosynthesis/i.test(a4), a4);

const t1 = JSON.stringify(extractKeyTerms(SAMPLE_NOTES, 12));
const t2 = JSON.stringify(extractKeyTerms(SAMPLE_NOTES, 12));
check("extraction is deterministic", t1 === t2);

const emptyTerms = extractKeyTerms("", 12);
check("empty text gives no terms", emptyTerms.length === 0);
check("empty text gives no summary", summarize("", 3).length === 0);
check("empty text gives no dates", extractDates("").length === 0);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
