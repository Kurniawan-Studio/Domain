# Learning Engine — Specification (v1 vertical slice)

## 1. Concept representation
Concepts live in a server-side catalog (`backend/src/learning.rs`). Each
concept has: `id`, `title`, `objective`, `prerequisites[]`, one Active Recall
question, and a server-only keyword rubric. The v1 chain is linear:

internet-http → html-semantic → css-layout → js-dom → js-async → http-api →
sql-basics → git-ship

A concept is **ready** when every prerequisite is Tentative or Mastered.

## 2. Understanding evaluation (Active Recall)
The learner writes a free-text answer. Grading is deterministic: score =
matched rubric keywords / total keywords × 100. Pass ≥ 60. Keywords exist only
on the server; the learner sees the question, objective, and their score —
never the rubric. AI grading is explicitly not mastery evidence.

## 3. Next activity selection
The first non-Mastered concept whose prerequisites are satisfied. Shown on the
goal response, on every attempt outcome (`next`), and on the progress summary.

## 4. Knowledge state & retention
States: `not_started → introduced → practicing → tentative → mastered`,
plus `needs_review` when a Mastered concept is failed again.

- Pass: Tentative, or Mastered after ≥2 passes with best score ≥ 70.
- Fail from Mastered: NeedsReview. Fail otherwise: Practicing.

Spaced repetition scheduling is Phase 4 work; v1 keeps the review state as the
hook.

## Acceptance criteria (tested)
- Catalog prerequisites form a valid chain (unit test).
- Grading is deterministic and reproducible (unit test).
- Two strong passes master a concept and unlock the next (unit + HTTP test).
- Weak pass stays Tentative; failing after mastery drops to NeedsReview.
- Empty answer → 400; unknown concept → 404; users do not share progress.
