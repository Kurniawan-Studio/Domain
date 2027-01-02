# Learning Engine: Specification

## 1. Concept representation
Concepts live in a server-side catalog (`backend/src/recall.rs`) grouped
into **tracks**. Each concept has: `id`, `title`, `objective`,
`prerequisites[]`, `track`, optional mind-map `topic`, one Active Recall
question, and a server-only keyword rubric.

Tracks (`backend/src/catalog.rs`, following the roadmaps supplied by the
owner):

- **web**: Web Developer Mastery: 8 chapters (5 core), 42 topics.
- **frontend**: Frontend Developer Mastery: 8 chapters (5 core), 40 topics.
- **backend**: Backend Developer Roadmap: 13 chapters (10 core), 76 topics.
- **ai**: AI Engineer Roadmap: 11 chapters (7 core), 60 topics.

Chapters 1..core_chapters are the **Jago 3 Bulan** job-ready core; the rest
are **Expert Bertahun-tahun**. Each chapter carries a researched guide and
at least two curated https sources. All 218 topics have an Active Recall
concept (219 including legacy bindings); all 153 non-AI-collaboration topics
have a code exercise.

A concept is **ready** when every prerequisite is Tentative or Mastered.
Concept attempts are also scoped to the user's selected track: selecting a
different track hides the other track's concepts (404).

## 2. Topics & progressive disclosure (mind map)
Each topic has a server-side lesson brief + sub-topic points. Material is
served only when the topic is ready:

- The first topic/chapter is always ready.
- The next topic opens only when the previous topic is **complete**.
- A topic is complete when its Active Recall concept is Tentative/Mastered
  and, if code learning is enabled and the topic has a code exercise, the
  code exercise has passed (>= 95).
- Chapters open when the previous chapter's final topic is complete.

Locked topics return 404 from `GET /api/v1/tracks/{track}/topics/{topic}`,
so the frontend mind map can only show what the learner has earned.

## 3. Understanding evaluation (Active Recall)
The learner first opens the topic material (recorded in `user_topic_views`),
then writes a free-text answer. Grading is deterministic: score = matched
rubric keywords / total keywords × 100. Pass ≥ 95. Keywords exist only on the
server; the learner sees the question, objective, and their score, never the
rubric. AI grading is explicitly not mastery evidence.

Code practice is graded deterministically on required token coverage and a
minimum length (pass ≥ 95). Attempts and best scores are stored in
`user_code_progress` / `user_code_attempts`. AI-collaboration topics have no
code exercise.

## 4. Next activity selection
`next` / `next_topic` returns the first incomplete topic **in the selected
track** whose prerequisites are satisfied, with the required next action:
`material`, `recall`, or `code`. After passing recall for a code topic, the
next action is `code`; only after completing it does the next topic become
available.
Shown on the goal response, attempt outcomes, and progress summary.

## 5. Knowledge state & retention
States: `not_started → introduced → practicing → tentative → mastered`,
plus `needs_review` when a Mastered concept is failed again.

- Pass: Tentative, or Mastered after ≥2 passes with best score ≥ 95.
- Fail from Mastered: NeedsReview. Fail otherwise: Practicing.

SM-2 scheduling updates `interval_minutes`, `ease_factor`, `repetitions`,
and `last_reviewed` on every attempt. Level (cognitive placement) is separate
from mastery and can only be raised through a server-graded, locked 10-minute
assessment (16 IQ-style multiple-choice questions; one active assessment per
user).

## API (Bearer JWT required)
- `GET  /api/v1/tracks`
- `GET  /api/v1/tracks/{track}`
- `POST /api/v1/tracks/{track}/select`
- `GET  /api/v1/tracks/{track}/topics/{topic}`
- `POST /api/v1/tracks/{track}/topics/{topic}/code-attempts`
- `GET  /api/v1/auth/assessment`
- `POST /api/v1/auth/assessment/start`
- `POST /api/v1/auth/assessment/complete`

## Acceptance criteria (tested)
- 4 roadmap tracks fully transcribed: 218 unique topics (catalog unit test),
  every chapter has a guide + sources, every topic has Active Recall, and
  every non-AI topic has a code exercise.
- Catalog prerequisites form a valid chain (unit test).
- Grading is deterministic and reproducible (unit test).
- Two strong passes master a concept and make the next topic available (unit + HTTP test).
- Weak pass stays Tentative; failing after mastery drops to NeedsReview.
- Empty answer → 400; unknown concept → 404; users do not share progress;
  code cannot be submitted before reading the topic material.
- Track selection scopes concepts/topics; locked topics → 404 (unit + HTTP).
- Legacy web concept ids still work after track selection (unit test).
