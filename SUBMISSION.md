# SLAY HACKS 2026 — Devpost submission draft for StudyForge

Official page: https://slayy-hacks.devpost.com/
Deadline: **Dec 7, 2026 5:00 PM EST = Dec 8, 2026 6:00 AM Manila**
Judging: Dec 8–14 · Winners planned: Dec 16

## Verified facts (from the official Devpost page + rules, read Nov 29)

- Prizes (itemized on the page): Grand **$2,000**, Runner-Up **$1,200**,
  3rd Place **$800**, Best Beginner Hack **$500** — $4,500 cash total.
  (The page header claims "$5,000 in prizes"; the itemized list totals $4,500.)
- Eligibility: **students only**, above the legal age of majority; worldwide
  except Brazil, Crimea, Cuba, Iran, North Korea, Quebec, Russia.
  Philippines is eligible. jan IS a student, age 20.
- Best Beginner Hack ($500) is restricted to projects built entirely by
  **first-time hackathon participants** — jan has already built for HSK and
  the Reddit hackathon, so do NOT count on it; aim for Grand / Runner-Up / 3rd.
- Judging criteria: Innovation & Originality 25%, Technical Implementation 25%,
  Real World Impact 20%, AI Integration & Responsible Use 15%,
  UX & Presentation 15%.
- Submission must include: project title + description, problem & solution,
  AI implementation details, a working demo or video, screenshots, a source
  code repository, team info. Demo video recommended **~2–4 min**.
- AI: third-party APIs, open-source libraries, AI models explicitly allowed
  (rule 5); responsible use required (rule 7). No AI ban.
- No showcase-article requirement in the official rules.
- Winners may be asked for information needed for eligibility verification
  and prize delivery (post-win only). Prizes subject to tax obligations.

## Submission copy (paste into Devpost)

**Project name:** StudyForge

**Tagline:** Your notes in. Exam-ready out. An on-device AI study copilot for students.

**Inspiration / Problem:**
Students drown in lecture notes and syllabi the night before an exam. Existing
study apps either charge a subscription, upload your notes to a server, or
make you build every flashcard by hand. StudyForge turns any pasted notes into
a complete study system in one click — plan, flashcards, quiz and tutor — with
nothing leaving the device.

**What it does:**
Paste lecture notes or a syllabus and StudyForge (1) extracts key topics,
deadlines and a summary, (2) builds a day-by-day study plan with spaced
reviews (SM-2), (3) generates definition and fill-in-the-blank flashcards you
grade yourself, (4) writes its own multiple-choice quiz with instant feedback,
(5) answers questions as a tutor that quotes only your notes, and (6) tracks
your streak and mastery on-device.

**How I built it (AI implementation):**
100% client-side JavaScript, no server, no API key, no network requests. The
on-device AI pipeline: TF-IDF-lite concept extraction over words and phrases,
boosted for definition terms and opening sentences; extractive summarization
by distinct concept coverage with lead bias and a definition boost; regex
deadline extraction with year rollover; cloze + definition flashcard mining;
quiz generation by key-term blanking with distractors from the other key
terms; retrieval-based tutoring by content-word overlap with a dedicated
date-question path; SM-2 spaced repetition for scheduling. Split into
one-job-per-file modules (`nlp.js`, `planner.js`, `cards.js`, `tutor.js`,
`store.js`). Tested with 40 engine checks + 24 browser interaction checks,
zero console errors.

**Challenges / learnings:**
The concept extractor first ranked generic frequent words above the real
topics — fixed with definition/lead boosts and junk-phrase filtering. A
browser play-test caught a real bug: progress updates were being lost because
the streak saver overwrote them — fixed and regression-tested.

**What's next:**
Deck sharing between classmates, PDF import, and a teacher mode that builds a
class-wide quiz from a shared syllabus.

**Built with:** JavaScript (ES modules), HTML, CSS — no frameworks, no backend.

**Try it out links (fill in after push):**
- Live demo: enable GitHub Pages on the repo (Settings → Pages → main branch)
  and paste the `https://janiyabautista613.github.io/<repo>/` link here.
- Video: upload `demo/demo.mp4` to YouTube (unlisted is fine) and paste the link.
- Source: the public GitHub repo link.

**Images:** use `cover-1200x400.png` as the project thumbnail and
`screenshots/1-analysis.jpg` … `screenshots/5-tutor.jpg` as the gallery.

## Remaining steps for the parent (NOT done by this build)

1. `git init` + commit in `~/workspace/slay-hacks/` (identity jan /
   janiyabautista613@gmail.com) and push to a NEW public repo
   `janiyabautista613/studyforge` on GitHub. Remove the `node_modules`
   symlink first (or add `.gitignore` — see below).
2. Enable GitHub Pages on the repo for the live demo link.
3. Upload `demo/demo.mp4` (1:41, narrated, 3.0 MB) to YouTube and get the link.
4. Create a Devpost account (none exists yet) and submit at
   https://slayy-hacks.devpost.com/ with the copy above, before
   **Dec 8, 2026 6:00 AM Manila**.
5. Post-submit: winners announced ~Dec 16; if placed, Devpost will ask for
   payout/eligibility details — the parent handles that with jan.

## Files in this project

```
index.html, styles.css, LICENSE (MIT), README.md, SUBMISSION.md (this file)
cover-1200x400.png          Devpost thumbnail
src/                        nlp.js, planner.js, cards.js, tutor.js, store.js, sample.js, app.js
test.mjs                    40 engine checks — all pass
tools/                      interact.mjs (24 browser checks — all pass),
                            shoot.mjs (screenshots), record-demo.mjs (video)
screenshots/                1-analysis, 2-plan, 3-flashcards, 4-quiz, 5-tutor (JPEG)
demo/                       demo.mp4 (1:41 narrated) + narration segments + script
```
