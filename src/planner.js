// SM-2 spaced repetition (SuperMemo) + study-plan generation.
import { extractDates } from "./nlp.js";

// One SM-2 review step. quality 0..5 (0 = total blackout, 5 = perfect).
// Returns the updated card state.
export function sm2(card, quality) {
  const c = { ...card };
  c.repetitions = c.repetitions || 0;
  c.interval = c.interval || 0;
  c.easiness = c.easiness || 2.5;
  if (quality < 3) {
    c.repetitions = 0;
    c.interval = 1;
  } else {
    c.easiness = Math.max(1.3, c.easiness + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
    if (c.repetitions === 0) c.interval = 1;
    else if (c.repetitions === 1) c.interval = 6;
    else c.interval = Math.round(c.interval * c.easiness);
    c.repetitions += 1;
  }
  const next = new Date();
  next.setDate(next.getDate() + c.interval);
  c.nextReview = next.toISOString().slice(0, 10);
  c.lastReviewed = new Date().toISOString().slice(0, 10);
  return c;
}

// Map the four UI grades to SM-2 quality scores.
export const GRADE_TO_QUALITY = { 0: 1, 1: 3, 2: 4, 3: 5 };

// Build a day-by-day study plan from topics and deadlines.
// - Reviews are scheduled on the SM-2 cadence (1, 3, 7 days before the exam).
// - Work is spread across the days between now and the exam, minsPerDay cap.
// Returns [{ date, label, tasks: [..], due?: bool }].
export function buildPlan(topics, deadlines, examDate, minsPerDay = 30, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const exam = examDate ? new Date(examDate + "T12:00:00") : null;
  const end = exam && exam > start ? exam : new Date(start.getTime() + 7 * 86400000);
  const dayMs = 86400000;
  const days = [];
  for (let d = new Date(start); d <= end; d = new Date(d.getTime() + dayMs)) {
    days.push({ date: new Date(d), tasks: [], due: false });
  }

  const topicNames = topics.map((t) => t.term);
  const fmt = (d) => d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

  // 1) Learn each topic once, spread across the first half of the window.
  const learnDays = days.slice(0, Math.max(1, Math.ceil(days.length / 2)));
  topicNames.forEach((topic, i) => {
    const day = learnDays[i % learnDays.length];
    day.tasks.push(`Learn: ${topic}`);
  });

  // 2) Spaced reviews: 1 day, 3 days and 7 days after learning, before the exam.
  const reviewOffsets = [1, 3, 7];
  topicNames.forEach((topic, i) => {
    const learnIdx = i % learnDays.length;
    for (const off of reviewOffsets) {
      const idx = learnIdx + off;
      if (idx < days.length - 1) days[idx].tasks.push(`Review: ${topic}`);
    }
  });

  // 3) Mark extracted deadlines as due days.
  for (const dl of deadlines) {
    const d = new Date(dl.date.getFullYear(), dl.date.getMonth(), dl.date.getDate());
    const idx = days.findIndex((x) => x.date.getTime() === d.getTime());
    if (idx >= 0) {
      days[idx].due = true;
      days[idx].tasks.unshift(`Due: ${dl.label} — ${dl.sentence.slice(0, 90)}`);
    }
  }

  // 4) Exam day itself.
  if (exam) {
    const last = days[days.length - 1];
    last.due = true;
    last.tasks.push("Exam day — light review only, then rest");
  }

  const perDay = Math.max(1, Math.round(minsPerDay / 25)); // 25-min focus blocks
  return days
    .filter((d) => d.tasks.length > 0)
    .map((d) => ({
      date: fmt(d.date),
      due: d.due,
      tasks: d.tasks.slice(0, perDay + 2),
      blocks: Math.min(perDay, d.tasks.length),
    }));
}
