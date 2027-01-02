const API = ((import.meta as any).env?.VITE_API_URL ?? "").replace(/\/+$/, "") + "/api/v1";

// ===== Types =====
interface Concept {
  id: string;
  title: string;
  objective: string;
  prerequisites: string[];
  track: string;
  topic: string | null;
}

interface ConceptDetail {
  concept: Concept;
  question: string;
  state: string;
  attempts: number;
  passes: number;
  best_score: number;
  ready: boolean;
  material_viewed?: boolean;
}

interface AttemptOutcome {
  record: {
    concept_id: string;
    score: number;
    passed: boolean;
  };
  state: string;
  passes: number;
  best_score: number;
  next: Concept | null;
  topic_id: string | null;
  code_required: boolean;
  code_passed: boolean;
  topic_completed: boolean;
}

interface TrackSummary {
  id: string;
  title: string;
  subtitle: string;
  chapters: number;
  core_chapters: number;
  topics: number;
  core_topics: number;
  expert_topics: number;
  mastered_topics: number;
  completed_topics: number;
  mastered_concepts: number;
  ready: boolean;
  selected: boolean;
}

interface ChapterSummary {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  phase: string;
  phase_label: string;
  guide: string;
  sources: [string, string][];
  ready: boolean;
}

interface TopicSummary {
  id: string;
  title: string;
  detail: string;
  chapter_id: string;
  chapter_number: number;
  phase: string;
  phase_label: string;
  ready: boolean;
  graded: boolean;
  completed: boolean;
  state: string;
  attempts: number;
  code_available: boolean;
  code_required: boolean;
  code_passed: boolean;
  code_best_score: number;
  code_attempts: number;
}

interface TrackDetail {
  track: TrackSummary;
  chapters: ChapterSummary[];
  topics: TopicSummary[];
}

interface CodeExercise {
  topic_id: string;
  language: string;
  title: string;
  prompt: string;
  starter: string;
  hints: string[];
  required_elements: string[];
  min_length: number;
}

interface TopicDetail {
  id: string;
  track_id: string;
  title: string;
  detail: string;
  brief: string;
  points: string[];
  chapter_id: string;
  chapter_number: number;
  chapter_title: string;
  phase: string;
  phase_label: string;
  chapter_guide: string;
  sources: [string, string][];
  state: string;
  completed: boolean;
  material_viewed: boolean;
  concept: ConceptDetail | null;
  code_learning: boolean;
  code_required: boolean;
  code_available: boolean;
  code_passed: boolean;
  code_best_score: number;
  code_attempts: number;
  code_exercise: CodeExercise | null;
}

interface CodeAttemptOutcome {
  topic_id: string;
  score: number;
  passed: boolean;
  matched_elements: string[];
  missing_elements: string[];
  total_elements: number;
  attempts: number;
  passes: number;
  best_score: number;
  topic_completed: boolean;
  feedback: string;
  next: Concept | null;
}

interface NextTopicStep {
  track_id: string;
  topic_id: string;
  title: string;
  detail: string;
  chapter_id: string;
  chapter_number: number;
  phase: string;
  phase_label: string;
  concept_id: string | null;
  action: "material" | "recall" | "code";
  attempts?: number;
  code_attempts?: number;
  code_required: boolean;
  code_passed: boolean;
}

interface ProgressSummary {
  track?: string | null;
  mastered: number;
  attempts: number;
  next?: Concept | null;
  next_topic?: NextTopicStep | null;
  total_topics?: number;
  completed_topics?: number;
  core_topics?: number;
  core_completed?: number;
  expert_completed?: number;
  job_ready?: boolean;
  code_learning?: boolean;
}

interface AssessmentQuestion {
  id: string;
  category: string;
  prompt: string;
  options: string[];
}

interface AssessmentSession {
  id: string;
  target_level: string;
  started_at: string;
  ends_at: string;
  questions: AssessmentQuestion[];
}

interface AssessmentAnswers {
  [questionId: string]: number;
}

interface AssessmentState extends AssessmentSession {
  answers: AssessmentAnswers;
  submitting: boolean;
}

interface AssessmentResult {
  score: number;
  correct: number;
  total: number;
  target_level: string;
  target_score: number;
  passed: boolean;
  assigned_level: string;
  expired: boolean;
}

interface AssessmentCompleteResponse {
  result: AssessmentResult;
  user: AuthUser;
  access_token: string;
}

interface AuthUser {
  id: string;
  name: string;
  email: string;
  level: string;
  topics: string[];
  code_learning: boolean;
}

interface AuthResponse {
  user: AuthUser;
  access_token: string;
  refresh_token: string;
}

interface ProfileResponse {
  user: AuthUser;
  access_token: string;
}

interface WeakConcept {
  concept_id: string;
  title: string;
  state: string;
  attempts: number;
  passes: number;
  best_score: number;
  pass_rate: number;
}

interface AnalyticsSummary {
  total_concepts: number;
  mastered: number;
  mastery_rate: number;
  attempts: number;
  passes: number;
  pass_rate: number;
  average_score: number;
  due_reviews: number;
  streak_days: number;
  weak_concepts: WeakConcept[];
  activity: { date: string; attempts: number; passed: number }[];
}

interface DueReview {
  concept: Concept;
  question: string;
  state: string;
  interval_minutes: number;
  ease_factor: number;
  repetitions: number;
  due_at: string;
  overdue_days: number;
}

interface DueReviewResponse {
  reviews: DueReview[];
  count: number;
}

interface AiInsight {
  headline: string;
  summary: string;
  readiness_score: number;
  readiness_label: string;
  momentum: string;
  retention_risk: string;
  due_reviews: number;
  next_action: { type: string; label: string; detail: string; concept_id?: string };
  recommendations: { priority: string; title: string; detail: string }[];
  seven_day_plan: { day: number; theme: string; activity: string; focus: string; minutes: number }[];
}

interface SemanticGrade {
  authority: string;
  score: number;
  passed: boolean;
  confidence: number;
  coverage: number;
  matched_terms: string[];
  missing_terms: string[];
  feedback: string;
  strengths: string[];
  improvements: string[];
}

interface UserProgress {
  goal?: string;
  track?: string;
  concepts: Record<string, ConceptProgress>;
  attempts: AttemptRecord[];
}

interface ConceptProgress {
  state: string;
  attempts: number;
  passes: number;
  best_score: number;
  last_evaluated_at: number;
}

interface AttemptRecord {
  concept_id: string;
  question: string;
  answer: string;
  score: number;
  passed: boolean;
  evaluated_at: number;
}

interface StudySessionState {
  date: string;
  attempts: number;
  passes: number;
  mastered: string[];
  codeAttempts: number;
  codePasses: number;
  completedTopicIds: string[];
}

const STATE_LABELS: Record<string, string> = {
  not_started: "Belum dimulai",
  introduced: "Sudah dikenalkan",
  practicing: "Sedang berlatih",
  tentative: "Pemahaman sementara",
  mastered: "Menguasai",
  needs_review: "Perlu ditinjau ulang",
};

// ===== Topic & Level Data =====
const TOPICS = [
  { id: "internet-http", label: "Dasar Internet & HTTP", desc: "DNS, Request/Response, HTTPS" },
  { id: "html", label: "HTML untuk Halaman Web", desc: "Semantik, Struktur, Form" },
  { id: "css", label: "CSS & Tampilan Responsif", desc: "Flexbox, Grid, Media Query" },
  { id: "javascript", label: "JavaScript & DOM", desc: "ES6+, Event Loop, Async" },
  { id: "backend", label: "Backend Developer", desc: "REST, SQL, Auth, Deploy" },
  { id: "ai-engineering", label: "AI Engineering", desc: "LLM, RAG, Agents, LLMOps" },
];

const LEVELS = [
  { id: "beginner", label: "Pemula", desc: "Belum pernah coding — mulai dari nol tanpa asesmen." },
  { id: "basic", label: "Dasar", desc: "Paham logika & konsep dasar — wajib asesmen 10 menit." },
  { id: "intermediate", label: "Menengah", desc: "Terbiasa memecahkan masalah — wajib asesmen 10 menit." },
  { id: "advanced", label: "Lanjutan", desc: "Penalaran kuat & cepat — wajib asesmen 10 menit." },
];

const LEVEL_RANK: Record<string, number> = {
  beginner: 0,
  basic: 1,
  intermediate: 2,
  advanced: 3,
};

const LEVEL_LABEL: Record<string, string> = {
  beginner: "Pemula",
  basic: "Dasar",
  intermediate: "Menengah",
  advanced: "Lanjutan",
};

function levelRank(level: string | null | undefined): number {
  return LEVEL_RANK[level ?? "beginner"] ?? 0;
}

function levelLabel(level: string | null | undefined): string {
  return LEVEL_LABEL[level ?? "beginner"] ?? (level || "—");
}

// ===== State =====
let selectedTopics: string[] = [];
let selectedLevel: string | null = null;
let selectedCodeLearning = true;
let selectedLevelChange: string | null = null;
let activeConcept: ConceptDetail | null = null;
let activeTopicDetail: TopicDetail | null = null;
let activeCodeTopic: TopicDetail | null = null;
let activeTrackId: string | null = null;
let lessonTopicId: string | null = null;
let lastNextAction: (() => void) | null = null;
let assessmentState: AssessmentState | null = null;
let assessmentInterval: number | null = null;
let currentUser: AuthResponse["user"] | null = null;
let menuSelectedTrackId: string | null = null;
let lastDueCount = 0;
let lastOutcomeNext: Concept | null = null;
let menuSelectedTrackTitle = "";
let recallSubmitting = false;
let sideMenuReturnFocus: HTMLElement | null = null;
let studySession: StudySessionState = emptyStudySession();
let studySessionUserId: string | null = null;
let accessToken: string | null = null;
let refreshToken: string | null = null;
let authShowingRegister = false;
let refreshInFlight: Promise<boolean> | null = null;
let logoutInFlight: Promise<void> | null = null;
let authEpoch = 0;
let activeLessonTrackDetail: TrackDetail | null = null;
let docsScrollRaf: number | null = null;
let codeSubmitting = false;
let activeCodeRoute: { trackId: string; topicId: string } | null = null;
let lessonRequestSeq = 0;
let codeRequestSeq = 0;
let recallRequestSeq = 0;

// ===== DOM Helpers =====
function $(id: string): HTMLElement {
  // Call sites pass CSS-style "#topic-grid"; getElementById needs the bare
  // id. Accept both forms so a lookup can never silently miss.
  const el = document.getElementById(id.replace(/^#/, ""));
  if (!el) throw new Error(`#${id.replace(/^#/, "")} not found`);
  return el;
}

function $$(selector: string, root: Document | HTMLElement = document): NodeListOf<HTMLElement> {
  return root.querySelectorAll(selector);
}

// ===== Reading comfort (theme + reading size) =====
type ReadingTheme = "comfort" | "light" | "dark";
const READING_THEME_ORDER: ReadingTheme[] = ["comfort", "light", "dark"];
const READING_THEME_LABEL: Record<ReadingTheme, string> = {
  comfort: "Nyaman",
  light: "Terang",
  dark: "Gelap",
};
const READING_THEME_META: Record<ReadingTheme, string> = {
  comfort: "#f4efe3",
  light: "#f8faf8",
  dark: "#121915",
};
const READING_SIZE_MIN = 15;
const READING_SIZE_MAX = 22;
const READING_SIZE_DEFAULT = 17;
let readingTheme: ReadingTheme = "comfort";
let readingSize = READING_SIZE_DEFAULT;

function isReadingTheme(value: unknown): value is ReadingTheme {
  return typeof value === "string" && (READING_THEME_ORDER as string[]).includes(value);
}

function clampReadingSize(value: number): number {
  if (!Number.isFinite(value)) return READING_SIZE_DEFAULT;
  return Math.min(READING_SIZE_MAX, Math.max(READING_SIZE_MIN, Math.round(value)));
}

function applyReadingPreferences(persist = true): void {
  document.documentElement.dataset.theme = readingTheme;
  document.documentElement.style.setProperty("--reading-size", `${readingSize}px`);
  if (persist) {
    try {
      localStorage.setItem("domain_theme", readingTheme);
      localStorage.setItem("domain_reading_size", String(readingSize));
    } catch {
      // Storage is optional; the chosen theme still applies for this visit.
    }
  }
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", READING_THEME_META[readingTheme]);
  $$("[data-theme-option]").forEach((el) => {
    el.setAttribute("aria-pressed", String(el.dataset.themeOption === readingTheme));
  });
  const sizeLabel = document.getElementById("reading-font-label");
  if (sizeLabel) sizeLabel.textContent = `${readingSize}px`;
  $$("[data-theme-cycle]").forEach((btn) => {
    btn.textContent = `Tema: ${READING_THEME_LABEL[readingTheme]}`;
    btn.setAttribute("aria-label", `Ganti tema tampilan, sekarang ${READING_THEME_LABEL[readingTheme]}`);
  });
  $$("[data-font-dec]").forEach((btn) => {
    (btn as HTMLButtonElement).disabled = readingSize <= READING_SIZE_MIN;
  });
  $$("[data-font-inc]").forEach((btn) => {
    (btn as HTMLButtonElement).disabled = readingSize >= READING_SIZE_MAX;
  });
}

function loadReadingPreferences(): void {
  try {
    const savedTheme = localStorage.getItem("domain_theme");
    if (isReadingTheme(savedTheme)) readingTheme = savedTheme;
    const savedSize = Number(localStorage.getItem("domain_reading_size"));
    if (Number.isFinite(savedSize) && savedSize > 0) readingSize = clampReadingSize(savedSize);
  } catch {
    // Fall back to the warm, low-glare defaults.
  }
  applyReadingPreferences(false);
}

function setReadingTheme(theme: ReadingTheme): void {
  readingTheme = theme;
  applyReadingPreferences();
}

function cycleReadingTheme(): void {
  const index = READING_THEME_ORDER.indexOf(readingTheme);
  setReadingTheme(READING_THEME_ORDER[(index + 1) % READING_THEME_ORDER.length]);
}

function changeReadingSize(delta: number): void {
  readingSize = clampReadingSize(readingSize + delta);
  applyReadingPreferences();
}

function setShortcutButtonLabel(
  button: HTMLButtonElement | null,
  label: string,
  shortcut?: string,
): void {
  if (!button) return;
  button.replaceChildren(document.createTextNode(label));
  if (shortcut) {
    const span = document.createElement("span");
    span.className = "kbd-hint";
    span.textContent = shortcut;
    button.append(span);
  }
}

// ===== Docs reading progress, TOC, and sandbox notes =====
function setActiveTocLink(navId: string, targetId: string | null): void {
  const nav = document.getElementById(navId);
  if (!nav) return;
  nav.querySelectorAll<HTMLAnchorElement>("a[data-toc-target]").forEach((link) => {
    link.classList.toggle("is-active", link.dataset.tocTarget === targetId);
  });
}

function syncDocsToc(tocId: string): void {
  const nav = document.getElementById(tocId);
  if (!nav) return;
  nav.querySelectorAll<HTMLAnchorElement>("a[data-toc-target]").forEach((link) => {
    const target = document.getElementById(link.dataset.tocTarget || "");
    link.classList.toggle("is-hidden", !target || target.hidden);
  });
}

function updateReadingProgress(): void {
  const activePage = document.querySelector<HTMLElement>("#main-content > section:not([hidden])");
  if (!activePage || !activePage.classList.contains("docs-panel")) return;
  const article = activePage.querySelector<HTMLElement>(".docs-article");
  if (!article) return;
  const tocNav = activePage.querySelector<HTMLElement>(".docs-toc nav");
  const navId = tocNav?.id ?? "";
  const links = Array.from(
    activePage.querySelectorAll<HTMLAnchorElement>('.docs-toc nav a[data-toc-target]:not(.is-hidden)'),
  );

  const rect = article.getBoundingClientRect();
  const viewport = window.innerHeight || document.documentElement.clientHeight || 800;
  const total = Math.max(1, rect.height - viewport + 180);
  const scrolled = Math.min(total, Math.max(0, 120 - rect.top));
  const pct = Math.round(Math.min(100, Math.max(0, (scrolled / total) * 100)));
  const fill = activePage.querySelector<HTMLElement>(".docs-progress span");
  const label = activePage.querySelector<HTMLElement>(".docs-progress-label");
  if (fill) fill.style.width = `${pct}%`;
  if (label) label.textContent = `${pct}% terbaca`;

  if (links.length === 0) return;
  let activeTarget: string | null = null;
  for (const link of links) {
    const targetId = link.dataset.tocTarget || "";
    const target = document.getElementById(targetId);
    if (!target) continue;
    if (target.getBoundingClientRect().top <= 150) activeTarget = targetId;
  }
  if (!activeTarget) activeTarget = links[0]?.dataset.tocTarget ?? null;
  if (navId) setActiveTocLink(navId, activeTarget);
}

function scheduleReadingProgress(): void {
  if (docsScrollRaf !== null) return;
  const raf = window.requestAnimationFrame || ((cb: FrameRequestCallback) => window.setTimeout(() => cb(Date.now()), 16));
  docsScrollRaf = raf(() => {
    docsScrollRaf = null;
    updateReadingProgress();
  });
}

function resetReadingProgressUI(): void {
  const activePage = document.querySelector<HTMLElement>("#main-content > section:not([hidden])");
  const fill = activePage?.querySelector<HTMLElement>(".docs-progress span");
  const label = activePage?.querySelector<HTMLElement>(".docs-progress-label");
  if (fill) fill.style.width = "0%";
  if (label) label.textContent = "0% terbaca";
  setActiveTocLink("lesson-toc", "lesson-section-summary");
  setActiveTocLink("recall-toc", "recall-section-question");
}

function bindTocNavigation(navId: string): void {
  const nav = document.getElementById(navId);
  if (!nav) return;
  nav.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    const link = target?.closest<HTMLAnchorElement>("a[data-toc-target]");
    if (!link) return;
    event.preventDefault();
    const targetId = link.dataset.tocTarget || "";
    const section = document.getElementById(targetId);
    if (!section) return;
    setActiveTocLink(navId, targetId);
    if (typeof section.scrollIntoView === "function") {
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
}

function lessonNoteKey(topicId: string): string {
  return `domain_lesson_note_${topicId}`;
}

function updateLessonNoteUI(): void {
  const note = document.getElementById("lesson-note") as HTMLTextAreaElement | null;
  if (!note) return;
  const count = note.value.length;
  const counter = document.getElementById("lesson-note-count");
  if (counter) counter.textContent = `${count}/4000 karakter`;
  const status = document.getElementById("lesson-note-status");
  if (status) status.textContent = count > 0 ? "Catatan tersimpan otomatis" : "Belum ada catatan";
  const clear = document.getElementById("lesson-note-clear") as HTMLButtonElement | null;
  if (clear) clear.disabled = count === 0;
}

function loadLessonNote(topicId: string): void {
  const note = document.getElementById("lesson-note") as HTMLTextAreaElement | null;
  if (!note) return;
  try {
    note.value = localStorage.getItem(lessonNoteKey(topicId)) ?? "";
  } catch {
    note.value = "";
  }
  updateLessonNoteUI();
}

function saveLessonNote(): void {
  if (!activeTopicDetail) return;
  const note = document.getElementById("lesson-note") as HTMLTextAreaElement | null;
  if (!note) return;
  try {
    if (note.value) localStorage.setItem(lessonNoteKey(activeTopicDetail.id), note.value);
    else localStorage.removeItem(lessonNoteKey(activeTopicDetail.id));
  } catch {
    // Notes are a convenience; keep them in the textarea for this visit.
  }
  updateLessonNoteUI();
}

function recallDraftKey(conceptId: string): string {
  return `domain_recall_draft_${conceptId}`;
}

function readRecallDraft(conceptId: string): string {
  try {
    return localStorage.getItem(recallDraftKey(conceptId)) ?? "";
  } catch {
    return "";
  }
}

function clearRecallDraft(conceptId: string): void {
  try {
    localStorage.removeItem(recallDraftKey(conceptId));
  } catch {
    // ignore storage failures
  }
}

function updateRecallSandboxUI(): void {
  const answer = document.getElementById("recall-answer") as HTMLTextAreaElement | null;
  if (!answer) return;
  const value = answer.value;
  const words = value.trim() ? value.trim().split(/\s+/).length : 0;
  const stats = document.getElementById("recall-stats");
  if (stats) stats.textContent = `${words} kata · ${value.length}/4000 karakter`;
  const status = document.getElementById("recall-save-status");
  if (status) status.textContent = value.length > 0 ? "Draf tersimpan otomatis" : "Belum ada draf";
  const clear = document.getElementById("recall-draft-clear") as HTMLButtonElement | null;
  if (clear) clear.disabled = value.length === 0;
}

function saveRecallDraft(): void {
  if (!activeConcept) return;
  const answer = document.getElementById("recall-answer") as HTMLTextAreaElement | null;
  if (!answer) return;
  try {
    if (answer.value) localStorage.setItem(recallDraftKey(activeConcept.concept.id), answer.value);
    else localStorage.removeItem(recallDraftKey(activeConcept.concept.id));
  } catch {
    // Draft saving is best-effort.
  }
  updateRecallSandboxUI();
}

// ===== Study session (persisted per user/day) =====
function todayKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function emptyStudySession(): StudySessionState {
  return {
    date: todayKey(),
    attempts: 0,
    passes: 0,
    mastered: [],
    codeAttempts: 0,
    codePasses: 0,
    completedTopicIds: [],
  };
}

function studySessionKey(userId: string): string {
  return `domain_study_session_${userId}`;
}

function readStudySession(userId: string): StudySessionState {
  try {
    const raw = localStorage.getItem(studySessionKey(userId));
    if (!raw) return emptyStudySession();
    const parsed = JSON.parse(raw) as Partial<StudySessionState>;
    if (parsed.date !== todayKey()) return emptyStudySession();
    return {
      date: parsed.date,
      attempts: Math.max(0, Math.floor(Number(parsed.attempts) || 0)),
      passes: Math.max(0, Math.floor(Number(parsed.passes) || 0)),
      mastered: Array.isArray(parsed.mastered)
        ? parsed.mastered.filter((item): item is string => typeof item === "string")
        : [],
      codeAttempts: Math.max(0, Math.floor(Number(parsed.codeAttempts) || 0)),
      codePasses: Math.max(0, Math.floor(Number(parsed.codePasses) || 0)),
      completedTopicIds: Array.isArray(parsed.completedTopicIds)
        ? parsed.completedTopicIds.filter((item): item is string => typeof item === "string")
        : [],
    };
  } catch {
    return emptyStudySession();
  }
}

function saveStudySession(): void {
  if (!studySessionUserId) return;
  try {
    localStorage.setItem(studySessionKey(studySessionUserId), JSON.stringify(studySession));
  } catch {
    // Storage is optional; in-memory session still drives the UI.
  }
}

function ensureStudySessionForCurrentUser(): void {
  if (!currentUser) {
    studySession = emptyStudySession();
    studySessionUserId = null;
    updateSessionUI();
    return;
  }
  if (studySessionUserId !== currentUser.id) {
    studySessionUserId = currentUser.id;
    studySession = readStudySession(currentUser.id);
  } else if (studySession.date !== todayKey()) {
    studySession = emptyStudySession();
    saveStudySession();
  }
  updateSessionUI();
}

function resetStudySession(): void {
  studySession = emptyStudySession();
  saveStudySession();
  updateSessionUI();
}

function clearStudySessionMemory(): void {
  studySession = emptyStudySession();
  studySessionUserId = null;
  updateSessionUI();
}

function hasStudyActivity(): boolean {
  return !!currentUser && studySession.attempts + studySession.codeAttempts > 0;
}

function updateSessionUI(): void {
  const wrap = document.getElementById("study-session");
  const btn = document.getElementById("finish-session-btn");
  const summary = document.getElementById("study-session-summary");
  const active = hasStudyActivity();
  if (wrap) wrap.hidden = !active;
  if (btn) btn.hidden = !active;
  if (active && summary) {
    const activities = studySession.attempts + studySession.codeAttempts;
    const passes = studySession.passes + studySession.codePasses;
    summary.textContent = `${activities} aktivitas selesai · ${passes} lolos · ${studySession.completedTopicIds.length} topik tuntas`;
  }
}

function ensureCurrentSessionDate(): void {
  if (studySession.date !== todayKey()) studySession = emptyStudySession();
}

function recordRecallActivity(conceptTitle: string, outcome: AttemptOutcome): void {
  ensureCurrentSessionDate();
  studySession.attempts += 1;
  if (outcome.record.passed) studySession.passes += 1;
  if (outcome.state === "mastered" && !studySession.mastered.includes(conceptTitle)) {
    studySession.mastered.push(conceptTitle);
  }
  if (
    outcome.topic_completed &&
    outcome.topic_id &&
    !studySession.completedTopicIds.includes(outcome.topic_id)
  ) {
    studySession.completedTopicIds.push(outcome.topic_id);
  }
  saveStudySession();
  updateSessionUI();
}

function recordCodeActivity(topicId: string, outcome: CodeAttemptOutcome): void {
  ensureCurrentSessionDate();
  studySession.codeAttempts += 1;
  if (outcome.passed) studySession.codePasses += 1;
  if (outcome.topic_completed && !studySession.completedTopicIds.includes(topicId)) {
    studySession.completedTopicIds.push(topicId);
  }
  saveStudySession();
  updateSessionUI();
}

// ===== API =====
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init?.headers as Record<string, string> ?? {}),
  };
  if (accessToken) {
    headers["Authorization"] = `Bearer ${accessToken}`;
  }

  const noRefresh =
    path === "/auth/login" ||
    path === "/auth/register" ||
    path === "/auth/refresh" ||
    path === "/auth/logout" ||
    path === "/auth/forgot_password" ||
    path === "/auth/reset_password";
  const res = await fetch(`${API}${path}`, {
    headers,
    ...init,
  });

  if (res.status === 401 && refreshToken && !noRefresh) {
    // Try refresh once, then retry the original request.
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return api<T>(path, init);
    }
    // A logout (from the user or another failing call) may already have run.
    if (refreshToken) await logout();
    throw new Error("Sesi berakhir, silakan login lagi");
  }

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) detail = body.error;
    } catch {
      // keep status text
    }
    throw new Error(detail);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

