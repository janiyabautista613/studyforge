// Retrieval-based tutor: answers only from the student's own notes.
// Scores each sentence by content-word overlap with the question (a
// TF-IDF-lite retrieval), returns the best matching sentences as the answer.
// No network, no external model, no hallucination: if nothing in the notes
// matches, it says so.
import { splitSentences, tokenize } from "./nlp.js";

export function answerQuestion(question, text, simple = false) {
  const q = String(question || "").trim();
  if (!q) return "Ask me something about your notes.";
  if (q.length < 3) return "Could you ask that in a few more words?";
  const sentences = splitSentences(text);
  if (!sentences.length) return "Paste your notes first, then ask me anything about them.";

  const qToks = new Set(tokenize(q));
  if (!qToks.size) return "I could not find any key words in that question — try asking with a topic from your notes.";

  // Date questions get a direct answer from the deadline extractor.
  if (/\b(when|date|deadline|due|exam|test)\b/i.test(q)) {
    const dated = sentences.filter((s) => /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+\d{1,2}|\d{1,2}\/\d{1,2}/i.test(s));
    if (dated.length) {
      const best = dated
        .map((s) => ({ s, score: [...qToks].filter((t) => s.toLowerCase().includes(t)).length }))
        .sort((a, b) => b.score - a.score)[0];
      return `From your notes: ${best.s}`;
    }
  }

  const scored = sentences
    .map((s) => {
      const toks = tokenize(s);
      const overlap = toks.filter((t) => qToks.has(t)).length;
      const cover = overlap / Math.max(1, qToks.size);
      return { s, overlap, score: overlap * 2 + cover };
    })
    .filter((x) => x.overlap > 0)
    .sort((a, b) => b.score - a.score);

  if (!scored.length) {
    return "I could not find that in your notes. Try asking about one of the key topics, or paste more notes.";
  }

  let picks = scored.slice(0, simple ? 1 : 2).map((x) => x.s);
  if (simple) {
    // "Explain simply": prefer the shortest clear sentence.
    picks = [scored.sort((a, b) => a.s.length - b.s.length)[0].s];
  }
  const prefix = simple ? "In simple terms: " : "From your notes: ";
  return prefix + picks.join(" ");
}
