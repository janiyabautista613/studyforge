// Progress store: streak, mastery and quiz history, localStorage only.
const KEY = "studyforge-progress-v1";

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}
function save(p) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage unavailable (private mode) — progress just won't persist */
  }
}

export function getProgress() {
  const p = load();
  return {
    streak: p.streak || 0,
    lastDay: p.lastDay || null,
    reviews: p.reviews || 0,
    quizTaken: p.quizTaken || 0,
    quizBest: p.quizBest || 0,
    mastered: p.mastered || {},
  };
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export function touchDay() {
  const p = applyTouchDay(getProgress());
  save(p);
  return p;
}

// Shared streak logic, applied to an already-loaded progress object so a
// caller can mutate the same object and save it once (no lost updates).
function applyTouchDay(p) {
  const today = todayStr();
  if (p.lastDay === today) return p;
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  p.streak = p.lastDay === yesterday ? p.streak + 1 : 1;
  p.lastDay = today;
  return p;
}

export function recordReview(cardId, quality) {
  const p = getProgress();
  p.reviews += 1;
  if (quality >= 4) p.mastered[cardId] = (p.mastered[cardId] || 0) + 1;
  applyTouchDay(p);
  save(p);
  return getProgress();
}

export function recordQuiz(score, total) {
  const p = getProgress();
  p.quizTaken += 1;
  p.quizBest = Math.max(p.quizBest, total ? Math.round((100 * score) / total) : 0);
  applyTouchDay(p);
  save(p);
  return getProgress();
}

export function resetProgress() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  return getProgress();
}