// ===== Auth =====
async function login(email: string, password: string): Promise<void> {
  const data = await api<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  setAuth(data);
}

async function register(name: string, email: string, password: string): Promise<void> {
  const data = await api<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  });
  setAuth(data);
}

async function refreshAccessToken(): Promise<boolean> {
  if (!refreshToken) return false;
  // Single-flight: a burst of 401s (dashboard loads several endpoints at once)
  // must share one rotation request, otherwise the losing calls would replay
  // the old token and sign the user out.
  if (refreshInFlight) return refreshInFlight;

  const epoch = authEpoch;
  const attempted = refreshToken;
  const run = (async (): Promise<boolean> => {
    try {
      const data = await api<{ access_token: string; refresh_token?: string }>("/auth/refresh", {
        method: "POST",
        body: JSON.stringify({ refresh_token: attempted }),
      });
      if (epoch !== authEpoch) return false;
      accessToken = data.access_token;
      localStorage.setItem("domain_access_token", accessToken);
      if (data.refresh_token) {
        refreshToken = data.refresh_token;
        localStorage.setItem("domain_refresh_token", refreshToken);
      }
      return true;
    } catch {
      if (epoch !== authEpoch) return false;
      // Another tab may have rotated the session while this one was offline.
      const storedRefresh = localStorage.getItem("domain_refresh_token");
      const storedAccess = localStorage.getItem("domain_access_token");
      if (storedRefresh && storedRefresh !== attempted && storedAccess) {
        refreshToken = storedRefresh;
        accessToken = storedAccess;
        const storedUser = localStorage.getItem("domain_user");
        if (storedUser) {
          try {
            currentUser = JSON.parse(storedUser) as AuthResponse["user"];
          } catch {
            // keep the in-memory user
          }
        }
        applyAuthUI();
        return true;
      }
      return false;
    }
  })();

  refreshInFlight = run;
  try {
    return await run;
  } finally {
    if (refreshInFlight === run) refreshInFlight = null;
  }
}

function setAuth(data: AuthResponse): void {
  authEpoch += 1;
  refreshInFlight = null;
  logoutInFlight = null;
  currentUser = data.user;
  accessToken = data.access_token;
  refreshToken = data.refresh_token;
  localStorage.setItem("domain_user", JSON.stringify(currentUser));
  localStorage.setItem("domain_access_token", accessToken);
  localStorage.setItem("domain_refresh_token", refreshToken);
  applyAuthUI();
}

async function loadSession(): Promise<boolean> {
  const userStr = localStorage.getItem("domain_user");
  const at = localStorage.getItem("domain_access_token");
  const rt = localStorage.getItem("domain_refresh_token");

  if (userStr && at && rt) {
    try {
      currentUser = JSON.parse(userStr);
      accessToken = at;
      refreshToken = rt;
      // Verify token still works and refresh the cached profile so level /
      // code-learning changes from another device are not stale.
      const me = await api<AuthUser>("/auth/me");
      currentUser = me;
      localStorage.setItem("domain_user", JSON.stringify(currentUser));
      applyAuthUI();
      return true;
    } catch {
      // Token invalid/expired - clear only auth tokens, preserve survey data
      authEpoch += 1;
      refreshInFlight = null;
      logoutInFlight = null;
      currentUser = null;
      accessToken = null;
      refreshToken = null;
      localStorage.removeItem("domain_user");
      localStorage.removeItem("domain_access_token");
      localStorage.removeItem("domain_refresh_token");
      // Survey data (topics/level) is preserved intentionally
    }
  }
  return false;
}

function clearAuth(): void {
  authEpoch += 1;
  refreshInFlight = null;
  logoutInFlight = null;
  currentUser = null;
  accessToken = null;
  refreshToken = null;
  localStorage.removeItem("domain_user");
  localStorage.removeItem("domain_access_token");
  localStorage.removeItem("domain_refresh_token");
  // Preserve survey data (topics/level) so the user can log in again without
  // repeating onboarding, and keep the visible form in sync with that data.
  clearStudySessionMemory();
  setSideMenuOpen(false, false);
  restoreSurveyFromStorage();
}

function restoreSurveyFromStorage(): void {
  selectedTopics = [];
  selectedLevel = null;
  const savedCodePref = localStorage.getItem("domain_code_learning");
  if (savedCodePref !== null) selectedCodeLearning = savedCodePref !== "false";
  const savedTopics = localStorage.getItem("domain_selected_topics");
  if (savedTopics) {
    try {
      const parsed: unknown = JSON.parse(savedTopics);
      const validIds = new Set(TOPICS.map((t) => t.id));
      selectedTopics = Array.isArray(parsed)
        ? [...new Set(parsed.filter((v): v is string => typeof v === "string" && validIds.has(v)))]
        : [];
    } catch {
      selectedTopics = [];
    }
  }
  const savedLevel = localStorage.getItem("domain_selected_level");
  if (savedLevel && LEVELS.some((l) => l.id === savedLevel)) {
    selectedLevel = savedLevel;
  }
  renderTopics();
  renderLevels();
  const codeToggle = document.getElementById("code-learning-toggle") as HTMLInputElement | null;
  if (codeToggle) codeToggle.checked = selectedCodeLearning;
}

function clearAssessmentClientState(): void {
  clearAssessmentTimer();
  assessmentState = null;
  selectedLevelChange = null;
  setAssessmentLock(false);
  document.body.classList.remove("assessment-lock");
}

async function logout(): Promise<void> {
  if (logoutInFlight) return logoutInFlight;
  const run = (async (): Promise<void> => {
    const epoch = ++authEpoch;
    refreshInFlight = null;
    clearAssessmentClientState();
    const tokenToRevoke = refreshToken;
    try {
      await api("/auth/logout", {
        method: "POST",
        body: JSON.stringify({ refresh_token: tokenToRevoke }),
      });
    } catch {
      // Ignore
    }
    if (epoch !== authEpoch) return; // a newer login superseded this logout
    // Clear auth tokens but preserve survey data (topics/level)
    currentUser = null;
    accessToken = null;
    refreshToken = null;
    localStorage.removeItem("domain_user");
    localStorage.removeItem("domain_access_token");
    localStorage.removeItem("domain_refresh_token");
    clearStudySessionMemory();
    closeOpenOverlays();
    setSideMenuOpen(false, false);
    restoreSurveyFromStorage();
    showPage("page-topic");
    updateProgressDots(1);
    $("#topbar").hidden = true;
    $("#footer").hidden = true;
    $("#logo-bg").classList.remove("logo-bg--subtle");
  })();
  logoutInFlight = run;
  try {
    return await run;
  } finally {
    if (logoutInFlight === run) logoutInFlight = null;
  }
}

function applyAuthUI(): void {
  if (currentUser) {
    const locked = !!assessmentState;
    $("#topbar").hidden = locked;
    $("#footer").hidden = locked;
    $("#logo-bg").classList.toggle("logo-bg--subtle", !locked);
    $("#user-name").textContent = currentUser.name;
    $("#user-level").textContent = levelLabel(currentUser.level);
    $("#user-avatar").textContent = currentUser.name.charAt(0).toUpperCase();
    $("#menu-user-name").textContent = currentUser.name;
    $("#menu-user-email").textContent = currentUser.email;
    $("#menu-user-level").textContent = levelLabel(currentUser.level);
    $("#menu-user-avatar").textContent = currentUser.name.charAt(0).toUpperCase();
    const topicLabels = Array.isArray(currentUser.topics)
      ? currentUser.topics.map((id) => TOPICS.find((topic) => topic.id === id)?.label ?? id)
      : [];
    $("#menu-topics-value").textContent = topicLabels.length > 0 ? topicLabels.join(", ") : "—";
    const codeToggle = document.getElementById("menu-code-learning") as HTMLInputElement | null;
    if (codeToggle) codeToggle.checked = currentUser.code_learning !== false;
    const firstName = currentUser.name.trim().split(/\s+/)[0] || currentUser.name;
    const dashboardTitle = document.getElementById("dashboard-title");
    if (dashboardTitle) dashboardTitle.textContent = `Halo, ${firstName}`;
    ensureStudySessionForCurrentUser();
  } else {
    $("#topbar").hidden = true;
    $("#footer").hidden = true;
    $("#logo-bg").classList.remove("logo-bg--subtle");
    setSideMenuOpen(false, false);
    ensureStudySessionForCurrentUser();
  }
}

// ===== Page Navigation =====
type PageId =
  | "page-topic"
  | "page-level"
  | "page-auth"
  | "page-forgot"
  | "page-dashboard"
  | "page-map"
  | "page-lesson"
  | "page-code"
  | "page-recall"
  | "page-result"
  | "page-tracks"
  | "page-reviews"
  | "page-coach"
  | "page-level-change"
  | "page-assessment";

