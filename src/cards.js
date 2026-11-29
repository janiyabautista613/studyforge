// Flashcard + quiz generation from analyzed notes.
import { splitSentences, tokenize, findDefinitions } from "./nlp.js";

// Cloze deletion: blank out a key term inside a sentence that contains it.
export function makeClozeCards(text, keyTerms, maxCards = 12) {
  const sentences = splitSentences(text);
  const cards = [];
  for (const { term } of keyTerms) {
    if (cards.length >= maxCards) break;
    const s = sentences.find(
      (x) => x.toLowerCase().includes(term.toLowerCase()) && x.length > 30 && x.length < 220
    );
    if (!s) continue;
    const idx = s.toLowerCase().indexOf(term.toLowerCase());
    const before = s.slice(0, idx);
    const after = s.slice(idx + term.length);
    const blank = "_".repeat(Math.max(4, Math.min(term.length, 14)));
    cards.push({
      id: "cloze-" + cards.length,
      kind: "cloze",
      question: (before + blank + after).trim(),
      answer: term,
      hint: "Fill in the missing term.",
    });
  }
  return cards;
}

// Definition cards: "What is X?" -> the definition sentence.
export function makeDefinitionCards(text, maxCards = 8) {
  const defs = findDefinitions(text);
  return defs.slice(0, maxCards).map((d, i) => ({
    id: "def-" + i,
    kind: "definition",
    question: `What is ${d.term}?`,
    answer: d.definition,
    hint: "Answer from your notes.",
  }));
}

export function makeFlashcards(text, keyTerms, maxCards = 14) {
  const cloze = makeClozeCards(text, keyTerms, Math.ceil(maxCards * 0.6));
  const defs = makeDefinitionCards(text, Math.ceil(maxCards * 0.4));
  const seen = new Set();
  const all = [...defs, ...cloze].filter((c) => {
    const k = c.question.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return all.slice(0, maxCards);
}

// Multiple-choice quiz: blank a key term in a sentence, offer 3 distractors
// drawn from the other key terms (same casing style preferred).
function shuffle(arr, rand = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function makeQuiz(text, keyTerms, count = 5, rand = Math.random) {
  const sentences = splitSentences(text);
  const terms = keyTerms.map((t) => t.term);
  const questions = [];
  for (const { term } of keyTerms) {
    if (questions.length >= count) break;
    const s = sentences.find(
      (x) => x.toLowerCase().includes(term.toLowerCase()) && x.length > 40 && x.length < 240
    );
    if (!s) continue;
    const others = shuffle(terms.filter((t) => t.toLowerCase() !== term.toLowerCase()), rand).slice(0, 3);
    if (others.length < 3) continue;
    const idx = s.toLowerCase().indexOf(term.toLowerCase());
    const stem = (s.slice(0, idx) + "_____" + s.slice(idx + term.length)).trim();
    const options = shuffle([term, ...others], rand);
    questions.push({
      stem,
      options,
      answer: term,
      explanation: `From your notes: "${s.trim()}"`,
    });
  }
  return questions;
}
