# StudyForge — the AI study copilot for students

**SLAY HACKS 2026 entry** · Built by Janiya Bautista

Students drown in lecture notes and syllabi. StudyForge turns any pasted notes
into a complete study system in one click: key topics, a summary, a spaced
study plan, flashcards, a quiz, and a tutor that answers only from your notes.

## What it does

1. **Analyze** — paste lecture notes or a syllabus (or upload a `.txt`/`.md`
   file). The on-device AI extracts key topics, finds every deadline date,
   estimates reading time and writes a 3-sentence summary.
2. **Study Plan** — a day-by-day plan built from your topics and deadlines,
   with spaced reviews 1, 3 and 7 days after first learning (SM-2 schedule),
   in 25-minute focus blocks.
3. **Flashcards** — definition cards ("What is photosynthesis?") and
   fill-in-the-blank cloze cards, generated from your notes. Grade yourself
   Again / Hard / Good / Easy and the SM-2 algorithm schedules the next review.
4. **Quiz** — multiple-choice questions generated from your notes, with
   instant feedback and an explanation quoted from your material.
5. **AI Tutor** — ask anything about your notes. It retrieves the most
   relevant sentences from what you pasted — it never invents answers, and it
   says so when the answer isn't in your notes. "Explain simply" mode picks
   the clearest sentence.
6. **Progress** — streak, reviews, mastered cards and best quiz score, saved
   on your device only.

## How the AI works (all on-device, no server, no API key)

- **Concept extraction** — TF-IDF-lite scoring over words and two-word
  phrases, boosted for terms that define something ("X is …") and terms named
  in the opening sentences, with junk-phrase filtering.
- **Summarization** — extractive, ranking sentences by distinct concept
  coverage (square-root weights), with lead bias and a definition boost.
- **Deadline extraction** — date patterns (`December 12`, `12/15`, `15 Dec`)
  with year rollover, feeding the study plan.
- **Card generation** — cloze deletions of key terms + definition Q&A pairs
  mined from "X is …" sentences.
- **Quiz generation** — key-term blanking with distractors drawn from the
  other key terms.
- **Tutor** — retrieval over the student's own notes by content-word overlap,
  with a dedicated date-question path.
- **Scheduling** — the SM-2 spaced-repetition algorithm (SuperMemo).

No account, no uploads, no tracking. Your notes never leave your browser.

## Run it

Any static server works — there is no build step:

```sh
python3 -m http.server 8080
# or: npx serve .
```

Then open <http://localhost:8080>. Click **Load sample biology notes** to try
it instantly.

## Test it

```sh
node test.mjs            # engine tests: NLP, SM-2, cards, quiz, tutor (40 checks)
node tools/interact.mjs  # full browser test in Playwright (24 checks)
node tools/shoot.mjs     # regenerate screenshots/ (5 shots)
node tools/record-demo.mjs  # re-record the demo video (needs the TTS segments)
```

## Project layout

```
index.html          app shell + tabs
styles.css          design
src/
  nlp.js            tokenizer, key terms, summary, dates, definitions
  planner.js        SM-2 + study-plan generation
  cards.js          flashcard + quiz generation
  tutor.js          retrieval-based tutor
  store.js          progress + streak (localStorage)
  sample.js         sample biology notes + syllabus
  app.js            UI wiring
test.mjs            engine tests
tools/              Playwright interaction test, screenshots, demo recording
screenshots/        5 real renders of the app
demo/               demo.mp4 (1:41, narrated) + narration segments
```

## License

MIT — see `LICENSE`.