function showPage(pageId: PageId): void {
  // While the 10-minute assessment is live the user cannot navigate away.
  if (assessmentState && pageId !== "page-assessment") return;
  closeSideMenu(false);
  const pages = [
    "page-topic",
    "page-level",
    "page-auth",
    "page-forgot",
    "page-dashboard",
    "page-map",
    "page-lesson",
    "page-code",
    "page-recall",
    "page-result",
    "page-tracks",
    "page-reviews",
    "page-coach",
    "page-level-change",
    "page-assessment",
  ] as PageId[];
  pages.forEach((id) => {
    const el = $(id);
    if (id === pageId) {
      el.hidden = false;
      el.classList.remove("hidden");
      // Trigger reveal animation
      requestAnimationFrame(() => el.classList.add("is-visible"));
    } else {
      el.hidden = true;
      el.classList.add("hidden");
      el.classList.remove("is-visible");
    }
  });
  const app = document.getElementById("app");
  if (app) {
    app.classList.toggle(
      "is-wide",
      pageId === "page-lesson" || pageId === "page-code" || pageId === "page-recall",
    );
  }
  resetReadingProgressUI();
  scheduleReadingProgress();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function updateProgressDots(step: number): void {
  // Each page has its own indicator; scope by the dot's own data-step so
  // indicators on later pages are not offset by earlier pages' dots.
  $$(".page-dot").forEach((dot) => {
    const dotStep = Number(dot.dataset.step) || 0;
    dot.classList.toggle("active", dotStep === step);
    dot.classList.toggle("completed", dotStep < step);
  });
}

// ===== Toast =====
function showToast(message: string, type: "success" | "error" | "info" = "info"): void {
  const container = $("#toast-container");
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add("show"));
  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ===== Side menu =====
function setSideMenuOpen(open: boolean, restoreFocus = true): void {
  const menu = document.getElementById("topbar-menu");
  const backdrop = document.getElementById("side-menu-backdrop");
  const btn = document.getElementById("topbar-menu-btn") as HTMLButtonElement | null;
  if (!menu || !backdrop) return;
  if (open && (assessmentState || !currentUser)) return;
  if (open) {
    const active = document.activeElement as HTMLElement | null;
    sideMenuReturnFocus = active && active !== document.body ? active : btn;
  }
  menu.hidden = !open;
  backdrop.hidden = !open;
  document.body.classList.toggle("side-menu-open", open);
  if (btn) {
    btn.setAttribute("aria-expanded", String(open));
    btn.setAttribute("aria-label", open ? "Tutup menu" : "Buka menu");
    btn.disabled = !!assessmentState;
  }
  if (open) {
    document.getElementById("side-menu-close")?.focus();
  } else if (restoreFocus) {
    const target = sideMenuReturnFocus ?? btn;
    sideMenuReturnFocus = null;
    (target?.isConnected ? target : btn)?.focus?.();
  } else {
    sideMenuReturnFocus = null;
  }
}

function closeSideMenu(restoreFocus = false): void {
  if (document.getElementById("topbar-menu")?.hidden === false) {
    setSideMenuOpen(false, restoreFocus);
    return;
  }
  document.getElementById("side-menu-backdrop")?.setAttribute("hidden", "");
  document.body.classList.remove("side-menu-open");
}

function trapSideMenuFocus(event: KeyboardEvent): void {
  const menu = document.getElementById("topbar-menu");
  if (!menu || menu.hidden) return;
  const focusable = Array.from(
    menu.querySelectorAll<HTMLElement>("button, input, summary, a[href]"),
  ).filter((el) => !(el as HTMLButtonElement).disabled && !el.hidden);
  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = document.activeElement as HTMLElement | null;
  if (event.shiftKey) {
    if (active === first || !menu.contains(active)) {
      event.preventDefault();
      last.focus();
    }
  } else if (active === last || !menu.contains(active)) {
    event.preventDefault();
    first.focus();
  }
}

// ===== Overlay sheets =====
// Onboarding pickers slide in from the right. Only the sheet body scrolls.
let overlayReturnFocus: HTMLElement | null = null;

function openOverlay(overlay: HTMLElement): void {
  overlayReturnFocus = document.activeElement as HTMLElement | null;
  overlay.hidden = false;
  document.body.classList.add("overlay-open");
  const closeBtn = overlay.querySelector<HTMLElement>(".overlay-head .icon-btn");
  (closeBtn ?? overlay.querySelector<HTMLElement>("input"))?.focus();
}

function closeOverlay(overlay: HTMLElement, restoreFocus = true): void {
  overlay.hidden = true;
  if (!document.querySelector(".overlay:not([hidden])")) {
    document.body.classList.remove("overlay-open");
  }
  if (restoreFocus) {
    overlayReturnFocus?.focus();
    overlayReturnFocus = null;
  }
}

function closeOpenOverlays(): void {
  $$(".overlay:not([hidden])").forEach((overlay) => {
    overlay.hidden = true;
  });
  document.body.classList.remove("overlay-open");
  overlayReturnFocus?.focus();
  overlayReturnFocus = null;
}

// ===== Topic Page =====
function syncTopicNext(): void {
  ($("#topic-next") as HTMLButtonElement).disabled = selectedTopics.length === 0;
  const hint = $("#topic-hint");
  hint.textContent =
    selectedTopics.length === 0
      ? "Pilih minimal satu topik untuk melanjutkan."
      : `${selectedTopics.length} topik terpilih — tekan Lanjut untuk memilih tingkatmu.`;
  const count = $("#topic-menu-count");
  count.hidden = selectedTopics.length === 0;
  count.textContent = String(selectedTopics.length);
  const triggerValue = document.getElementById("topic-trigger-value");
  if (triggerValue) {
    triggerValue.textContent =
      selectedTopics.length === 0
        ? "Pilih topik"
        : `${selectedTopics.length} topik dipilih`;
  }
  $("#topic-summary").textContent =
    selectedTopics.length === 0
      ? "Belum ada topik dipilih."
      : TOPICS.filter((t) => selectedTopics.includes(t.id))
          .map((t) => t.label)
          .join(", ");
}

function renderTopics(): void {
  const grid = $("#topic-grid");
  grid.replaceChildren();
  TOPICS.forEach((topic) => {
    const isSelected = selectedTopics.includes(topic.id);
    const card = document.createElement("label");
    card.className = `choice-card${isSelected ? " selected" : ""}`;
    const input = document.createElement("input");
    input.type = "checkbox";
    input.name = "topic";
    input.value = topic.id;
    input.checked = isSelected;
    const text = document.createElement("span");
    text.className = "choice-text";
    const title = document.createElement("span");
    title.className = "choice-title";
    title.textContent = topic.label;
    const desc = document.createElement("small");
    desc.textContent = topic.desc;
    text.append(title, desc);
    card.append(input, text);
    // Native <label> activation toggles the checkbox and fires "change";
    // do not also toggle manually on click, that cancels/duplicates the pick.
    input.addEventListener("change", () => handleTopicChange(input));
    grid.appendChild(card);
  });
  syncTopicNext();
}

function handleTopicChange(input: HTMLInputElement): void {
  const card = input.closest(".choice-card") as HTMLElement;
  if (input.checked) {
    if (!selectedTopics.includes(input.value)) selectedTopics.push(input.value);
    card.classList.add("selected");
  } else {
    selectedTopics = selectedTopics.filter((t) => t !== input.value);
    card.classList.remove("selected");
  }
  $("#topic-error").hidden = true;
  syncTopicNext();
}

async function handleTopicNext(): Promise<void> {
  if (selectedTopics.length === 0) {
    $("#topic-error").hidden = false;
    $("#topic-error").textContent = "Pilih minimal satu topik dulu ya.";
    return;
  }
  // Save to localStorage for persistence
  localStorage.setItem("domain_selected_topics", JSON.stringify(selectedTopics));
  closeOverlay($("#topic-overlay"));
  showPage("page-level");
  updateProgressDots(2);
  renderLevels();
}

// ===== Level Page =====
function syncLevelNext(): void {
  ($("#level-next") as HTMLButtonElement).disabled = !selectedLevel;
  $("#level-menu-count").hidden = !selectedLevel;
  const level = LEVELS.find((l) => l.id === selectedLevel);
  const triggerValue = document.getElementById("level-trigger-value");
  if (triggerValue) triggerValue.textContent = level ? level.label : "Pilih tingkat";
  $("#level-summary").textContent = level
    ? `${level.label} dipilih.`
    : "Belum ada tingkat dipilih.";
}

function renderLevels(): void {
  const grid = $("#level-grid");
  grid.replaceChildren();
  LEVELS.forEach((level) => {
    const isSelected = selectedLevel === level.id;
    const card = document.createElement("label");
    card.className = `choice-card${isSelected ? " selected" : ""}`;
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "level";
    input.value = level.id;
    input.checked = isSelected;
    const text = document.createElement("span");
    text.className = "choice-text";
    const title = document.createElement("span");
    title.className = "choice-title";
    title.textContent = level.label;
    const desc = document.createElement("small");
    desc.textContent = level.desc;
    text.append(title, desc);
    card.append(input, text);
    input.addEventListener("change", () => handleLevelChange(input));
    grid.appendChild(card);
  });
  // Keep the button in sync when returning with a saved level.
  syncLevelNext();
}

function handleLevelChange(input: HTMLInputElement): void {
  selectedLevel = input.value;
  $$("#level-grid .choice-card").forEach((card) => card.classList.remove("selected"));
  (input.closest(".choice-card") as HTMLElement).classList.add("selected");
  $("#level-error").hidden = true;
  syncLevelNext();
}

async function handleLevelNext(): Promise<void> {
  if (!selectedLevel) {
    $("#level-error").hidden = false;
    $("#level-error").textContent = "Pilih tingkat dulu ya.";
    return;
  }
  localStorage.setItem("domain_selected_level", selectedLevel);
  localStorage.setItem("domain_code_learning", String(selectedCodeLearning));
  closeOverlay($("#level-overlay"));
  showPage("page-auth");
  updateProgressDots(3);
}

function handleLevelBack(): void {
  closeOpenOverlays();
  showPage("page-topic");
  updateProgressDots(1);
}

// ===== Auth Page =====
function toggleAuthMode(showRegister: boolean): void {
  authShowingRegister = showRegister;
  $("#login-form").classList.toggle("hidden", showRegister);
  $("#register-form").classList.toggle("hidden", !showRegister);
  $("#auth-toggle-text").textContent = showRegister ? "Sudah punya akun? " : "Belum punya akun? ";
  ($("#auth-toggle") as HTMLElement).textContent = showRegister ? "Masuk di sini" : "Daftar di sini";
  $("#auth-eyebrow").textContent = showRegister ? "Buat Akun Baru" : "Masuk ke Domain";
  $("#login-error").hidden = true;
  $("#register-error").hidden = true;
}

async function enterAuthenticatedApp(welcome?: string): Promise<void> {
  // A pending locked assessment takes priority over the dashboard.
  if (await resumeActiveAssessment()) return;
  if (welcome) showToast(welcome, "success");
  showPage("page-dashboard");
  updateProgressDots(4);
  await loadDashboard();
}

async function handleLogin(e: SubmitEvent): Promise<void> {
  e.preventDefault();
  const email = ($("#login-email") as HTMLInputElement).value.trim();
  const password = ($("#login-password") as HTMLInputElement).value;
  const btn = $("#login-form").querySelector("button[type=submit]") as HTMLButtonElement;
  btn.disabled = true;
  btn.textContent = "Masuk...";

  try {
    await login(email, password);
    // Existing accounts keep their own level and code preference: onboarding
    // survey selections are only applied when creating a new account.
    await enterAuthenticatedApp("Berhasil masuk!");
  } catch (error) {
    $("#login-error").hidden = false;
    $("#login-error").textContent = (error as Error).message;
    showToast((error as Error).message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Masuk";
  }
}

async function handleRegister(e: SubmitEvent): Promise<void> {
  e.preventDefault();
  const name = ($("#register-name") as HTMLInputElement).value.trim();
  const email = ($("#register-email") as HTMLInputElement).value.trim();
  const password = ($("#register-password") as HTMLInputElement).value;
  const btn = $("#register-form").querySelector("button[type=submit]") as HTMLButtonElement;
  btn.disabled = true;
  btn.textContent = "Mendaftar...";

  try {
    await register(name, email, password);
    await saveSurveyToBackend();
    const target = selectedLevel;
    if (currentUser && target && levelRank(target) > levelRank(currentUser.level)) {
      showToast("Akun dibuat. Selesaikan asesmen level 10 menit.", "success");
      try {
        await beginAssessment(target);
      } catch {
        // Akun sudah tersimpan. Kalau asesmen gagal dimulai (mis. jaringan),
        // tetap masuk dashboard; level tetap Pemula dan bisa diulang lewat
        // Ganti Level tanpa kehilangan akun.
        await enterAuthenticatedApp("Akun dibuat, tetapi asesmen gagal dimulai. Coba lagi lewat Ganti Level.");
      }
    } else {
      await enterAuthenticatedApp("Akun dibuat! Selamat datang.");
    }
  } catch (error) {
    $("#register-error").hidden = false;
    $("#register-error").textContent = (error as Error).message;
    showToast((error as Error).message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Buat Akun";
  }
}

function openForgotPage(): void {
  const loginEmail = ($("#login-email") as HTMLInputElement).value.trim();
  if (loginEmail) ($("#forgot-email") as HTMLInputElement).value = loginEmail;
  $("#forgot-request-form").classList.remove("hidden");
  $("#forgot-reset-form").classList.add("hidden");
  $("#forgot-request-error").hidden = true;
  $("#forgot-reset-error").hidden = true;
  $("#forgot-status").hidden = true;
  ($("#forgot-send-btn") as HTMLButtonElement).textContent = "Kirim Kode";
  showPage("page-forgot");
  ($("#forgot-email") as HTMLInputElement).focus();
}

async function handleForgotRequest(e: SubmitEvent): Promise<void> {
  e.preventDefault();
  const email = ($("#forgot-email") as HTMLInputElement).value.trim();
  const btn = $("#forgot-send-btn") as HTMLButtonElement;
  const errorEl = $("#forgot-request-error");
  const statusEl = $("#forgot-status");
  errorEl.hidden = true;
  statusEl.hidden = true;
  btn.disabled = true;
  btn.textContent = "Mengirim...";
  try {
    const result = await api<{ ok: boolean; message?: string }>("/auth/forgot_password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    statusEl.hidden = false;
    statusEl.textContent =
      result.message || "Jika email terdaftar, kode reset sudah dikirim. Cek inbox atau spam.";
    $("#forgot-reset-form").classList.remove("hidden");
    btn.textContent = "Kirim Ulang Kode";
    ($("#forgot-code") as HTMLInputElement).focus();
  } catch (error) {
    errorEl.hidden = false;
    errorEl.textContent = (error as Error).message;
    btn.textContent = "Kirim Kode";
  } finally {
    btn.disabled = false;
  }
}

async function handleForgotReset(e: SubmitEvent): Promise<void> {
  e.preventDefault();
  const code = ($("#forgot-code") as HTMLInputElement).value.replace(/\s+/g, "").toUpperCase();
  const newPassword = ($("#forgot-new-password") as HTMLInputElement).value;
  const confirmPassword = ($("#forgot-confirm-password") as HTMLInputElement).value;
  const btn = $("#forgot-reset-btn") as HTMLButtonElement;
  const errorEl = $("#forgot-reset-error");
  errorEl.hidden = true;

  if (code.length !== 32) {
    errorEl.hidden = false;
    errorEl.textContent = "Kode reset harus 32 karakter";
    return;
  }
  if (newPassword.length < 8) {
    errorEl.hidden = false;
    errorEl.textContent = "Kata sandi baru minimal 8 karakter";
    return;
  }
  if (newPassword !== confirmPassword) {
    errorEl.hidden = false;
    errorEl.textContent = "Ulangi kata sandi tidak sama";
    return;
  }

  btn.disabled = true;
  btn.textContent = "Menyimpan...";
  try {
    await api<{ ok: boolean; message?: string }>("/auth/reset_password", {
      method: "POST",
      body: JSON.stringify({ code, new_password: newPassword }),
    });
    const email = ($("#forgot-email") as HTMLInputElement).value.trim();
    ($("#forgot-reset-form") as HTMLFormElement).reset();
    if (email) ($("#login-email") as HTMLInputElement).value = email;
    toggleAuthMode(false);
    showPage("page-auth");
    updateProgressDots(3);
    ($("#login-password") as HTMLInputElement).focus();
    showToast("Kata sandi berhasil direset. Silakan masuk.", "success");
  } catch (error) {
    errorEl.hidden = false;
    errorEl.textContent = (error as Error).message;
  } finally {
    btn.disabled = false;
    btn.textContent = "Reset Kata Sandi";
  }
}

async function saveSurveyToBackend(): Promise<void> {
  if (!currentUser) return;
  const goalText = `${selectedLevel ?? "beginner"} — fokus: ${selectedTopics.join(", ")}`;

  try {
    // Level is intentionally NOT sent here: a higher level can only be
    // granted by the server after a locked 10-minute assessment.
    const profile: Record<string, unknown> = {
      name: currentUser.name,
      code_learning: selectedCodeLearning,
    };
    if (selectedTopics.length > 0) profile.topics = selectedTopics;
    const updated = await api<ProfileResponse>("/auth/profile", {
      method: "POST",
      body: JSON.stringify(profile),
    });
    currentUser = updated.user;
    accessToken = updated.access_token;
    localStorage.setItem("domain_user", JSON.stringify(currentUser));
    if (accessToken) localStorage.setItem("domain_access_token", accessToken);
    applyAuthUI();
  } catch {
    // Profil tetap bisa diperbarui nanti; jangan blokir onboarding.
  }

  try {
    await api("/goal", {
      method: "POST",
      body: JSON.stringify({ objective: goalText }),
    });
  } catch {
    // Ignore, localStorage has it
  }
}

function handleAuthBack(): void {
  showPage("page-level");
  updateProgressDots(2);
}

// ===== Dashboard =====
function nextTopicActionLabel(step: NextTopicStep): string {
  if (step.action === "code") {
    return (step.code_attempts ?? 0) > 0 ? "Lanjut Latihan Kode" : "Mulai Latihan Kode";
  }
  if (step.action === "recall") {
    return (step.attempts ?? 0) > 0 ? "Lanjutkan Belajar" : "Mulai Belajar";
  }
  return "Mulai Belajar";
}

function buildNextCard(
  kicker: string,
  title: string,
  subtitle: string,
  onClick: () => void,
): HTMLButtonElement {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "next-card";
  card.id = "next-concept-card";
  const copy = document.createElement("span");
  copy.className = "next-card-copy";
  const k = document.createElement("span");
  k.className = "next-card-kicker";
  k.textContent = kicker;
  const t = document.createElement("strong");
  t.className = "next-card-title";
  t.textContent = title;
  const s = document.createElement("small");
  s.className = "next-card-sub";
  s.textContent = subtitle;
  copy.append(k, t, s);
  const arrow = document.createElement("span");
  arrow.className = "next-card-arrow";
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "›";
  card.append(copy, arrow);
  card.addEventListener("click", onClick);
  return card;
}

async function goDashboard(): Promise<void> {
  closeSideMenu(false);
  showPage("page-dashboard");
  updateProgressDots(4);
  updateSessionUI();
  await loadDashboard();
}

async function loadDashboard(): Promise<void> {
  if (!currentUser) return;

  const [tracksRes, progressRes, analyticsRes, reviewsRes] = await Promise.allSettled([
    api<{ tracks: TrackSummary[] }>("/tracks"),
    api<ProgressSummary>("/progress"),
    api<AnalyticsSummary>("/analytics"),
    api<DueReviewResponse>("/reviews/due?limit=5"),
  ]);

  if (tracksRes.status === "fulfilled") {
    renderDashboardTracks(tracksRes.value.tracks);
    const selected = tracksRes.value.tracks.find((t) => t.selected);
    activeTrackId = selected?.id ?? null;
  } else {
    $("#dashboard-tracks").textContent = `Gagal memuat jalur: ${(tracksRes.reason as Error).message}`;
  }

  let mastered = 0;
  let progress: ProgressSummary = { mastered: 0, attempts: 0 };
  if (progressRes.status === "fulfilled") {
    progress = progressRes.value;
    mastered = progress.mastered;
    const hasActiveTrack =
      activeTrackId !== null || (progress.track !== undefined && progress.track !== null);
    const nextTopic = progress.next_topic;
    const nextConcept = progress.next;
    const freshStart =
      hasActiveTrack &&
      (progress.attempts ?? 0) === 0 &&
      (progress.completed_topics ?? 0) === 0 &&
      !hasStudyActivity();
    const heading = document.getElementById("continue-learning-title");
    if (heading) {
      heading.textContent = !hasActiveTrack || freshStart ? "Mulai Belajar" : "Lanjutkan Belajar";
    }

    if (!hasActiveTrack) {
      const card = buildNextCard(
        "Mulai Belajar",
        "Pilih jalur belajarmu",
        "Satu jalur aktif — progres tersimpan otomatis.",
        () => {
          showPage("page-tracks");
          updateProgressDots(4);
        },
      );
      $("#continue-learning").replaceChildren(card);
    } else if (nextTopic) {
      const actionLabel = nextTopicActionLabel(nextTopic);
      const card = buildNextCard(
        actionLabel,
        nextTopic.title,
        `${nextTopic.phase_label} · Bab ${nextTopic.chapter_number}`,
        () => openNextTopic(nextTopic),
      );
      $("#continue-learning").replaceChildren(card);
    } else if (nextConcept) {
      const card = buildNextCard(
        "Lanjutkan Belajar",
        nextConcept.title,
        "Selesaikan pemahaman konsep ini.",
        () => openRecallProgress(nextConcept),
      );
      $("#continue-learning").replaceChildren(card);
    } else {
      $("#continue-learning").textContent =
        "Semua topik di jalur aktif sudah tuntas. Tinjau ulang atau pilih jalur lain.";
    }
  } else {
    $("#continue-learning").textContent = "Belum bisa memuat langkah berikutnya.";
  }

  const hasActiveTrack =
    activeTrackId !== null || (progressRes.status === "fulfilled" && progress.track != null);

  if (analyticsRes.status === "fulfilled") {
    const analytics = analyticsRes.value;
    $("#stat-concepts").textContent = String(analytics.mastered);
    $("#stat-topics").textContent = String(progress.completed_topics ?? mastered);
    $("#stat-streak").textContent = String(analytics.streak_days);
  } else {
    $("#stat-concepts").textContent = String(mastered);
    $("#stat-topics").textContent = String(progress.completed_topics ?? mastered);
    $("#stat-streak").textContent = "0";
  }

  const coreLabel = hasActiveTrack
    ? progress.core_topics && progress.core_topics > 0
      ? `Inti 3 bulan ${progress.core_completed ?? 0}/${progress.core_topics} · Topik ${progress.completed_topics ?? 0}/${progress.total_topics ?? 0}`
      : `${mastered} konsep dikuasai`
    : "Belum ada jalur aktif";
  $("#step-label").textContent = `${coreLabel}${hasActiveTrack && progress.job_ready ? " · Siap kerja" : ""}`;

  const dueCount = reviewsRes.status === "fulfilled" ? reviewsRes.value.count : 0;
  lastDueCount = dueCount;
  const reviewsBadge = $("#reviews-menu-count");
  reviewsBadge.hidden = dueCount === 0;
  reviewsBadge.textContent = String(dueCount);
  if (reviewsRes.status === "fulfilled") {
    renderDueReviews(reviewsRes.value.reviews);
  } else {
    $("#due-reviews").textContent = "Antrean tinjauan belum bisa dimuat.";
  }

  const analytics = analyticsRes.status === "fulfilled" ? analyticsRes.value : null;
  void loadAiInsight(analytics, progress, dueCount);

  try {
    await refreshConcepts();
  } catch {
    // Concept list is supplementary; dashboard still works from the roadmap.
  }
  updateSessionUI();
}

function openNextTopic(step: NextTopicStep): void {
  if (step.action === "code") {
    void openTopicCode(step.track_id, step.topic_id);
  } else {
    void openLesson(step.track_id, step.topic_id);
  }
}

function renderDueReviews(reviews: DueReview[]): void {
  const wrap = $("#due-reviews");
  wrap.replaceChildren();
  if (reviews.length === 0) {
    const hint = document.createElement("p");
    hint.className = "hint";
    hint.textContent = "Tidak ada tinjauan jatuh tempo. Jadwal SM-2 kamu sedang rapi.";
    wrap.append(hint);
    return;
  }

  for (const review of reviews) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "choice-card due-card";
    const title = document.createElement("span");
    const strong = document.createElement("strong");
    strong.textContent = review.concept.title;
    title.append(strong);
    const small = document.createElement("small");
    const overdue = review.overdue_days > 0 ? ` · terlambat ${review.overdue_days} hari` : " · jatuh tempo hari ini";
    small.textContent = `${STATE_LABELS[review.state] ?? review.state}${overdue}`;
    card.append(title, small);
    card.addEventListener("click", () => openRecallProgress(review.concept));
    wrap.append(card);
  }
}

async function loadAiInsight(
  analytics: AnalyticsSummary | null,
  progress: ProgressSummary,
  dueCount: number,
): Promise<void> {
  const wrap = $("#ai-coach");
  const loading = document.createElement("p");
  loading.className = "hint";
  loading.textContent = "Menyusun rencana belajar...";
  wrap.replaceChildren(loading);

  try {
    const insight = await api<AiInsight>("/ai/insight", {
      method: "POST",
      body: JSON.stringify({
        analytics: analytics ?? {},
        progress,
        due_reviews: dueCount,
        user: { name: currentUser?.name, level: currentUser?.level },
      }),
    });
    renderAiInsight(insight);
  } catch {
    wrap.textContent = "AI Coach sedang tidak tersedia. Progres belajarmu tetap tersimpan.";
  }
}

function renderAiInsight(insight: AiInsight): void {
  const wrap = $("#ai-coach");
  wrap.replaceChildren();

  const head = document.createElement("div");
  head.className = "coach-head";
  const headline = document.createElement("strong");
  headline.textContent = insight.headline;
  const badge = document.createElement("span");
  badge.className = "chip";
  badge.textContent = `Kesiapan ${insight.readiness_score}/100`;
  head.append(headline, badge);

  const summary = document.createElement("p");
  summary.className = "hint";
  summary.textContent = insight.summary;

  const next = document.createElement("div");
  next.className = "coach-next";
  const nextLabel = document.createElement("strong");
  nextLabel.textContent = `Langkah sekarang: ${insight.next_action.label}`;
  const nextDetail = document.createElement("small");
  nextDetail.textContent = insight.next_action.detail;
  next.append(nextLabel, nextDetail);

  const recTitle = document.createElement("p");
  recTitle.className = "label";
  recTitle.textContent = "Rekomendasi";
  const recList = document.createElement("ul");
  recList.className = "coach-list";
  for (const rec of insight.recommendations.slice(0, 4)) {
    const li = document.createElement("li");
    const strong = document.createElement("strong");
    strong.textContent = `${rec.title} — `;
    li.append(strong, document.createTextNode(rec.detail));
    recList.append(li);
  }

  const details = document.createElement("details");
  details.className = "coach-plan";
  const planSummary = document.createElement("summary");
  planSummary.textContent = "Rencana belajar 7 hari";
  const planList = document.createElement("ol");
  for (const day of insight.seven_day_plan) {
    const li = document.createElement("li");
    const strong = document.createElement("strong");
    strong.textContent = `${day.theme} (${day.minutes} mnt) — `;
    li.append(strong, document.createTextNode(`${day.activity} Fokus: ${day.focus}.`));
    planList.append(li);
  }
  details.append(planSummary, planList);

  wrap.append(head, summary, next, recTitle, recList, details);
}

function renderDashboardTracks(tracks: TrackSummary[]): void {
  const wrap = $("#dashboard-tracks");
  wrap.replaceChildren();
  const selected = tracks.find((t) => t.selected);
  menuSelectedTrackId = selected?.id ?? null;
  menuSelectedTrackTitle = selected?.title ?? "";
  $("#menu-track-value").textContent = selected ? selected.title : "Belum dipilih";
  ($("#menu-cancel-track-btn") as HTMLButtonElement).hidden = !selected;
  tracks.forEach((track) => {
    // A div (not a nested-button-invalid <button>) so the selected card can
    // host its own "Batalkan Jalur" button.
    const card = document.createElement("div");
    card.className = `track-card${track.selected ? " is-selected" : ""}${!track.ready ? " locked" : ""}`;
    if (track.ready) {
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", track.selected ? `Buka peta ${track.title}` : `Pilih jalur ${track.title}`);
    } else {
      card.setAttribute("aria-disabled", "true");
    }

    const head = document.createElement("div");
    head.className = "track-head";
    const title = document.createElement("strong");
    title.textContent = track.title;
    const chip = document.createElement("span");
    chip.className = `chip${track.selected ? "" : " locked"}`;
    chip.textContent = track.selected ? "Jalur aktif" : track.ready ? "Buka peta" : "Terkunci";
    head.append(title, chip);

    const sub = document.createElement("span");
    sub.className = "track-sub";
    sub.textContent = track.subtitle;

    const meta = document.createElement("span");
    meta.className = "track-meta";
    meta.textContent = `${track.chapters} bab (${track.core_chapters} inti · Jago 3 bulan) · ${track.topics} topik · ${track.completed_topics} selesai`;

    const progressTrack = document.createElement("div");
    progressTrack.className = "progress-track";
    const fill = document.createElement("div");
    fill.className = "progress-fill";
    const pct =
      track.topics > 0 ? Math.round((track.completed_topics / track.topics) * 100) : 0;
    fill.style.width = `${pct}%`;
    progressTrack.append(fill);

    card.append(head, sub, meta, progressTrack);

    if (track.selected) {
      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "mini-btn danger-btn";
      cancelBtn.textContent = "Batalkan Jalur";
      cancelBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const ok = window.confirm(
          `Batalkan jalur "${track.title}"?\n\nProgres belajarmu (jawaban, skor, dan jadwal tinjauan) tetap disimpan dan bisa dilanjutkan kapan saja.`,
        );
        if (ok) void cancelTrack(track.id);
      });
      card.appendChild(cancelBtn);
    }

    if (track.ready) {
      const activate = () => void activateTrack(track);
      card.addEventListener("click", activate);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activate();
        }
      });
    }
    wrap.appendChild(card);
  });
}

