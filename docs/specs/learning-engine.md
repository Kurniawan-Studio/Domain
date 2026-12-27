# Learning Engine — Specification

## 1. Concept representation
Concepts live in a server-side catalog (`backend/src/learning.rs`) grouped
into **tracks**. Each concept has: `id`, `title`, `objective`,
`prerequisites[]`, `track`, optional mind-map `topic`, one Active Recall
question, and a server-only keyword rubric.

Tracks (`backend/src/catalog.rs`, transcribed from the owner's mind-map
artwork):

- **web** — Web Developer Mastery: 8 chapters, 42 topics. Graded chain keeps
  the legacy ids: internet-http → html-semantic → css-layout → js-dom →
  js-async → http-api → sql-basics → git-ship (mapped to web-ops-cicd).
- **frontend** — Frontend Developer Mastery: 8 chapters, 40 topics. Graded
  chain: fe-browser-core → fe-html-seo → fe-css-anim → fe-js-eventloop →
  fe-ts-types → fe-a11y-wcag → fe-perf-vitals.

A concept is **ready** when every prerequisite is Tentative or Mastered.
Concept attempts are also scoped to the user's selected track: selecting a
different track hides the other track's concepts (404).

## 2. Topics & progressive disclosure (mind map)
Each topic has a server-side lesson brief + sub-topic points. Material is
served only when the topic is ready:

- The first chapter is always ready.
- A chapter opens once every earlier graded chapter's last graded concept
  reaches Tentative/Mastered; ungraded chapters never block.
- A graded topic is ready when its concept prerequisites are satisfied
  (or it was already started).
- An ungraded topic is ready once all earlier graded topics in its chapter
  are ready/started.

Locked topics return 404 from `GET /api/v1/tracks/{track}/topics/{topic}`,
so the frontend mind map can only show what the learner has earned.

## 3. Understanding evaluation (Active Recall)
The learner writes a free-text answer. Grading is deterministic: score =
matched rubric keywords / total keywords × 100. Pass ≥ 60. Keywords exist only
on the server; the learner sees the question, objective, and their score —
never the rubric. AI grading is explicitly not mastery evidence.

## 4. Next activity selection
The first non-Mastered concept **in the selected track** whose prerequisites
are satisfied. Shown on the goal response, on every attempt outcome
(`next`), and on the progress summary.

## 5. Knowledge state & retention
States: `not_started → introduced → practicing → tentative → mastered`,
plus `needs_review` when a Mastered concept is failed again.

- Pass: Tentative, or Mastered after ≥2 passes with best score ≥ 70.
- Fail from Mastered: NeedsReview. Fail otherwise: Practicing.

Spaced repetition scheduling is Phase 4 work; v1 keeps the review state as the
hook.

## API (track-scoped additions)
- `GET  /api/v1/tracks?user=<id>`
- `GET  /api/v1/tracks/{track}?user=<id>`
- `GET  /api/v1/tracks/{track}/topics/{topic}?user=<id>`
- `POST /api/v1/tracks/{track}/select?user=<id>`

## Acceptance criteria (tested)
- Both mind maps fully transcribed: 8 chapters each, 82 unique topics
  (catalog unit test).
- Catalog prerequisites form a valid chain (unit test).
- Grading is deterministic and reproducible (unit test).
- Two strong passes master a concept and unlock the next (unit + HTTP test).
- Weak pass stays Tentative; failing after mastery drops to NeedsReview.
- Empty answer → 400; unknown concept → 404; users do not share progress.
- Track selection scopes concepts/topics; locked topics → 404 (unit + HTTP).
- Legacy web concept ids still work after track selection (unit test).
