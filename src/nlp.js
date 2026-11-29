// English stopwords for the StudyForge concept extractor.
export const STOPWORDS = new Set(
  ("a about above after again against all am an and any are as at be because been before being " +
   "below between both but by can cannot could did do does doing down during each few for from " +
   "further had has have having he her here hers herself him himself his how i if in into is it " +
   "its itself let me more most my myself no nor not of off on once only or other ought our ours " +
   "out over own same shan she should so some such than that the their theirs them themselves " +
   "then there these they this those through to too under until up very was we were what when " +
   "where which while who whom why will with would you your yours yourself yourselves also one " +
   "two three first second etc per via e.g i.e using used use uses may might must shall " +
   "chapter chapters page pages figure table exam test quiz notes lecture class course student " +
   "students topic topics section sections unit units part parts example examples takes place area syllabus professor").split(" ")
);

// Two-word phrases containing one of these words are almost never a concept.
const PHRASE_JUNK = new Set([
  "known", "called", "occurs", "occur", "process", "stage", "one", "first",
  "final", "takes", "place", "area", "known", "two", "three", "low", "high",
]);

// Split raw text into sentences, keeping the punctuation attached.
// A leading title line (short, no ending punctuation) is dropped — it is a
// heading, not a sentence a summary should quote.
export function splitSentences(text) {
  let raw = String(text || "");
  const lines = raw.split(/\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length >= 3 && lines[0].length > 0 && lines[0].length < 80 && !/[.!?]$/.test(lines[0])) {
    raw = lines.slice(1).join(" ");
  }
  const cleaned = raw.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  const parts = cleaned.match(/[^.!?]+[.!?]+["')\]]*\s*/g) || [cleaned];
  return parts.map((s) => s.trim()).filter((s) => s.length > 1);
}

// Lowercase word tokens (letters, digits, apostrophes inside words).
export function tokenize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9'\s-]/g, " ")
    .split(/[\s-]+/)
    .map((t) => t.replace(/^'+|'+$/g, ""))
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

// Candidate key terms: single words and two-word phrases, scored by
// document frequency across sentences (a TF-IDF-lite score).
export function extractKeyTerms(text, maxTerms = 12) {
  const sentences = splitSentences(text);
  if (!sentences.length) return [];
  const docFreq = new Map();
  const termCount = new Map();
  const totalTokens = { n: 0 };

  for (const s of sentences) {
    const toks = tokenize(s);
    totalTokens.n += toks.length;
    const seen = new Set();
    for (let i = 0; i < toks.length; i++) {
      const w = toks[i];
      termCount.set(w, (termCount.get(w) || 0) + 1);
      seen.add(w);
      if (i + 1 < toks.length) {
        const phrase = w + " " + toks[i + 1];
        termCount.set(phrase, (termCount.get(phrase) || 0) + 1);
        seen.add(phrase);
      }
    }
    for (const t of seen) docFreq.set(t, (docFreq.get(t) || 0) + 1);
  }

  const n = sentences.length;
  // Concepts that define something ("X is ...") and concepts named in the
  // opening sentences are what a student actually needs to learn — boost them
  // above pure frequency, so a once-mentioned headline topic still ranks.
  const defTerms = new Set(findDefinitions(text).map((d) => d.term.toLowerCase()));
  const earlyToks = new Set();
  sentences.slice(0, 2).forEach((s) => tokenize(s).forEach((t) => earlyToks.add(t)));

  const scored = [];
  for (const [term, count] of termCount) {
    if (count < 1) continue;
    const words = term.split(" ");
    if (words.length === 2 && words.some((w) => PHRASE_JUNK.has(w))) continue;
    const df = docFreq.get(term) || 1;
    const idf = Math.log(1 + n / df);
    let score = count * idf * (words === 2 ? 1.6 : 1.0);
    const lower = term.toLowerCase();
    if (defTerms.has(lower)) score *= 2.2;
    if (earlyToks.has(lower) || (words === 2 && words.some((w) => earlyToks.has(w)))) score *= 1.4;
    scored.push({ term, count, score });
  }
  scored.sort((a, b) => b.score - a.score || b.count - a.count);

  // Drop single words that only appear inside a selected phrase.
  const picked = [];
  for (const c of scored) {
    if (picked.length >= maxTerms) break;
    if (c.score < 1.2) continue;
    if (!c.term.includes(" ")) {
      const covered = picked.some((p) => p.term.includes(" ") && p.term.split(" ").includes(c.term));
      if (covered) continue;
    }
    picked.push(c);
  }
  return picked;
}

// Ranked extractive summary: sentences scored by key-term weight,
// early-position bonus and a length sweet spot.
export function summarize(text, maxSentences = 3) {
  const sentences = splitSentences(text);
  if (!sentences.length) return [];
  const terms = extractKeyTerms(text, 20);
  const weights = new Map(terms.map((t) => [t.term, t.score]));
  const defSet = new Set(findDefinitions(text).map((d) => d.definition));
  const scored = sentences.map((s, i) => {
    const toks = tokenize(s);
    // Distinct concept coverage, not repetition: a sentence that repeats the
    // same top word should not beat one covering several key concepts.
    // Square-root weights give diminishing returns per term.
    const distinct = new Set();
    for (const t of toks) if (weights.has(t)) distinct.add(t);
    for (let j = 0; j + 1 < toks.length; j++) {
      const p = toks[j] + " " + toks[j + 1];
      if (weights.has(p)) distinct.add(p);
    }
    let w = 0;
    for (const t of distinct) w += Math.sqrt(weights.get(t));
    const len = toks.length;
    const lenFactor = len < 6 ? 0.4 : len > 40 ? 0.6 : 1.0;
    // Lead bias (standard in extractive summarization): the first sentences
    // of study notes usually state the headline topic.
    const posFactor = i === 0 ? 1.6 : i === 1 ? 1.25 : 1.0;
    // Definition sentences explain a concept — the most useful summary lines.
    const defFactor = defSet.has(s) ? 1.5 : 1.0;
    return { sentence: s, score: (w / Math.sqrt(len || 1)) * lenFactor * posFactor * defFactor, index: i };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored
    .slice(0, Math.min(maxSentences, sentences.length))
    .sort((a, b) => a.index - b.index)
    .map((x) => x.sentence);
}

const MONTHS = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6,
  august: 7, september: 8, october: 9, november: 10, december: 11,
  jan: 0, feb: 1, mar: 2, apr: 3, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11,
};

// Find deadline-like dates in text: "December 12", "Dec 12, 2026", "12/15", "15 Dec".
// Returns [{ label, date: Date, sentence }] with the year defaulted to the
// current year (or next year if the date already passed).
export function extractDates(text, now = new Date()) {
  const sentences = splitSentences(text);
  const found = [];
  const monthName = Object.keys(MONTHS).join("|");
  const patterns = [
    new RegExp(`\\b(${monthName})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s*(\\d{4}))?`, "gi"),
    new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${monthName})(?:,?\\s*(\\d{4}))?`, "gi"),
    /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/g,
  ];
  const push = (label, d, sentence) => {
    if (!d || isNaN(d.getTime())) return;
    const y = d.getFullYear();
    if (y < now.getFullYear() || y > now.getFullYear() + 1) return;
    if (found.some((f) => f.date.getTime() === d.getTime())) return;
    found.push({ label, date: d, sentence });
  };

  for (const s of sentences) {
    for (const re of patterns) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(s)) !== null) {
        if (re === patterns[0]) {
          const month = MONTHS[m[1].toLowerCase()];
          const day = parseInt(m[2], 10);
          const year = m[3] ? parseInt(m[3], 10) : now.getFullYear();
          let d = new Date(year, month, day);
          if (!m[3] && d < now) d = new Date(year + 1, month, day);
          push(`${m[1]} ${day}`, d, s);
        } else if (re === patterns[1]) {
          const day = parseInt(m[1], 10);
          const month = MONTHS[m[2].toLowerCase()];
          const year = m[3] ? parseInt(m[3], 10) : now.getFullYear();
          let d = new Date(year, month, day);
          if (!m[3] && d < now) d = new Date(year + 1, month, day);
          push(`${day} ${m[2]}`, d, s);
        } else {
          const a = parseInt(m[1], 10);
          const b = parseInt(m[2], 10);
          if (a > 12 || b > 31) continue;
          const year = m[3] ? (m[3].length === 2 ? 2000 + parseInt(m[3], 10) : parseInt(m[3], 10)) : now.getFullYear();
          let d = new Date(year, a - 1, b);
          if (!m[3] && d < now) d = new Date(year + 1, a - 1, b);
          push(`${a}/${b}`, d, s);
        }
      }
    }
  }
  found.sort((a, b) => a.date - b.date);
  return found;
}

// Detect definition sentences: "X is/are ..." / "X refers to ..." / "X means ..."
export function findDefinitions(text) {
  const sentences = splitSentences(text);
  const defs = [];
  const re = /^(.{2,60}?)\s+(is|are|refers to|means|is defined as|are defined as)\s+(.+)$/i;
  for (const s of sentences) {
    const m = s.replace(/\.$/, "").match(re);
    if (!m) continue;
    const term = m[1].replace(/^(the|a|an)\s+/i, "").trim();
    if (term.split(" ").length > 4) continue;
    if (/^(it|this|that|these|those|there|they|he|she|we|you)$/i.test(term)) continue;
    defs.push({ term, definition: s.trim() });
  }
  return defs;
}