async function cancelTrack(trackId: string): Promise<void> {
  try {
    await api(`/tracks/${encodeURIComponent(trackId)}/select`, { method: "DELETE" });
    activeTrackId = null;
    activeConcept = null;
    activeCodeTopic = null;
    activeTopicDetail = null;
    closeOpenOverlays();
    closeSideMenu(false);
    const activePage = document.querySelector<HTMLElement>("#main-content > section:not([hidden])");
    await loadDashboard();
    if (activePage && activePage.id !== "page-dashboard" && activePage.id !== "page-tracks") {
      showPage("page-dashboard");
      updateProgressDots(4);
    }
    showToast("Jalur dibatalkan. Progresmu tetap disimpan.", "success");
  } catch (error) {
    showToast(`Gagal membatalkan jalur: ${(error as Error).message}`, "error");
  }
}

async function activateTrack(track: TrackSummary): Promise<void> {
  if (track.selected) {
    await openTrack(track.id);
    return;
  }
  await selectTrack(track.id, track.title);
  await openTrack(track.id);
}

async function selectTrack(trackId: string, title?: string): Promise<void> {
  try {
    await api(`/tracks/${encodeURIComponent(trackId)}/select`, {
      method: "POST",
      body: JSON.stringify({ track: trackId }),
    });
    activeTrackId = trackId;
    activeConcept = null;
    await loadDashboard();
    showToast(`Jalur "${title ?? trackId}" dipilih`, "success");
  } catch (error) {
    showToast(`Gagal membuka jalur: ${(error as Error).message}`, "error");
  }
}

// ===== Recall (from existing flow) =====
function openRecallProgress(concept: Concept): void {
  // Fetch concept detail then open recall. A newer click wins over stale
  // responses so a slow request can never replace the current screen.
  const requestSeq = ++recallRequestSeq;
  api<ConceptDetail>(`/concepts/${encodeURIComponent(concept.id)}`)
    .then((detail) => {
      if (requestSeq !== recallRequestSeq) return;
      activeConcept = detail;
      // Material first: an unseen topic goes to its lesson, not the quiz.
      if (detail.concept.topic && !detail.material_viewed) {
        void openLesson(detail.concept.track, detail.concept.topic);
      } else {
        openRecall(detail);
      }
    })
    .catch((error) => {
      if (requestSeq !== recallRequestSeq) return;
      showToast(`Gagal memuat konsep: ${error.message}`, "error");
    });
}

function openRecall(detail: ConceptDetail): void {
  activeConcept = detail;
  $("#recall-question").textContent = detail.question;
  $("#recall-error").hidden = true;
  const title = document.getElementById("recall-concept-title");
  if (title) title.textContent = detail.concept.title;
  const objective = document.getElementById("recall-concept-objective");
  if (objective) objective.textContent = detail.concept.objective || "—";
  const backBtn = document.getElementById("recall-back-lesson") as HTMLButtonElement | null;
  if (backBtn) backBtn.hidden = !detail.concept.topic;
  const conceptPassed = detail.state === "tentative" || detail.state === "mastered";
  renderFlowSteps($("#recall-steps"), {
    materialDone: detail.material_viewed !== false,
    recallDone: conceptPassed,
    showCode: false,
    codeDone: false,
    active: "recall",
  });
  const meta = $("#recall-meta");
  meta.replaceChildren();
  const stateChip = document.createElement("span");
  stateChip.className = "chip";
  stateChip.textContent = STATE_LABELS[detail.state] ?? detail.state;
  const scoreChip = document.createElement("span");
  scoreChip.className = "chip";
  scoreChip.textContent =
    detail.attempts > 0 ? `Terbaik ${detail.best_score} · ${detail.passes} lolos` : "Belum ada bukti";
  meta.append(stateChip, scoreChip);
  if (detail.attempts > 0) {
    const attemptsChip = document.createElement("span");
    attemptsChip.className = "chip";
    attemptsChip.textContent = `${detail.attempts} percobaan`;
    meta.append(attemptsChip);
  }
  const answer = document.getElementById("recall-answer") as HTMLTextAreaElement | null;
  if (answer) {
    answer.value = readRecallDraft(detail.concept.id);
    answer.disabled = false;
  }
  updateRecallSandboxUI();
  showPage("page-recall");
  updateProgressDots(4);
  setActiveTocLink("recall-toc", "recall-section-question");
  answer?.focus();
}

// ===== Existing Recall/Concept/Map Logic =====
function renderConcepts(allItems: ConceptDetail[]): void {
  const list = $("#concept-list");
  list.replaceChildren();

  const visible = allItems
    .filter((item) => item.ready && item.state !== "mastered")
    .slice(0, 5);

  if (visible.length === 0) {
    const li = document.createElement("li");
    li.className = "hint";
    li.textContent =
      allItems.length === 0
        ? "Pilih jalur untuk melihat langkah belajarmu."
        : "Tidak ada pemahaman tertunda di jalur ini. Buka peta untuk lanjut ke topik berikutnya.";
    list.append(li);
    return;
  }

  visible.forEach((item, index) => {
    const li = document.createElement("li");
    li.className = "concept" + (item.state === "mastered" ? " mastered" : "");

    const idx = document.createElement("span");
    idx.className = "concept-index";
    idx.textContent = String(index + 1);

    const body = document.createElement("div");
    body.className = "concept-body";

    const title = document.createElement("p");
    title.className = "concept-title";
    title.textContent = item.concept.title;

    const objective = document.createElement("p");
    objective.className = "concept-objective";
    objective.textContent = item.concept.objective;

    const meta = document.createElement("div");
    meta.className = "concept-meta";

    const chip = document.createElement("span");
    chip.className = "chip";
    chip.textContent = STATE_LABELS[item.state] ?? item.state;

    const score = document.createElement("span");
    score.textContent =
      item.attempts > 0
        ? `${item.passes} lolos · terbaik ${item.best_score}`
        : "belum ada bukti";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mini-btn";
    const needsMaterial = !!item.concept.topic && !item.material_viewed;
    btn.textContent =
      needsMaterial || item.attempts === 0 ? "Mulai Belajar" : "Lanjutkan Belajar";
    btn.addEventListener("click", () => {
      if (needsMaterial && item.concept.topic) {
        void openLesson(item.concept.track, item.concept.topic);
      } else {
        openRecall(item);
      }
    });

    meta.append(chip, score, btn);
    body.append(title, objective, meta);
    li.append(idx, body);
    list.append(li);
  });
}

async function refreshConcepts(): Promise<void> {
  const data = await api<{ concepts: ConceptDetail[] }>(`/concepts`);
  renderConcepts(data.concepts);
  if (activeConcept) {
    const fresh = data.concepts.find((c) => c.concept.id === activeConcept?.concept.id);
    if (fresh) activeConcept = fresh;
  }
}

async function openTrack(trackId: string, scroll = true): Promise<void> {
  void scroll;
  activeTrackId = trackId;
  const list = $("#map-list");
  showPage("page-map");
  updateProgressDots(4);
  list.innerHTML = '<p class="hint">Memuat peta…</p>';

  try {
    const detail = await api<TrackDetail>(`/tracks/${encodeURIComponent(trackId)}`);
    const mapTitle = document.getElementById("map-title");
    if (mapTitle) mapTitle.textContent = detail.track.title;
    renderMap(detail);
  } catch (error) {
    list.textContent = `Gagal memuat peta: ${(error as Error).message}`;
  }
}

function topicStatusLabel(topic: TopicSummary): string {
  if (!topic.ready) return "Terkunci";
  if (topic.completed) return "Selesai";
  const recallPassed = topic.state === "tentative" || topic.state === "mastered";
  if (topic.code_required && !topic.code_passed && recallPassed) {
    return (topic.code_attempts ?? 0) > 0 ? "Lanjut Kode" : "Mulai Kode";
  }
  if ((topic.attempts ?? 0) === 0) return "Mulai Belajar";
  return "Lanjut Belajar";
}

function renderMap(detail: TrackDetail): void {
  const list = $("#map-list");
  list.replaceChildren();

  const topicsByChapter = new Map<string, TopicSummary[]>();
  for (const topic of detail.topics) {
    const arr = topicsByChapter.get(topic.chapter_id) ?? [];
    arr.push(topic);
    topicsByChapter.set(topic.chapter_id, arr);
  }

  for (const chapter of detail.chapters) {
    const section = document.createElement("section");
    section.className =
      "map-chapter" +
      (chapter.ready ? "" : " is-locked") +
      (chapter.phase === "core" ? " is-core" : " is-expert");

    const head = document.createElement("button");
    head.type = "button";
    head.className = "map-chapter-head";
    head.setAttribute("aria-expanded", chapter.ready ? "true" : "false");
    head.disabled = !chapter.ready;

    const num = document.createElement("span");
    num.className = "map-chapter-num";
    num.textContent = String(chapter.number);

    const titles = document.createElement("span");
    titles.className = "map-chapter-titles";
    const t = document.createElement("strong");
    t.textContent = chapter.title;
    const s = document.createElement("small");
    s.textContent = `${chapter.phase_label} · ${chapter.subtitle}`;
    titles.append(t, s);

    const state = document.createElement("span");
    state.className = "chip" + (chapter.ready ? "" : " locked");
    state.textContent = chapter.ready ? "Terbuka" : "Terkunci";
    head.append(num, titles, state);

    const body = document.createElement("div");
    body.className = "map-topics";
    body.hidden = !chapter.ready;

    head.addEventListener("click", () => {
      body.hidden = !body.hidden;
      head.setAttribute("aria-expanded", String(!body.hidden));
    });

    const topics = topicsByChapter.get(chapter.id) ?? [];
    if (chapter.guide) {
      const guide = document.createElement("p");
      guide.className = "map-guide";
      guide.textContent = chapter.guide;
      body.append(guide);
    }

    for (const topic of topics) {
      const row = document.createElement("button");
      row.type = "button";
      row.className =
        "map-topic" +
        (topic.completed ? " is-mastered" : "") +
        (topic.ready ? "" : " is-locked");
      row.dataset.topicId = topic.id;
      row.dataset.trackId = detail.track.id;
      row.disabled = !topic.ready;

      const main = document.createElement("span");
      main.className = "map-topic-main";
      const tt = document.createElement("strong");
      tt.textContent = topic.title;
      const dd = document.createElement("small");
      dd.textContent = topic.detail;
      main.append(tt, dd);

      const chip = document.createElement("span");
      chip.className = "chip" + (topic.completed ? "" : topic.ready ? "" : " locked");
      chip.textContent = topicStatusLabel(topic);

      row.append(main, chip);
      if (topic.ready) {
        row.addEventListener("click", () => void openLesson(detail.track.id, topic.id));
      }
      body.append(row);
    }

    if (chapter.sources && chapter.sources.length > 0) {
      const sources = document.createElement("div");
      sources.className = "lesson-sources map-sources";
      const label = document.createElement("p");
      label.className = "label";
      label.textContent = "Sumber riset utama";
      const ul = document.createElement("ul");
      for (const [title, url] of chapter.sources) {
        if (!url.startsWith("https://")) continue;
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = title;
        li.append(a);
        ul.append(li);
      }
      sources.append(label, ul);
      body.append(sources);
    }

    section.append(head, body);
    list.append(section);
  }
}

type FlowStepOptions = {
  materialDone: boolean;
  recallDone: boolean;
  showCode: boolean;
  codeDone: boolean;
  active?: "material" | "recall" | "code";
};

function renderFlowSteps(container: HTMLElement, opts: FlowStepOptions): void {
  container.replaceChildren();
  const steps: Array<{ key: "material" | "recall" | "code"; label: string; done: boolean }> = [
    { key: "material", label: "Materi", done: opts.materialDone },
    { key: "recall", label: "Pemahaman (Active Recall)", done: opts.recallDone },
  ];
  if (opts.showCode) {
    steps.push({ key: "code", label: "Latihan Kode", done: opts.codeDone });
  }
  for (const step of steps) {
    const li = document.createElement("li");
    li.className =
      "flow-step" +
      (step.done ? " is-done" : "") +
      (opts.active === step.key ? " is-active" : "");
    li.textContent = `${step.done ? "✓" : opts.active === step.key ? "●" : "○"} ${step.label}`;
    container.append(li);
  }
}

function updateLessonReadingMeta(topic: TopicDetail): void {
  const words = [topic.brief, topic.chapter_guide, ...(topic.points ?? [])]
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / 200));
  const el = document.getElementById("lesson-reading-time");
  if (el) el.textContent = `±${minutes} menit baca · ${words} kata`;
}

function syncLessonSections(): void {
  const guideSection = document.getElementById("lesson-section-guide");
  const guideText = document.getElementById("lesson-guide")?.textContent?.trim() ?? "";
  if (guideSection) guideSection.hidden = guideText.length === 0;

  const pointsSection = document.getElementById("lesson-section-points");
  const pointsList = document.getElementById("lesson-points");
  if (pointsSection) pointsSection.hidden = !pointsList || pointsList.children.length === 0;

  const sourcesSection = document.getElementById("lesson-section-sources");
  const sourcesList = document.getElementById("lesson-sources");
  if (sourcesSection) sourcesSection.hidden = !sourcesList || sourcesList.children.length === 0;

  syncDocsToc("lesson-toc");
}

function renderLessonNav(detail: TrackDetail | null, topic: TopicDetail): void {
  const nav = document.getElementById("lesson-nav");
  if (!nav) return;
  nav.replaceChildren();

  if (!detail) {
    const note = document.createElement("p");
    note.className = "docs-nav-empty";
    note.textContent = `Topik aktif: ${topic.title}. Navigasi lengkap belum bisa dimuat.`;
    const mapBtn = document.createElement("button");
    mapBtn.type = "button";
    mapBtn.className = "mini-btn";
    mapBtn.textContent = "Buka peta jalur";
    mapBtn.addEventListener("click", goToMap);
    nav.append(note, mapBtn);
    return;
  }

  const byChapter = new Map<string, TopicSummary[]>();
  for (const item of detail.topics) {
    const list = byChapter.get(item.chapter_id) ?? [];
    list.push(item);
    byChapter.set(item.chapter_id, list);
  }

  const chaptersWrap = document.createElement("div");
  chaptersWrap.className = "docs-nav-chapters";
  for (const chapter of detail.chapters) {
    const topics = byChapter.get(chapter.id) ?? [];
    if (topics.length === 0) continue;
    const details = document.createElement("details");
    details.className = "docs-nav-chapter";
    if (chapter.id === topic.chapter_id) details.open = true;
    const summary = document.createElement("summary");
    summary.className = "docs-nav-chapter-summary";
    const num = document.createElement("span");
    num.className = "docs-nav-chapter-num";
    num.textContent = `${chapter.number}`;
    const name = document.createElement("span");
    name.textContent = chapter.title;
    summary.append(num, name);

    const list = document.createElement("div");
    list.className = "docs-nav-topics";
    for (const item of topics) {
      const btn = document.createElement("button");
      btn.type = "button";
      const isCurrent = item.id === topic.id;
      btn.className =
        "docs-nav-topic" +
        (isCurrent ? " is-current" : "") +
        (item.completed ? " is-done" : "") +
        (!item.ready ? " is-locked" : "");
      btn.disabled = !item.ready;
      if (isCurrent) btn.setAttribute("aria-current", "page");
      btn.setAttribute(
        "aria-label",
        `${item.title}${item.completed ? " (selesai)" : ""}${!item.ready ? " (terkunci)" : ""}`,
      );
      if (!item.ready) btn.title = "Terkunci — tuntaskan topik sebelumnya dulu";
      const glyph = document.createElement("span");
      glyph.className = "docs-nav-glyph";
      glyph.setAttribute("aria-hidden", "true");
      glyph.textContent = isCurrent ? "●" : item.completed ? "✓" : item.ready ? "○" : "·";
      const title = document.createElement("span");
      title.className = "docs-nav-title";
      title.textContent = item.title;
      btn.append(glyph, title);
      if (isCurrent) {
        btn.addEventListener("click", () => {
          const article = document.getElementById("lesson-article");
          if (article && typeof article.scrollIntoView === "function") {
            article.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        });
      } else if (item.ready) {
        btn.addEventListener("click", () => void openLesson(detail.track.id, item.id));
      }
      list.append(btn);
    }
    details.append(summary, list);
    chaptersWrap.append(details);
  }
  nav.append(chaptersWrap);

  const mapBtn = document.createElement("button");
  mapBtn.type = "button";
  mapBtn.className = "mini-btn";
  mapBtn.textContent = "Buka peta jalur";
  mapBtn.addEventListener("click", goToMap);
  nav.append(mapBtn);
}

async function openLesson(trackId: string, topicId: string): Promise<void> {
  showPage("page-lesson");
  updateProgressDots(4);
  $("#lesson-title").textContent = "Memuat materi…";
  $("#lesson-chapter").textContent = "";
  $("#lesson-meta").replaceChildren();
  $("#lesson-steps").replaceChildren();
  $("#lesson-guide").textContent = "";
  $("#lesson-brief").textContent = "";
  $("#lesson-points").replaceChildren();
  $("#lesson-sources").replaceChildren();
  $("#lesson-action").replaceChildren();
  const guideSection = document.getElementById("lesson-section-guide");
  if (guideSection) guideSection.hidden = true;
  const pointsSection = document.getElementById("lesson-section-points");
  if (pointsSection) pointsSection.hidden = true;
  const sourcesSection = document.getElementById("lesson-section-sources");
  if (sourcesSection) sourcesSection.hidden = true;
  const sandboxSection = document.getElementById("lesson-section-sandbox");
  if (sandboxSection) sandboxSection.hidden = true;
  const nav = document.getElementById("lesson-nav");
  const keepNav =
    !!nav &&
    nav.children.length > 0 &&
    activeLessonTrackDetail !== null &&
    activeLessonTrackDetail.track.id === trackId;
  if (nav && !keepNav) {
    const loading = document.createElement("p");
    loading.className = "hint";
    loading.textContent = "Memuat navigasi…";
    nav.replaceChildren(loading);
  }
  const note = document.getElementById("lesson-note") as HTMLTextAreaElement | null;
  if (note) note.value = "";
  updateLessonNoteUI();
  const readingMeta = document.getElementById("lesson-reading-time");
  if (readingMeta) readingMeta.textContent = "Menghitung waktu baca…";
  syncDocsToc("lesson-toc");
  resetReadingProgressUI();
  lessonTopicId = topicId;
  activeTopicDetail = null;
  activeLessonTrackDetail = null;
  const requestSeq = ++lessonRequestSeq;

  try {
    const [topicResult, trackResult] = await Promise.allSettled([
      api<TopicDetail>(
        `/tracks/${encodeURIComponent(trackId)}/topics/${encodeURIComponent(topicId)}`,
      ),
      api<TrackDetail>(`/tracks/${encodeURIComponent(trackId)}`),
    ]);
    if (requestSeq !== lessonRequestSeq || $("#page-lesson").hidden) return;
    if (topicResult.status === "rejected") throw topicResult.reason;
    const detail = trackResult.status === "fulfilled" ? trackResult.value : null;
    activeLessonTrackDetail = detail;
    renderLesson(topicResult.value, detail);
  } catch (error) {
    if (requestSeq !== lessonRequestSeq || $("#page-lesson").hidden) return;
    $("#lesson-title").textContent = "Materi terkunci";
    $("#lesson-brief").textContent = `Topik ini belum terbuka: ${(error as Error).message}`;
    const readingMetaEl = document.getElementById("lesson-reading-time");
    if (readingMetaEl) readingMetaEl.textContent = "—";
    const action = $("#lesson-action");
    const backBtn = document.createElement("button");
    backBtn.type = "button";
    backBtn.className = "btn btn-block";
    backBtn.textContent = "Kembali ke Dashboard";
    backBtn.addEventListener("click", () => void goDashboard());
    action.append(backBtn);
    const navEl = document.getElementById("lesson-nav");
    if (navEl) {
      const msg = document.createElement("p");
      msg.className = "docs-nav-empty";
      msg.textContent = "Navigasi topik belum tersedia untuk materi ini.";
      navEl.replaceChildren(msg);
    }
    syncLessonSections();
  }
}

function renderLesson(topic: TopicDetail, trackDetail: TrackDetail | null = null): void {
  activeTopicDetail = topic;
  activeTrackId = topic.track_id;
  $("#lesson-title").textContent = topic.title;
  $("#lesson-chapter").textContent = `Bab ${topic.chapter_number} · ${topic.chapter_title}`;

  const meta = $("#lesson-meta");
  meta.replaceChildren();
  const phaseChip = document.createElement("span");
  phaseChip.className = `chip phase-${topic.phase}`;
  phaseChip.textContent = topic.phase_label;
  const codeChip = document.createElement("span");
  codeChip.className = "chip";
  codeChip.textContent = topic.code_required
    ? topic.code_passed
      ? "Kode: lolos"
      : "Kode: wajib"
    : topic.code_available && !topic.code_learning
      ? "Kode: nonaktif"
      : "Kode: tidak wajib";
  meta.append(phaseChip, codeChip);

  const conceptPassed =
    topic.concept?.state === "tentative" || topic.concept?.state === "mastered";
  renderFlowSteps($("#lesson-steps"), {
    materialDone: true,
    recallDone: conceptPassed,
    showCode: topic.code_required,
    codeDone: topic.code_passed,
    active: conceptPassed && topic.code_required && !topic.code_passed ? "code" : "material",
  });

  const guideEl = $("#lesson-guide");
  guideEl.textContent = topic.chapter_guide || "";
  guideEl.hidden = !topic.chapter_guide;
  $("#lesson-brief").textContent = topic.brief;

  const points = $("#lesson-points");
  points.replaceChildren();
  for (const point of topic.points) {
    const li = document.createElement("li");
    li.textContent = point;
    points.append(li);
  }

  const sourcesWrap = $("#lesson-sources");
  sourcesWrap.replaceChildren();
  if (topic.sources && topic.sources.length > 0) {
    const ul = document.createElement("ul");
    for (const [title, url] of topic.sources) {
      if (!url.startsWith("https://")) continue;
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = title;
      li.append(a);
      ul.append(li);
    }
    if (ul.children.length > 0) sourcesWrap.append(ul);
  }

  const action = $("#lesson-action");
  action.replaceChildren();

  if (topic.concept) {
    const recallBtn = document.createElement("button");
    recallBtn.type = "button";
    recallBtn.className = "btn btn-block";
    recallBtn.textContent = conceptPassed
      ? "Tinjau Ulang Pemahaman"
      : "Mulai Active Recall →";
    recallBtn.disabled = !topic.concept.ready && topic.state !== "mastered";
    recallBtn.addEventListener("click", () => {
      if (topic.concept) openRecall(topic.concept);
    });

    const codeNext = topic.code_required && conceptPassed && !topic.code_passed;
    if (codeNext) {
      const codeBtn = document.createElement("button");
      codeBtn.type = "button";
      codeBtn.className = "btn btn-block";
      codeBtn.id = "lesson-code-next";
      codeBtn.textContent = "Lanjut ke Latihan Kode →";
      codeBtn.addEventListener("click", () => {
        void openTopicCode(topic.track_id, topic.id);
      });
      recallBtn.className = "btn btn-quiet btn-block";
      action.append(codeBtn, recallBtn);
    } else {
      action.append(recallBtn);
    }

    if (!recallBtn.disabled) {
      const hint = document.createElement("p");
      hint.className = "hint";
      hint.style.marginTop = "8px";
      if (codeNext) {
        hint.textContent =
          "Pemahamanmu sudah lolos. Lanjutkan ke latihan kode wajib untuk menuntaskan topik ini.";
      } else if (topic.code_required && !topic.code_passed) {
        hint.textContent =
          "Alur wajib topik ini: pahami materi → buktikan pemahaman (skor minimal 95) → latihan kode. Latihan kode terbuka setelah pemahaman lolos.";
      } else if (topic.code_required && topic.code_passed) {
        hint.textContent =
          "Topik ini sudah tuntas (pemahaman + latihan kode). Kamu tetap bisa meninjau ulang pemahaman.";
      } else if (!topic.code_available) {
        hint.textContent =
          "Topik kolaborasi AI: tidak ada latihan kode. Alur topik ini cukup materi → pemahaman (skor minimal 95).";
      } else {
        hint.textContent =
          "Belajar Kode sedang nonaktif di pengaturanmu. Alur topik ini cukup materi → pemahaman (skor minimal 95).";
      }
      action.append(hint);
    }
  } else {
    const hint = document.createElement("p");
    hint.className = "hint";
    hint.textContent = "Materi topik ini sudah terbuka. Lanjutkan ke topik berikutnya di peta jalur.";
    const mapBtn = document.createElement("button");
    mapBtn.type = "button";
    mapBtn.className = "btn btn-block";
    mapBtn.textContent = "Buka Peta Jalur →";
    mapBtn.addEventListener("click", goToMap);
    action.append(mapBtn, hint);
  }

  if (topic.concept && topic.concept.state && topic.completed) {
    const mapBtn = document.createElement("button");
    mapBtn.type = "button";
    mapBtn.className = "btn btn-quiet btn-block";
    mapBtn.textContent = "Lihat Peta Jalur";
    mapBtn.addEventListener("click", goToMap);
    action.append(mapBtn);
  }

  const sandboxSection = document.getElementById("lesson-section-sandbox");
  if (sandboxSection) sandboxSection.hidden = false;
  loadLessonNote(topic.id);
  updateLessonReadingMeta(topic);
  renderLessonNav(trackDetail, topic);
  syncLessonSections();
  resetReadingProgressUI();
  scheduleReadingProgress();
}

function goToMap(): void {
  if (activeTrackId) {
    void openTrack(activeTrackId);
  } else {
    showPage("page-tracks");
    updateProgressDots(4);
  }
}

// ===== Code Practice (Split-Screen Interactive IDE) =====
const CODE_FILE_NAMES: Record<string, string> = {
  javascript: "main.js",
  js: "main.js",
  typescript: "main.ts",
  ts: "main.ts",
  tsx: "App.tsx",
  jsx: "App.jsx",
  html: "index.html",
  css: "styles.css",
  bash: "script.sh",
  shell: "script.sh",
  sh: "script.sh",
  yaml: "config.yaml",
  yml: "config.yaml",
  sql: "query.sql",
  json: "data.json",
};

function codeDraftKey(topicId: string): string {
  return `domain_code_draft_${topicId}`;
}

function codeFileName(language: string): string {
  const key = (language || "").toLowerCase();
  return CODE_FILE_NAMES[key] ?? `main.${key || "txt"}`;
}

function setCodeOutputBadge(text: string, kind = ""): void {
  const badge = document.getElementById("code-output-badge");
  if (!badge) return;
  badge.className = "ide-output-badge" + (kind ? ` is-${kind}` : "");
  badge.textContent = text;
}

function renderCodeMeta(topic: TopicDetail): void {
  const meta = $("#code-meta");
  meta.replaceChildren();
  const exercise = topic.code_exercise;
  if (!exercise) return;
  const lang = document.createElement("span");
  lang.className = "chip";
  lang.textContent = exercise.language;
  const phase = document.createElement("span");
  phase.className = `chip phase-${topic.phase}`;
  phase.textContent = topic.phase_label;
  const status = document.createElement("span");
  status.className = "chip";
  status.textContent = topic.code_passed
    ? `Lolos · terbaik ${topic.code_best_score}`
    : "Belum lolos";
  meta.append(lang, phase, status);
}

function updateCodeEditorMeta(): void {
  const editor = document.getElementById("code-answer") as HTMLTextAreaElement | null;
  if (!editor) return;
  const value = editor.value;
  const lines = Math.max(1, value.split("\n").length);
  const gutter = document.getElementById("code-line-numbers");
  if (gutter) {
    gutter.textContent = Array.from({ length: lines }, (_, index) => String(index + 1)).join("\n");
    gutter.scrollTop = editor.scrollTop;
  }
  const lineCount = document.getElementById("code-line-count");
  if (lineCount) lineCount.textContent = `${lines} baris`;
  const charCount = document.getElementById("code-char-count");
  if (charCount) charCount.textContent = `${value.length} karakter`;
  const min = activeCodeTopic?.code_exercise?.min_length ?? 0;
  const trimmedLength = value.trim().length;
  const minStatus = document.getElementById("code-min-status");
  if (minStatus) {
    minStatus.textContent = min > 0 ? `Min. ${min} · ${trimmedLength}/${min}` : `${trimmedLength} karakter`;
    minStatus.classList.toggle("is-ok", min === 0 || trimmedLength >= min);
    minStatus.classList.toggle("is-short", min > 0 && trimmedLength < min);
  }
}

function persistCodeDraft(value: string): void {
  if (!activeCodeTopic) return;
  const saveStatus = document.getElementById("code-save-status");
  if (value.length > 20000) {
    if (saveStatus) saveStatus.textContent = "Terlalu panjang (maks 20.000 karakter)";
    return;
  }
  try {
    if (value.length > 0) {
      localStorage.setItem(codeDraftKey(activeCodeTopic.id), value);
    } else {
      localStorage.removeItem(codeDraftKey(activeCodeTopic.id));
    }
    if (saveStatus) saveStatus.textContent = "Draf tersimpan otomatis";
  } catch {
    if (saveStatus) saveStatus.textContent = "Draf tidak bisa disimpan";
  }
}

function resetCodeOutput(topic: TopicDetail): void {
  const wrap = document.getElementById("code-result");
  if (wrap) {
    wrap.hidden = true;
    wrap.replaceChildren();
  }
  const empty = document.getElementById("code-output-empty");
  if (empty) {
    empty.hidden = false;
    const hint = empty.querySelector<HTMLElement>(".hint");
    if (hint) {
      hint.textContent = `Belum ada output. Tulis kode di editor lalu tekan Periksa Kode atau Ctrl/Cmd+Enter. Minimal ${topic.code_exercise?.min_length ?? 0} karakter; skor lolos minimal 95.`;
    }
  }
  setCodeOutputBadge("Siap");
  const body = document.getElementById("code-output-body");
  if (body) body.scrollTop = 0;
}

function handleCodeInput(): void {
  const editor = document.getElementById("code-answer") as HTMLTextAreaElement | null;
  if (!editor || !activeCodeTopic) return;
  persistCodeDraft(editor.value);
  const draftChip = document.getElementById("code-draft-chip");
  if (draftChip) {
    draftChip.textContent =
      editor.value.length > 20000
        ? "Terlalu panjang"
        : editor.value.length > 0
          ? "Draf tersimpan"
          : "Kosong";
  }
  const errorEl = document.getElementById("code-error");
  if (errorEl && !errorEl.hidden) errorEl.hidden = true;
  const result = document.getElementById("code-result");
  if (result && !result.hidden) setCodeOutputBadge("Kode berubah", "stale");
  updateCodeEditorMeta();
}

function indentCodeSelection(editor: HTMLTextAreaElement, outdent: boolean): void {
  const value = editor.value;
  const selStart = editor.selectionStart;
  const selEnd = editor.selectionEnd;
  const lineStart = value.lastIndexOf("\n", selStart - 1) + 1;
  let blockEnd = value.indexOf("\n", selEnd);
  if (blockEnd === -1) blockEnd = value.length;
  if (selEnd > selStart && value[selEnd - 1] === "\n") blockEnd = selEnd - 1;
  if (blockEnd < lineStart) blockEnd = lineStart;

  const lines = value.slice(lineStart, blockEnd).split("\n");
  let firstDelta = 0;
  let totalDelta = 0;
  const updated = lines.map((line, index) => {
    let delta = 0;
    let next = line;
    if (outdent) {
      if (line.startsWith("\t")) {
        next = line.slice(1);
        delta = -1;
      } else if (line.startsWith("  ")) {
        next = line.slice(2);
        delta = -2;
      } else if (line.startsWith(" ")) {
        next = line.slice(1);
        delta = -1;
      }
    } else {
      next = "  " + line;
      delta = 2;
    }
    if (index === 0) firstDelta = delta;
    totalDelta += delta;
    return next;
  });

  editor.setRangeText(updated.join("\n"), lineStart, blockEnd, "preserve");
  const nextStart = Math.max(lineStart, selStart + (selStart > lineStart ? firstDelta : 0));
  const nextEnd = Math.max(nextStart, selEnd + totalDelta);
  editor.setSelectionRange(nextStart, nextEnd);
  editor.dispatchEvent(new Event("input", { bubbles: true }));
}

function handleCodeEditorKeydown(event: KeyboardEvent): void {
  if (event.isComposing) return;
  const editor = event.currentTarget as HTMLTextAreaElement;
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    const submitBtn = document.getElementById("code-submit") as HTMLButtonElement | null;
    if (submitBtn && !submitBtn.disabled) void handleCodeSubmit();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && (event.key === "s" || event.key === "S")) {
    event.preventDefault();
    persistCodeDraft(editor.value);
    const draftChip = document.getElementById("code-draft-chip");
    if (draftChip) {
      draftChip.textContent =
        editor.value.length > 20000
          ? "Terlalu panjang"
          : editor.value.length > 0
            ? "Draf tersimpan"
            : "Kosong";
    }
    showToast(
      editor.value.length > 20000 ? "Kode terlalu panjang untuk disimpan." : "Draf kode disimpan.",
      editor.value.length > 20000 ? "error" : "success",
    );
    return;
  }
  if (event.key === "Tab" && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    if (!event.shiftKey && start === end) {
      editor.setRangeText("  ", start, end, "end");
      editor.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    indentCodeSelection(editor, event.shiftKey);
    return;
  }
  if (event.key === "Enter" && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const before = editor.value.slice(0, start);
    const lineStart = before.lastIndexOf("\n") + 1;
    const line = before.slice(lineStart);
    const indentMatch = line.match(/^[ \t]*/);
    const indent = indentMatch ? indentMatch[0] : "";
    const extra = /[{(\[]\s*$/.test(before) ? "  " : "";
    editor.setRangeText(`\n${indent}${extra}`, start, end, "end");
    editor.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

function resetCodeToStarter(): void {
  if (!activeCodeTopic?.code_exercise) return;
  const editor = document.getElementById("code-answer") as HTMLTextAreaElement | null;
  if (!editor) return;
  const starter = activeCodeTopic.code_exercise.starter ?? "";
  if (editor.value !== starter && editor.value.trim().length > 0) {
    const ok = window.confirm(
      "Kembalikan kode ke contoh awal? Draf saat ini akan diganti.",
    );
    if (!ok) return;
  }
  editor.value = starter;
  if (starter.length > 0) persistCodeDraft(starter);
  else persistCodeDraft("");
  const draftChip = document.getElementById("code-draft-chip");
  if (draftChip) draftChip.textContent = "Starter";
  const errorEl = document.getElementById("code-error");
  if (errorEl) errorEl.hidden = true;
  resetCodeOutput(activeCodeTopic);
  updateCodeEditorMeta();
  editor.focus();
  showToast("Kode dikembalikan ke contoh awal.", "info");
}

async function copyCodeToClipboard(): Promise<void> {
  const editor = document.getElementById("code-answer") as HTMLTextAreaElement | null;
  if (!editor) return;
  const value = editor.value;
  if (!value) {
    showToast("Kode masih kosong.", "info");
    return;
  }
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(value);
    } else {
      editor.focus();
      editor.select();
      const ok = typeof document.execCommand === "function" && document.execCommand("copy");
      if (!ok) throw new Error("clipboard unavailable");
      editor.setSelectionRange(editor.selectionEnd, editor.selectionEnd);
    }
    showToast("Kode disalin ke clipboard.", "success");
  } catch {
    showToast("Gagal menyalin kode. Pilih manual lalu salin.", "error");
  }
}

async function openTopicCode(trackId: string, topicId: string): Promise<void> {
  showPage("page-code");
  updateProgressDots(4);
  $("#code-title").textContent = "Memuat latihan kode…";
  $("#code-prompt").textContent = "";
  $("#code-hints-list").replaceChildren();
  $("#code-meta").replaceChildren();
  $("#code-steps").replaceChildren();
  const topicBrief = document.getElementById("code-topic-brief");
  if (topicBrief) topicBrief.textContent = "";
  const topicGuide = document.getElementById("code-topic-guide");
  if (topicGuide) topicGuide.textContent = "";
  const topicPoints = document.getElementById("code-topic-points");
  if (topicPoints) topicPoints.replaceChildren();
  const guideDetails = document.getElementById("code-material-guide");
  if (guideDetails) guideDetails.hidden = true;
  const fileName = document.getElementById("code-file-name");
  if (fileName) fileName.textContent = "memuat…";
  const editor = document.getElementById("code-answer") as HTMLTextAreaElement | null;
  if (editor) {
    editor.value = "";
    editor.disabled = true;
  }
  const errorEl = document.getElementById("code-error");
  if (errorEl) errorEl.hidden = true;
  const result = document.getElementById("code-result");
  if (result) {
    result.hidden = true;
    result.replaceChildren();
  }
  const empty = document.getElementById("code-output-empty");
  if (empty) {
    empty.hidden = false;
    const hint = empty.querySelector<HTMLElement>(".hint");
    if (hint) hint.textContent = "Memuat latihan kode…";
  }
  setCodeOutputBadge("Memuat", "loading");
  const draftChip = document.getElementById("code-draft-chip");
  if (draftChip) draftChip.textContent = "Memuat";
  const submitBtn = document.getElementById("code-submit") as HTMLButtonElement | null;
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "Memuat...";
  }
  activeCodeTopic = null;
  activeCodeRoute = { trackId, topicId };
  codeSubmitting = false;
  const requestSeq = ++codeRequestSeq;
  updateCodeEditorMeta();

  try {
    const topic = await api<TopicDetail>(
      `/tracks/${encodeURIComponent(trackId)}/topics/${encodeURIComponent(topicId)}`,
    );
    if (requestSeq !== codeRequestSeq || $("#page-code").hidden) return;
    if (!topic.code_exercise) {
      showToast("Latihan kode tidak tersedia untuk topik ini.", "info");
      void openLesson(trackId, topicId);
      return;
    }
    renderCodePractice(topic);
  } catch (error) {
    if (requestSeq !== codeRequestSeq || $("#page-code").hidden) return;
    $("#code-title").textContent = "Latihan kode gagal dimuat";
    $("#code-prompt").textContent = (error as Error).message;
    const brief = document.getElementById("code-topic-brief");
    if (brief) brief.textContent = "Latihan kode tidak bisa dimuat. Coba kembali sebentar lagi.";
    const emptyHint = document.querySelector<HTMLElement>("#code-output-empty .hint");
    if (emptyHint) emptyHint.textContent = `Gagal memuat latihan: ${(error as Error).message}`;
    setCodeOutputBadge("Gagal", "fail");
    if (draftChip) draftChip.textContent = "—";
    if (fileName) fileName.textContent = "—";
  }
}

function renderCodePractice(topic: TopicDetail): void {
  activeCodeTopic = topic;
  activeCodeRoute = { trackId: topic.track_id, topicId: topic.id };
  const exercise = topic.code_exercise;
  if (!exercise) return;
  $("#code-title").textContent = `Latihan Kode · ${exercise.title}`;
  renderCodeMeta(topic);

  renderFlowSteps($("#code-steps"), {
    materialDone: true,
    recallDone: true,
    showCode: true,
    codeDone: topic.code_passed,
    active: "code",
  });

  const materialHeading = document.getElementById("ide-material-heading");
  if (materialHeading) materialHeading.textContent = topic.title;
  const materialBrief = document.getElementById("code-topic-brief");
  if (materialBrief) materialBrief.textContent = topic.brief || topic.detail || "";
  const materialGuide = document.getElementById("code-topic-guide");
  if (materialGuide) materialGuide.textContent = topic.chapter_guide || "";
  const guideDetails = document.getElementById("code-material-guide") as HTMLDetailsElement | null;
  if (guideDetails) {
    guideDetails.hidden = !topic.chapter_guide;
    guideDetails.open = !!topic.chapter_guide;
  }
  const points = document.getElementById("code-topic-points");
  if (points) {
    points.replaceChildren();
    for (const point of topic.points) {
      const li = document.createElement("li");
      li.textContent = point;
      points.append(li);
    }
  }
  const hintsDetails = document.getElementById("code-hints") as HTMLDetailsElement | null;
  if (hintsDetails) {
    hintsDetails.open = false;
    hintsDetails.hidden = exercise.hints.length === 0;
  }
  $("#code-prompt").textContent = exercise.prompt;
  const hints = $("#code-hints-list");
  hints.replaceChildren();
  for (const hint of exercise.hints) {
    const li = document.createElement("li");
    li.textContent = hint;
    hints.append(li);
  }

  const fileName = document.getElementById("code-file-name");
  if (fileName) fileName.textContent = codeFileName(exercise.language);

  const answer = document.getElementById("code-answer") as HTMLTextAreaElement;
  let savedDraft: string | null = null;
  try {
    savedDraft = localStorage.getItem(codeDraftKey(topic.id));
  } catch {
    savedDraft = null;
  }
  answer.disabled = false;
  answer.value = savedDraft ?? exercise.starter ?? "";
  answer.scrollTop = 0;
  answer.scrollLeft = 0;
  const errorEl = $("#code-error");
  errorEl.hidden = true;
  resetCodeOutput(topic);
  const submitBtn = $("#code-submit") as HTMLButtonElement;
  submitBtn.disabled = false;
  setShortcutButtonLabel(submitBtn, "Periksa Kode", "Ctrl+↵");
  const draftChip = document.getElementById("code-draft-chip");
  if (draftChip) {
    const starter = exercise.starter ?? "";
    draftChip.textContent =
      savedDraft !== null && savedDraft !== starter ? "Draf dimuat" : "Starter";
  }
  const saveStatus = document.getElementById("code-save-status");
  if (saveStatus) saveStatus.textContent = "Draf tersimpan otomatis";
  const materialBody = document.querySelector<HTMLElement>(".ide-material-body");
  if (materialBody) materialBody.scrollTop = 0;
  updateCodeEditorMeta();
  const gutter = document.getElementById("code-line-numbers");
  if (gutter) gutter.scrollTop = answer.scrollTop;
}

async function handleCodeSubmit(): Promise<void> {
  if (!activeCodeTopic || !activeCodeTopic.code_exercise || codeSubmitting) return;
  const editor = document.getElementById("code-answer") as HTMLTextAreaElement | null;
  if (!editor) return;
  const raw = editor.value;
  const answer = raw.trim();
  const errorEl = $("#code-error");
  errorEl.hidden = true;
  if (!answer) {
    errorEl.hidden = false;
    errorEl.textContent = "Tulis kode dulu sebelum memeriksa.";
    editor.focus();
    return;
  }
  const btn = $("#code-submit") as HTMLButtonElement;
  codeSubmitting = true;
  btn.disabled = true;
  btn.textContent = "Memeriksa...";
  setCodeOutputBadge("Memeriksa", "loading");
  try {
    const topic = activeCodeTopic;
    persistCodeDraft(raw);
    const outcome = await api<CodeAttemptOutcome>(
      `/tracks/${encodeURIComponent(topic.track_id)}/topics/${encodeURIComponent(topic.id)}/code-attempts`,
      { method: "POST", body: JSON.stringify({ code: answer }) },
    );
    if (outcome.passed) {
      topic.code_passed = true;
      topic.code_best_score = Math.max(topic.code_best_score, outcome.best_score);
    }
    recordCodeActivity(topic.id, outcome);
    renderCodeOutcome(topic, outcome);
    renderCodeMeta(topic);
    renderFlowSteps($("#code-steps"), {
      materialDone: true,
      recallDone: true,
      showCode: true,
      codeDone: topic.code_passed,
      active: "code",
    });
    if (outcome.passed) {
      showToast("Latihan kode lolos!", "success");
    }
  } catch (error) {
    errorEl.hidden = false;
    errorEl.textContent = (error as Error).message;
    setCodeOutputBadge("Gagal", "fail");
  } finally {
    codeSubmitting = false;
    btn.disabled = false;
    setShortcutButtonLabel(btn, "Periksa Kode", "Ctrl+↵");
  }
}

function addConsoleLine(
  container: HTMLElement,
  prompt: string,
  text: string,
  className = "",
): void {
  const line = document.createElement("div");
  line.className = `ide-console-line${className ? ` ${className}` : ""}`;
  if (prompt) {
    const promptEl = document.createElement("span");
    promptEl.className = "prompt";
    promptEl.textContent = prompt;
    line.append(promptEl);
  }
  const textEl = document.createElement("span");
  textEl.textContent = text;
  line.append(textEl);
  container.append(line);
}

function renderCodeOutcome(topic: TopicDetail, outcome: CodeAttemptOutcome): void {
  const wrap = $("#code-result");
  wrap.replaceChildren();
  wrap.hidden = false;
  const empty = document.getElementById("code-output-empty");
  if (empty) empty.hidden = true;
  setCodeOutputBadge(outcome.passed ? "Lolos" : "Belum lolos", outcome.passed ? "pass" : "fail");

  const row = document.createElement("div");
  row.className = "result-score-row";
  const score = document.createElement("span");
  score.className = "result-score" + (outcome.passed ? "" : " failed");
  score.textContent = String(outcome.score);
  const chip = document.createElement("span");
  chip.className = "chip";
  chip.textContent = outcome.passed ? "Lolos" : "Belum lolos";
  row.append(score, chip);

  const consoleEl = document.createElement("div");
  consoleEl.className = "ide-console";
  addConsoleLine(consoleEl, "$", "periksa kode", "is-dim");
  addConsoleLine(
    consoleEl,
    outcome.passed ? "✓" : "✗",
    `skor ${outcome.score}/100 · ${outcome.passed ? "lolos" : "belum lolos"} (min 95)`,
    outcome.passed ? "is-ok" : "is-fail",
  );
  addConsoleLine(
    consoleEl,
    "·",
    `elemen wajib ${outcome.matched_elements.length}/${outcome.total_elements} · percobaan ${outcome.attempts} · lolos ${outcome.passes} · terbaik ${outcome.best_score}`,
    "is-dim",
  );
  if (outcome.missing_elements.length > 0) {
    addConsoleLine(
      consoleEl,
      "!",
      `belum muncul: ${outcome.missing_elements.join(", ")}`,
      "is-fail",
    );
  }

  const verdict = document.createElement("p");
  verdict.className = "lesson-brief";
  verdict.textContent = outcome.feedback;

  const elementsLabel = document.createElement("p");
  elementsLabel.className = "ide-result-label";
  elementsLabel.textContent = `Elemen wajib (${outcome.matched_elements.length}/${outcome.total_elements})`;
  const elementList = document.createElement("ul");
  elementList.className = "ide-element-list";
  for (const element of outcome.matched_elements) {
    const li = document.createElement("li");
    li.className = "ide-element is-ok";
    li.textContent = `✓ ${element}`;
    elementList.append(li);
  }
  for (const element of outcome.missing_elements) {
    const li = document.createElement("li");
    li.className = "ide-element is-missing";
    li.textContent = `✗ ${element}`;
    elementList.append(li);
  }

  const meta = document.createElement("p");
  meta.className = "hint";
  meta.textContent = `Percobaan ${outcome.attempts} · lolos ${outcome.passes} · skor terbaik ${outcome.best_score} · wajib semua elemen (${outcome.matched_elements.length}/${outcome.total_elements}) dan panjang minimal ${topic.code_exercise?.min_length ?? 40} karakter.`;

  wrap.append(row, consoleEl, verdict);
  if (elementList.children.length > 0) wrap.append(elementsLabel, elementList);
  wrap.append(meta);

  const actions = document.createElement("div");
  actions.className = "result-actions";
  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "btn btn-block";
  if (outcome.passed && outcome.next) {
    nextBtn.textContent = `Mulai Belajar: ${outcome.next.title}`;
    nextBtn.addEventListener("click", () => openRecallProgress(outcome.next as Concept));
    actions.append(nextBtn);
  } else if (outcome.passed) {
    nextBtn.textContent = "Ke Peta Jalur";
    nextBtn.addEventListener("click", () => goToMap());
    actions.append(nextBtn);
  }

  const retryBtn = document.createElement("button");
  retryBtn.type = "button";
  retryBtn.className = "btn btn-quiet btn-block";
  retryBtn.textContent = outcome.passed ? "Perbaiki Kode" : "Coba Lagi";
  retryBtn.addEventListener("click", () => {
    const answer = $("#code-answer") as HTMLTextAreaElement;
    resetCodeOutput(topic);
    answer.focus();
  });
  actions.append(retryBtn);

  if (!outcome.passed) {
    const lessonBtn = document.createElement("button");
    lessonBtn.type = "button";
    lessonBtn.className = "btn btn-quiet btn-block";
    lessonBtn.textContent = "Baca Materi Lagi";
    lessonBtn.addEventListener("click", () => void openLesson(topic.track_id, topic.id));
    actions.append(lessonBtn);
  }
  wrap.append(actions);

  const body = document.getElementById("code-output-body");
  if (body) body.scrollTop = 0;
}

function renderSuggestions(tips: string[]): void {
  const list = $("#result-suggestions");
  list.replaceChildren();
  for (const tip of tips) {
    const li = document.createElement("li");
    li.textContent = tip;
    list.appendChild(li);
  }
}

function buildAttemptSuggestions(
  outcome: AttemptOutcome,
  semantic: SemanticGrade | null,
): string[] {
  const tips: string[] = [];
  if (!outcome.record.passed) {
    tips.push(
      "Baca ulang materinya, terutama bagian yang belum kamu tulis di jawabanmu, lalu coba lagi.",
    );
    if (semantic && semantic.missing_terms.length > 0) {
      tips.push(
        `Istilah kunci yang belum muncul di jawabanmu: ${semantic.missing_terms.slice(0, 5).join(", ")}. Pakai istilah itu dengan bahasamu sendiri.`,
      );
    }
    tips.push(
      "Strukturkan jawabanmu: definisi singkat, cara kerja, satu contoh nyata, lalu persamaan/perbedaan dengan konsep tetangga.",
    );
  } else if (outcome.state === "mastered") {
    tips.push(
      "Konsep ini sudah dikuasai. Jadwal tinjauan SM-2 akan memunculkannya lagi sebelum kamu lupa.",
    );
    if (outcome.code_required && !outcome.code_passed) {
      tips.push("Pemahaman sudah lolos. Kerjakan latihan kode wajib untuk menuntaskan topik ini.");
    } else if (outcome.next) {
      tips.push(`Lanjut ke "${outcome.next.title}" selagi masih segar.`);
    }
  } else {
    tips.push("Satu jawaban lolos lagi (skor minimal 95) akan membuat konsep ini Menguasai.");
    tips.push("Coba jelaskan lagi tanpa melihat materi — kalau lancar, tandanya sudah nempel.");
  }
  if (lastDueCount > 0) {
    tips.push(`Ada ${lastDueCount} tinjauan jatuh tempo menunggu di dashboard.`);
  }
  if (tips.length === 0) tips.push("Pertahankan ritmemu: satu topik fokus, lalu recall.");
  return tips;
}

function renderAttemptResult(
  concept: ConceptDetail,
  outcome: AttemptOutcome,
  semantic: SemanticGrade | null | undefined,
): void {
  $("#result-attempt-block").hidden = false;
  $("#result-session-block").hidden = true;
  $("#result-title").textContent = concept.concept.title;
  const scoreEl = $("#result-score");
  scoreEl.textContent = String(outcome.record.score);
  scoreEl.classList.toggle("failed", !outcome.record.passed);
  $("#result-state").textContent = STATE_LABELS[outcome.state] ?? outcome.state;

  const codePending =
    outcome.record.passed &&
    outcome.code_required &&
    !outcome.code_passed &&
    !!concept.concept.topic;
  if (!outcome.record.passed) {
    $("#result-verdict").textContent =
      "Belum lolos. Butuh skor minimal 95 — baca lagi materinya, lengkapi istilah kunci yang belum muncul, lalu coba lagi.";
  } else if (codePending) {
    $("#result-verdict").textContent =
      "Pemahaman lolos. Sesuai alur wajib, lanjutkan ke latihan kode topik ini untuk menuntaskannya.";
  } else if (outcome.topic_completed) {
    $("#result-verdict").textContent =
      outcome.state === "mastered"
        ? "Luar biasa — konsep dan topik ini sudah tuntas. Topik berikutnya terbuka."
        : "Lolos dan topik tuntas. Satu jawaban lolos lagi (skor minimal 95) akan membuat konsep ini Menguasai.";
  } else {
    $("#result-verdict").textContent =
      "Lolos. Satu jawaban lolos lagi dengan skor minimal 95 akan membuat konsep ini Menguasai.";
  }

  let nextAction: (() => void) | null = null;
  let nextLabel = "";
  if (codePending && concept.concept.topic) {
    const topicId = concept.concept.topic;
    nextAction = () => void openTopicCode(concept.concept.track, topicId);
    nextLabel = "Mulai Latihan Kode →";
  } else if (outcome.record.passed && outcome.next) {
    const next = outcome.next;
    nextAction = () => openRecallProgress(next);
    nextLabel = `Mulai Belajar: ${next.title}`;
  }
  lastNextAction = nextAction;
  $("#result-next").textContent =
    nextLabel ||
    (outcome.record.passed
      ? "Tidak ada langkah berikutnya di jalur ini untuk sekarang."
      : "Perbaiki jawabanmu dulu untuk membuka langkah berikutnya.");

  const aiEl = $("#result-ai");
  if (semantic === undefined) {
    aiEl.hidden = false;
    aiEl.textContent = "AI Coach sedang menganalisis jawabanmu...";
  } else if (semantic) {
    aiEl.hidden = false;
    aiEl.textContent = `AI Coach (formatif): ${semantic.feedback} Skor semantik ${semantic.score}/100.`;
  } else {
    aiEl.hidden = true;
  }
  const nextBtn = $("#result-next-btn") as HTMLButtonElement;
  nextBtn.hidden = !nextAction;
  if (nextAction) nextBtn.textContent = nextLabel;
  ($("#result-retry-btn") as HTMLButtonElement).hidden = outcome.state === "mastered";
  ($("#result-lesson-btn") as HTMLButtonElement).hidden = !concept.concept.topic;
  renderSuggestions(buildAttemptSuggestions(outcome, semantic ?? null));
}

function showSessionResult(): void {
  // Only a real study session can end with a result. The finish button is
  // hidden when there is no activity, and this guard protects every caller.
  if (!hasStudyActivity()) return;
  const recallAttempts = studySession.attempts;
  const recallPasses = studySession.passes;
  const mastered = [...studySession.mastered];
  const codeAttempts = studySession.codeAttempts;
  const codePasses = studySession.codePasses;
  const completedTopics = studySession.completedTopicIds.length;
  const totalActivities = recallAttempts + codeAttempts;
  const totalPasses = recallPasses + codePasses;
  resetStudySession();

  lastNextAction = null;
  $("#result-attempt-block").hidden = true;
  $("#result-session-block").hidden = false;
  $("#result-title").textContent = "Sesi Belajarmu Selesai";
  $("#session-attempts").textContent = String(totalActivities);
  $("#session-passes").textContent = String(totalPasses);
  $("#session-mastered").textContent = String(completedTopics);
  ($("#result-next-btn") as HTMLButtonElement).hidden = true;
  ($("#result-retry-btn") as HTMLButtonElement).hidden = true;
  ($("#result-lesson-btn") as HTMLButtonElement).hidden = true;

  const tips: string[] = [];
  if (recallAttempts > 0) {
    if (mastered.length > 0) {
      tips.push(
        `Kamu menguasai: ${mastered.join(", ")}. Beri jeda sebentar, lalu lanjut saat siap.`,
      );
    }
    if (recallPasses < recallAttempts) {
      tips.push(
        "Untuk soal yang belum lolos, baca ulang materinya besok lalu coba lagi — pengulangan berjarak membuat ingatan awet.",
      );
    }
    if (recallPasses === recallAttempts) {
      tips.push("Semua pemahaman di sesi ini lolos. Lanjutkan ke langkah berikutnya saat sudah segar.");
    }
  }
  if (codeAttempts > 0) {
    if (codePasses === codeAttempts) {
      tips.push("Latihan kode sesi ini lolos semua. Simpan draf baikmu sebagai referensi.");
    } else {
      tips.push(
        "Ada latihan kode yang belum lolos. Baca petunjuk dan elemen wajibnya, lalu perbaiki kodenya.",
      );
    }
  }
  if (completedTopics > 0) {
    tips.push(`${completedTopics} topik tuntas di sesi ini — topik berikutnya sudah terbuka di peta jalur.`);
  }
  if (lastDueCount > 0) {
    tips.push(`${lastDueCount} tinjauan jatuh tempo menunggu di dashboard.`);
  }
  if (tips.length === 0) {
    tips.push("Ritme bagus. Konsistensi singkat tiap hari mengalahkan sesi maraton sesekali.");
  }
  renderSuggestions(tips);
  showPage("page-result");
  updateProgressDots(4);
}

async function handleRecall(e: SubmitEvent): Promise<void> {
  e.preventDefault();
  if (!activeConcept || recallSubmitting) return;
  const answerEl = document.getElementById("recall-answer") as HTMLTextAreaElement | null;
  const errorEl = $("#recall-error");
  const answer = answerEl?.value.trim() ?? "";
  errorEl.hidden = true;
  if (!answer) {
    errorEl.hidden = false;
    errorEl.textContent = "Tulis jawaban dulu sebelum memeriksa.";
    answerEl?.focus();
    return;
  }
  const submitBtn = document.getElementById("recall-submit") as HTMLButtonElement | null;
  recallSubmitting = true;
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "Memeriksa...";
  }

  try {
    const concept = activeConcept;
    const outcome = await api<AttemptOutcome>(
      `/concepts/${encodeURIComponent(concept.concept.id)}/attempts`,
      { method: "POST", body: JSON.stringify({ answer }) },
    );

    clearRecallDraft(concept.concept.id);
    recordRecallActivity(concept.concept.title, outcome);
    lastOutcomeNext = outcome.next ?? null;
    renderAttemptResult(concept, outcome, undefined);
    showPage("page-result");
    updateProgressDots(4);

    const semantic = await api<SemanticGrade>("/ai/grade", {
      method: "POST",
      body: JSON.stringify({
        title: concept.concept.title,
        objective: concept.concept.objective,
        question: concept.question,
        answer,
      }),
    }).catch(() => null);
    renderAttemptResult(concept, outcome, semantic);

    if (answerEl) answerEl.value = "";
    updateRecallSandboxUI();
    await loadDashboard(); // Refresh stats, review queue, peta, konsep, dan AI insight
  } catch (error) {
    errorEl.hidden = false;
    errorEl.textContent = (error as Error).message;
  } finally {
    recallSubmitting = false;
    if (submitBtn) {
      submitBtn.disabled = false;
      setShortcutButtonLabel(submitBtn, "Periksa Jawaban", "Ctrl+↵");
    }
  }
}

// ===== Level Reselection & Locked 10-Minute Assessment =====
function applyUpdatedAuth(user: AuthUser, token: string): void {
  currentUser = user;
  accessToken = token;
  localStorage.setItem("domain_user", JSON.stringify(currentUser));
  localStorage.setItem("domain_access_token", token);
  applyAuthUI();
}

function setAssessmentLock(locked: boolean): void {
  document.body.classList.toggle("assessment-lock", locked);
  const menuBtn = document.getElementById("topbar-menu-btn") as HTMLButtonElement | null;
  if (menuBtn) menuBtn.disabled = locked;
  if (locked) {
    closeSideMenu(false);
    closeOpenOverlays();
    $("#topbar").hidden = true;
    $("#footer").hidden = true;
    $("#logo-bg").classList.remove("logo-bg--subtle");
  } else {
    applyAuthUI();
  }
}

function openLevelChange(): void {
  closeSideMenu(false);
  closeOpenOverlays();
  renderLevelChange();
  showPage("page-level-change");
  updateProgressDots(4);
}

function renderLevelChange(): void {
  const current = currentUser?.level ?? "beginner";
  selectedLevelChange = current;
  $("#level-change-current").textContent = levelLabel(current);
  $("#level-change-error").hidden = true;
  const grid = $("#level-change-grid");
  grid.replaceChildren();
  const submit = $("#level-change-submit") as HTMLButtonElement;

  LEVELS.forEach((level) => {
    const isSelected = selectedLevelChange === level.id;
    const card = document.createElement("label");
    card.className = `choice-card${isSelected ? " selected" : ""}`;
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "level_change";
    input.value = level.id;
    input.checked = isSelected;
    const text = document.createElement("span");
    text.className = "choice-text";
    const title = document.createElement("span");
    title.className = "choice-title";
    title.textContent =
      level.id === current ? `${level.label} (level sekarang)` : level.label;
    const desc = document.createElement("small");
    const needsTest = levelRank(level.id) > levelRank(current);
    desc.textContent = `${level.desc}${needsTest ? " Wajib asesmen 10 menit terkunci." : " Bisa langsung disimpan."}`;
    text.append(title, desc);
    card.append(input, text);
    input.addEventListener("change", () => {
      if (!input.checked) return;
      selectedLevelChange = input.value;
      $$("#level-change-grid .choice-card").forEach((c) => c.classList.remove("selected"));
      card.classList.add("selected");
      submit.disabled = false;
      submit.textContent =
        levelRank(selectedLevelChange) > levelRank(current)
          ? "Mulai Asesmen 10 Menit"
          : "Simpan Level";
    });
    grid.append(card);
  });

  submit.disabled = false;
  submit.textContent =
    levelRank(selectedLevelChange) > levelRank(current)
      ? "Mulai Asesmen 10 Menit"
      : "Simpan Level";
}

async function submitLevelChange(): Promise<void> {
  if (!selectedLevelChange || !currentUser) return;
  const errorEl = $("#level-change-error");
  errorEl.hidden = true;
  const target = selectedLevelChange;
  const btn = $("#level-change-submit") as HTMLButtonElement;
  btn.disabled = true;
  try {
    if (levelRank(target) > levelRank(currentUser.level)) {
      await beginAssessment(target);
    } else {
      const updated = await api<ProfileResponse>("/auth/profile", {
        method: "POST",
        body: JSON.stringify({ level: target }),
      });
      applyUpdatedAuth(updated.user, updated.access_token);
      showToast(`Level disimpan: ${levelLabel(target)}`, "success");
      showPage("page-dashboard");
      updateProgressDots(4);
      await loadDashboard();
    }
  } catch (error) {
    errorEl.hidden = false;
    errorEl.textContent = (error as Error).message;
    showToast((error as Error).message, "error");
  } finally {
    btn.disabled = false;
  }
}

async function beginAssessment(targetLevel: string): Promise<void> {
  const errorEl = document.getElementById("level-change-error");
  try {
    const data = await api<{ assessment: AssessmentSession }>("/auth/assessment/start", {
      method: "POST",
      body: JSON.stringify({ target_level: targetLevel }),
    });
    startAssessmentSession(data.assessment);
  } catch (error) {
    if (errorEl) {
      errorEl.hidden = false;
      errorEl.textContent = (error as Error).message;
    }
    showToast((error as Error).message, "error");
    throw error;
  }
}

function assessmentStorageKey(id: string): string {
  return `domain_assessment_${id}`;
}

function loadStoredAssessmentAnswers(id: string, questions: AssessmentQuestion[]): AssessmentAnswers {
  try {
    const raw = localStorage.getItem(assessmentStorageKey(id));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: AssessmentAnswers = {};
    for (const question of questions) {
      const value = parsed?.[question.id];
      if (
        typeof value === "number" &&
        Number.isInteger(value) &&
        value >= 0 &&
        value < question.options.length
      ) {
        out[question.id] = value;
      }
    }
    return out;
  } catch {
    return {};
  }
}

function persistAssessmentAnswers(): void {
  if (!assessmentState) return;
  localStorage.setItem(
    assessmentStorageKey(assessmentState.id),
    JSON.stringify(assessmentState.answers),
  );
}

function clearAssessmentTimer(): void {
  if (assessmentInterval !== null) {
    clearInterval(assessmentInterval);
    assessmentInterval = null;
  }
}

function startAssessmentSession(assessment: AssessmentSession): void {
  clearAssessmentTimer();
  assessmentState = {
    ...assessment,
    answers: loadStoredAssessmentAnswers(assessment.id, assessment.questions),
    submitting: false,
  };
  setAssessmentLock(true);
  $("#assessment-test").hidden = false;
  $("#assessment-result").hidden = true;
  $("#assessment-title").textContent = `Asesmen ${levelLabel(assessment.target_level)} · 10 Menit`;
  $("#assessment-target").textContent = levelLabel(assessment.target_level);
  $("#assessment-error").hidden = true;
  const submit = $("#assessment-submit") as HTMLButtonElement;
  submit.disabled = false;
  submit.textContent = "Kumpulkan Jawaban";
  renderAssessmentQuestions();
  updateAssessmentProgress();
  updateAssessmentTimer();
  showPage("page-assessment");
  updateProgressDots(4);
  startAssessmentTicker();
  try {
    history.pushState({ domainAssessment: true }, "", location.href);
  } catch {
    // History trapping is best-effort; the server timer is authoritative.
  }
}

function startAssessmentTicker(): void {
  clearAssessmentTimer();
  assessmentInterval = window.setInterval(() => {
    if (!assessmentState) {
      clearAssessmentTimer();
      return;
    }
    updateAssessmentTimer();
    const remaining = new Date(assessmentState.ends_at).getTime() - Date.now();
    if (remaining <= 0) {
      clearAssessmentTimer();
      void submitAssessment(true);
    }
  }, 500);
}

function renderAssessmentQuestions(): void {
  const wrap = $("#assessment-questions");
  wrap.replaceChildren();
  if (!assessmentState) return;
  assessmentState.questions.forEach((question, index) => {
    const fieldset = document.createElement("fieldset");
    fieldset.className = "assessment-question";
    const legend = document.createElement("legend");
    const category = document.createElement("span");
    category.className = "chip";
    category.textContent = question.category;
    const prompt = document.createElement("span");
    prompt.className = "assessment-prompt";
    prompt.textContent = `${index + 1}. ${question.prompt}`;
    legend.append(category, prompt);

    question.options.forEach((option, optionIndex) => {
      const label = document.createElement("label");
      label.className = "assessment-option";
      const input = document.createElement("input");
      input.type = "radio";
      input.name = `assessment_${question.id}`;
      input.value = String(optionIndex);
      input.checked = assessmentState?.answers[question.id] === optionIndex;
      input.addEventListener("change", () => {
        if (!assessmentState || !input.checked) return;
        assessmentState.answers[question.id] = optionIndex;
        persistAssessmentAnswers();
        updateAssessmentProgress();
        const errorEl = $("#assessment-error");
        errorEl.hidden = true;
      });
      const text = document.createElement("span");
      text.textContent = option;
      label.append(input, text);
      fieldset.append(label);
    });
    wrap.append(fieldset);
  });
}

function updateAssessmentProgress(): void {
  if (!assessmentState) return;
  const total = assessmentState.questions.length;
  const answered = assessmentState.questions.filter(
    (q) => typeof assessmentState?.answers[q.id] === "number",
  ).length;
  $("#assessment-progress").textContent = `${answered}/${total} dijawab`;
}

function updateAssessmentTimer(): void {
  if (!assessmentState) return;
  const remaining = Math.max(0, new Date(assessmentState.ends_at).getTime() - Date.now());
  const totalSeconds = Math.ceil(remaining / 1000);
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  const timer = $("#assessment-timer");
  timer.textContent = `${minutes}:${seconds}`;
  timer.classList.toggle("is-urgent", totalSeconds <= 60);
}

async function submitAssessment(auto: boolean): Promise<void> {
  const state = assessmentState;
  if (!state || state.submitting) return;
  const total = state.questions.length;
  const answered = state.questions.filter((q) => typeof state.answers[q.id] === "number").length;
  const errorEl = $("#assessment-error");
  if (!auto && answered < total) {
    errorEl.hidden = false;
    errorEl.textContent = `Jawab semua soal dulu (${answered}/${total} dijawab).`;
    return;
  }
  state.submitting = true;
  errorEl.hidden = true;
  clearAssessmentTimer();
  const btn = $("#assessment-submit") as HTMLButtonElement;
  btn.disabled = true;
  btn.textContent = auto ? "Waktu habis — mengumpulkan..." : "Mengumpulkan...";
  try {
    const data = await api<AssessmentCompleteResponse>("/auth/assessment/complete", {
      method: "POST",
      body: JSON.stringify({ assessment_id: state.id, answers: state.answers }),
    });
    localStorage.removeItem(assessmentStorageKey(state.id));
    assessmentState = null;
    setAssessmentLock(false);
    applyUpdatedAuth(data.user, data.access_token);
    renderAssessmentResult(data.result);
  } catch (error) {
    if (!assessmentState) return;
    assessmentState.submitting = false;
    btn.disabled = false;
    btn.textContent = "Kumpulkan Jawaban";
    const remaining = new Date(assessmentState.ends_at).getTime() - Date.now();
    if (remaining > 0) startAssessmentTicker();
    else updateAssessmentTimer();
    const message = (error as Error).message;
    if (/sudah selesai|tidak ditemukan/i.test(message)) {
      assessmentState = null;
      setAssessmentLock(false);
      showToast(message, "error");
      showPage("page-dashboard");
      updateProgressDots(4);
      await loadDashboard();
      return;
    }
    errorEl.hidden = false;
    errorEl.textContent = message;
  }
}

function renderAssessmentResult(result: AssessmentResult): void {
  $("#assessment-test").hidden = true;
  $("#assessment-result").hidden = false;
  $("#assessment-title").textContent = "Hasil Asesmen Level";
  $("#assessment-target").textContent = levelLabel(result.target_level);
  $("#assessment-result-score").textContent = String(result.score);
  $("#assessment-result-score").classList.toggle("failed", !result.passed);
  $("#assessment-result-chip").textContent = result.passed ? "Lolos" : "Belum cukup";
  $("#assessment-result-verdict").textContent = result.expired
    ? "Waktu habis sebelum jawaban dikumpulkan. Level tidak berubah."
    : result.passed
      ? `Lolos! Level kamu sekarang ${levelLabel(result.assigned_level)}.`
      : `Skor ${result.score} belum mencapai target ${levelLabel(result.target_level)} (butuh ${result.target_score}). Level kamu sekarang ${levelLabel(result.assigned_level)}.`;
  $("#assessment-result-note").textContent = `${result.correct}/${result.total} benar · skor ${result.score}/100 · target ${result.target_score}/100`;
  $("#assessment-timer").textContent = "00:00";
}

async function resumeActiveAssessment(): Promise<boolean> {
  try {
    const data = await api<{
      active: boolean;
      assessment?: AssessmentSession;
      expired?: boolean;
      current_level?: string;
    }>("/auth/assessment");
    if (data.active && data.assessment) {
      startAssessmentSession(data.assessment);
      return true;
    }
    if (data.expired) {
      showToast("Asesmen sebelumnya hangus karena waktu habis. Level tidak berubah.", "info");
    }
  } catch {
    // No active assessment or endpoint unavailable: continue to dashboard.
  }
  return false;
}

function initReveal(): void {
  const panels = document.querySelectorAll<HTMLElement>(".reveal");
  if (!("IntersectionObserver" in window)) {
    panels.forEach((p) => p.classList.add("is-visible"));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.08 },
  );
  panels.forEach((p) => observer.observe(p));
}

// ===== Init =====
async function init(): Promise<void> {
  loadReadingPreferences();
  bindTocNavigation("lesson-toc");
  bindTocNavigation("recall-toc");
  window.addEventListener("scroll", scheduleReadingProgress, { passive: true });
  window.addEventListener("resize", scheduleReadingProgress);
  window.addEventListener("storage", (event) => {
    if (event.key === "domain_theme" || event.key === "domain_reading_size") {
      loadReadingPreferences();
    }
  });
  initReveal();

  // Topic page — a menu button opens the choice cards as an overlay sheet;
  // the page behind it stays put, only the overlay body scrolls.
  renderTopics();
  $("#topic-menu-btn").addEventListener("click", () => openOverlay($("#topic-overlay")));
  $("#topic-next").addEventListener("click", handleTopicNext);

  // Level page
  $("#level-menu-btn").addEventListener("click", () => openOverlay($("#level-overlay")));
  $("#level-next").addEventListener("click", handleLevelNext);
  $("#level-back").addEventListener("click", handleLevelBack);
  const codeToggle = $("#code-learning-toggle") as HTMLInputElement;
  codeToggle.checked = selectedCodeLearning;
  codeToggle.addEventListener("change", () => {
    selectedCodeLearning = codeToggle.checked;
    localStorage.setItem("domain_code_learning", String(selectedCodeLearning));
  });

  // Overlay dismissal: backdrop, close buttons, Escape.
  $$("[data-close-overlay]").forEach((el) => {
    el.addEventListener("click", () => {
      const overlay = el.closest(".overlay") as HTMLElement | null;
      if (overlay) closeOverlay(overlay);
    });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (document.getElementById("topbar-menu")?.hidden === false) {
        closeSideMenu(true);
        return;
      }
      closeOpenOverlays();
      return;
    }
    if (e.key === "Tab" && document.getElementById("topbar-menu")?.hidden === false) {
      trapSideMenuFocus(e);
    }
  });

  // Auth page
  $("#login-form").addEventListener("submit", handleLogin);
  $("#register-form").addEventListener("submit", handleRegister);
  // Next mode is the opposite of what is currently visible: if the login
  // form is showing, switch to register (and vice versa).
  $("#auth-toggle").addEventListener("click", () => {
    toggleAuthMode(!authShowingRegister);
  });
  $("#auth-back").addEventListener("click", handleAuthBack);

  // Forgot / reset password page
  $("#login-forgot").addEventListener("click", openForgotPage);
  $("#forgot-request-form").addEventListener("submit", handleForgotRequest);
  $("#forgot-reset-form").addEventListener("submit", handleForgotReset);
  $("#forgot-back").addEventListener("click", () => {
    toggleAuthMode(false);
    showPage("page-auth");
    updateProgressDots(3);
  });

  // Reading comfort controls (drawer + docs toolbar)
  $$("[data-theme-option]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const value = btn.dataset.themeOption;
      if (isReadingTheme(value)) setReadingTheme(value);
    });
  });
  $$("[data-font-dec]").forEach((btn) => {
    btn.addEventListener("click", () => changeReadingSize(-1));
  });
  $$("[data-font-inc]").forEach((btn) => {
    btn.addEventListener("click", () => changeReadingSize(1));
  });
  $$("[data-theme-cycle]").forEach((btn) => {
    btn.addEventListener("click", cycleReadingTheme);
  });

  // Lesson sandbox notes
  $("#lesson-note").addEventListener("input", saveLessonNote);
  $("#lesson-note-clear").addEventListener("click", () => {
    const note = document.getElementById("lesson-note") as HTMLTextAreaElement | null;
    if (!note || note.value.length === 0) return;
    note.value = "";
    saveLessonNote();
    note.focus();
  });

  // Recall sandbox
  $("#recall-form").addEventListener("submit", handleRecall);
  const recallAnswer = document.getElementById("recall-answer") as HTMLTextAreaElement | null;
  recallAnswer?.addEventListener("input", saveRecallDraft);
  recallAnswer?.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      const form = document.getElementById("recall-form");
      form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    }
  });
  document.getElementById("recall-draft-clear")?.addEventListener("click", () => {
    const answer = document.getElementById("recall-answer") as HTMLTextAreaElement | null;
    if (!answer || answer.value.length === 0) return;
    answer.value = "";
    if (activeConcept) clearRecallDraft(activeConcept.concept.id);
    updateRecallSandboxUI();
    answer.focus();
  });
  document.getElementById("recall-back-lesson")?.addEventListener("click", () => {
    const concept = activeConcept?.concept;
    if (concept?.topic) void openLesson(concept.track, concept.topic);
  });
  $("#tracks-menu-btn").addEventListener("click", () => {
    showPage("page-tracks");
    updateProgressDots(4);
  });
  $("#reviews-menu-btn").addEventListener("click", () => {
    showPage("page-reviews");
    updateProgressDots(4);
  });
  $("#coach-menu-btn").addEventListener("click", () => {
    showPage("page-coach");
    updateProgressDots(4);
  });
  for (const backId of ["tracks-back", "reviews-back", "coach-back"]) {
    $(`#${backId}`).addEventListener("click", () => void goDashboard());
  }
  $("#finish-session-btn").addEventListener("click", showSessionResult);
  $("#result-home-btn").addEventListener("click", () => void goDashboard());
  $("#result-retry-btn").addEventListener("click", () => {
    if (activeConcept) openRecall(activeConcept);
  });
  $("#result-lesson-btn").addEventListener("click", () => {
    const c = activeConcept?.concept;
    if (c?.topic) void openLesson(c.track, c.topic);
  });

  // Code practice + locked assessment + level reselection
  $("#code-submit").addEventListener("click", () => void handleCodeSubmit());
  $("#code-back").addEventListener("click", () => {
    if (activeCodeTopic) void openLesson(activeCodeTopic.track_id, activeCodeTopic.id);
    else if (activeCodeRoute) void openLesson(activeCodeRoute.trackId, activeCodeRoute.topicId);
    else void goDashboard();
  });
  const codeAnswer = document.getElementById("code-answer") as HTMLTextAreaElement | null;
  codeAnswer?.addEventListener("input", handleCodeInput);
  codeAnswer?.addEventListener("keydown", handleCodeEditorKeydown);
  codeAnswer?.addEventListener("scroll", () => {
    const gutter = document.getElementById("code-line-numbers");
    if (gutter) gutter.scrollTop = codeAnswer.scrollTop;
  });
  document.getElementById("code-reset-btn")?.addEventListener("click", resetCodeToStarter);
  document.getElementById("code-copy-btn")?.addEventListener("click", () => void copyCodeToClipboard());
  $("#menu-level-btn").addEventListener("click", openLevelChange);
  $("#level-change-back").addEventListener("click", () => void goDashboard());
  $("#level-change-submit").addEventListener("click", () => void submitLevelChange());
  $("#assessment-submit").addEventListener("click", () => void submitAssessment(false));
  $("#assessment-done-btn").addEventListener("click", () => void goDashboard());
  $("#menu-code-learning").addEventListener("change", async (e) => {
    const checkbox = e.target as HTMLInputElement;
    const desired = checkbox.checked;
    try {
      const updated = await api<ProfileResponse>("/auth/profile", {
        method: "POST",
        body: JSON.stringify({ code_learning: desired }),
      });
      applyUpdatedAuth(updated.user, updated.access_token);
      selectedCodeLearning = desired;
      showToast(
        desired
          ? "Belajar kode aktif: latihan kode wajib di topik non-AI."
          : "Belajar kode nonaktif: alur cukup materi dan pemahaman.",
        "success",
      );
      await loadDashboard();
    } catch (error) {
      checkbox.checked = !desired;
      showToast(`Gagal menyimpan pilihan: ${(error as Error).message}`, "error");
    }
  });
  window.addEventListener("beforeunload", (event) => {
    if (!assessmentState) return;
    event.preventDefault();
    event.returnValue = "";
  });
  window.addEventListener("popstate", () => {
    if (!assessmentState) return;
    try {
      history.pushState({ domainAssessment: true }, "", location.href);
    } catch {
      // ignore
    }
  });
  $("#result-next-btn").addEventListener("click", () => {
    lastNextAction?.();
  });
  // Side drawer menu (Akun / Pengaturan / Bantuan).
  const topbarMenuBtn = $("#topbar-menu-btn") as HTMLButtonElement;
  topbarMenuBtn.addEventListener("click", () => {
    const isOpen = document.getElementById("topbar-menu")?.hidden === false;
    setSideMenuOpen(!isOpen, true);
  });
  document.getElementById("side-menu-backdrop")?.addEventListener("click", () => {
    closeSideMenu(true);
  });
  document.getElementById("side-menu-close")?.addEventListener("click", () => {
    closeSideMenu(true);
  });
  $("#menu-logout-btn").addEventListener("click", () => {
    closeSideMenu(false);
    void logout();
  });
  $("#menu-cancel-track-btn").addEventListener("click", () => {
    if (!menuSelectedTrackId) return;
    const selected = menuSelectedTrackTitle;
    const ok = window.confirm(
      `Batalkan jalur "${selected}"?\n\nProgres belajarmu tetap disimpan dan bisa dilanjutkan kapan saja.`,
    );
    closeSideMenu(false);
    if (ok) void cancelTrack(menuSelectedTrackId);
  });

  $("#brand-link").addEventListener("click", (e) => {
    e.preventDefault();
    if (assessmentState) return;
    if (currentUser) {
      closeOpenOverlays();
      void goDashboard();
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });

  // Exit from lesson/recall subpanels back to the dashboard summary
  // (forgiving a misclick deep inside a topic).
  const exitToSummary = () => {
    void goDashboard();
  };
  $("#lesson-back").addEventListener("click", exitToSummary);
  $("#recall-exit").addEventListener("click", exitToSummary);

  $("#map-back").addEventListener("click", () => {
    showPage("page-tracks");
    updateProgressDots(4);
  });

  const savedCodePref = localStorage.getItem("domain_code_learning");
  if (savedCodePref !== null) selectedCodeLearning = savedCodePref !== "false";
  codeToggle.checked = selectedCodeLearning;

  // Check for existing session
  const hasSession = await loadSession();
  if (hasSession && currentUser) {
    // Resume a locked assessment first; otherwise open the dashboard.
    if (!(await resumeActiveAssessment())) {
      showPage("page-dashboard");
      updateProgressDots(4);
      await loadDashboard();
    }
  } else {
    // Check if survey data exists in localStorage
    const savedTopics = localStorage.getItem("domain_selected_topics");
    const savedLevel = localStorage.getItem("domain_selected_level");
    if (savedTopics) {
      try {
        const parsed: unknown = JSON.parse(savedTopics);
        const validIds = new Set(TOPICS.map((t) => t.id));
        selectedTopics = Array.isArray(parsed)
          ? [...new Set(parsed.filter((v): v is string => typeof v === "string" && validIds.has(v)))]
          : [];
      } catch {
        selectedTopics = [];
      }
      renderTopics(); // Re-render with selections (also syncs the Lanjut button)
      if (savedLevel && LEVELS.some((l) => l.id === savedLevel)) {
        selectedLevel = savedLevel;
        renderLevels(); // Will be shown when navigating
      }
    }
    // Start at topic page
    showPage("page-topic");
    updateProgressDots(1);
  }

  // PWA
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    });
  }
}

init().catch((error) => {
  // Never leave a dead static page: surface the failure where the user is.
  console.error("init failed", error);
  const el = document.getElementById("topic-error");
  if (el) {
    el.hidden = false;
    el.textContent = `Gagal memuat halaman: ${(error as Error).message}. Muat ulang halaman ya.`;
  }
});