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
}

interface TrackSummary {
  id: string;
  title: string;
  subtitle: string;
  chapters: number;
  topics: number;
  mastered_topics: number;
  mastered_concepts: number;
  ready: boolean;
  selected: boolean;
}

interface ChapterSummary {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  ready: boolean;
}

interface TopicSummary {
  id: string;
  title: string;
  detail: string;
  chapter_id: string;
  chapter_number: number;
  ready: boolean;
  graded: boolean;
  state: string;
}

interface TrackDetail {
  track: TrackSummary;
  chapters: ChapterSummary[];
  topics: TopicSummary[];
}

interface TopicDetail {
  id: string;
  title: string;
  detail: string;
  brief: string;
  points: string[];
  chapter_id: string;
  chapter_number: number;
  chapter_title: string;
  state: string;
  concept: ConceptDetail | null;
}

interface AuthUser {
  id: string;
  name: string;
  email: string;
  level: string;
  topics: string[];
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
  { id: "beginner", label: "Pemula — baru mulai dari nol", desc: "Belum pernah coding sama sekali" },
  { id: "basic", label: "Dasar — sudah tahu HTML/CSS", desc: "Bisa bikin halaman statis simple" },
  { id: "intermediate", label: "Menengah — pernah buat proyek kecil", desc: "Paham JS, pernah pakai framework" },
  { id: "advanced", label: "Lanjutan — siap materi lanjutan", desc: "Siap system design, arsitektur" },
];

// ===== State =====
let selectedTopics: string[] = [];
let selectedLevel: string | null = null;
let activeConcept: ConceptDetail | null = null;
let activeTrackId: string | null = null;
let lessonTopicId: string | null = null;
let currentUser: AuthResponse["user"] | null = null;
let menuSelectedTrackId: string | null = null;
let lastDueCount = 0;
let sessionAttempts = 0;
let sessionPasses = 0;
const sessionMastered: string[] = [];
let lastOutcomeNext: Concept | null = null;
let menuSelectedTrackTitle = "";
let accessToken: string | null = null;
let refreshToken: string | null = null;
let authShowingRegister = false;
let refreshInFlight: Promise<boolean> | null = null;
let logoutInFlight: Promise<void> | null = null;
let authEpoch = 0;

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
      // Verify token still works
      await api("/auth/me");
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
  // Preserve survey data (topics/level) so user doesn't re-do onboarding
  // when session expires - they can just log in again and continue
  selectedTopics = [];
  selectedLevel = null;
}

async function logout(): Promise<void> {
  if (logoutInFlight) return logoutInFlight;
  const run = (async (): Promise<void> => {
    const epoch = ++authEpoch;
    refreshInFlight = null;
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
    // Survey data preserved so user can log back in without re-doing onboarding
    selectedTopics = [];
    selectedLevel = null;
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
    $("#topbar").hidden = false;
    $("#footer").hidden = false;
    $("#logo-bg").classList.add("logo-bg--subtle");
    $("#user-name").textContent = currentUser.name;
    $("#user-level").textContent = currentUser.level;
    $("#user-avatar").textContent = currentUser.name.charAt(0).toUpperCase();
    $("#menu-user-name").textContent = currentUser.name;
    $("#menu-user-email").textContent = currentUser.email;
    $("#menu-user-level").textContent = currentUser.level || "—";
    $("#menu-user-avatar").textContent = currentUser.name.charAt(0).toUpperCase();
    $("#menu-topics-value").textContent =
      Array.isArray(currentUser.topics) && currentUser.topics.length > 0
        ? currentUser.topics.join(", ")
        : "—";
  } else {
    $("#topbar").hidden = true;
    $("#footer").hidden = true;
    $("#logo-bg").classList.remove("logo-bg--subtle");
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
  | "page-recall"
  | "page-result"
  | "page-tracks"
  | "page-reviews"
  | "page-coach";

function showPage(pageId: PageId): void {
  const pages = [
    "page-topic",
    "page-level",
    "page-auth",
    "page-forgot",
    "page-dashboard",
    "page-map",
    "page-lesson",
    "page-recall",
    "page-result",
    "page-tracks",
    "page-reviews",
    "page-coach",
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

// ===== Overlay menus =====
// The menu button on the page opens an overlay sheet. The page behind it
// never scrolls; only the overlay body scrolls when content is tall.
let overlayReturnFocus: HTMLElement | null = null;

function openOverlay(overlay: HTMLElement): void {
  overlayReturnFocus = document.activeElement as HTMLElement | null;
  overlay.hidden = false;
  const closeBtn = overlay.querySelector<HTMLElement>(".overlay-head .icon-btn");
  (closeBtn ?? overlay.querySelector<HTMLElement>("input"))?.focus();
}

function closeOverlay(overlay: HTMLElement): void {
  overlay.hidden = true;
  overlayReturnFocus?.focus();
  overlayReturnFocus = null;
}

function closeOpenOverlays(): void {
  $$(".overlay:not([hidden])").forEach((overlay) => {
    overlay.hidden = true;
  });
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
  $("#topic-summary").textContent =
    selectedTopics.length === 0
      ? "Belum ada topik dipilih — ketuk tombol menu untuk memilih."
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
  $("#level-summary").textContent = level
    ? level.label
    : "Belum ada tingkat dipilih — ketuk tombol menu untuk memilih.";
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

async function handleLogin(e: SubmitEvent): Promise<void> {
  e.preventDefault();
  const email = ($("#login-email") as HTMLInputElement).value.trim();
  const password = ($("#login-password") as HTMLInputElement).value;
  const btn = $("#login-form").querySelector("button[type=submit]") as HTMLButtonElement;
  btn.disabled = true;
  btn.textContent = "Masuk...";

  try {
    await login(email, password);
    // Save survey data to backend
    await saveSurveyToBackend();
    showToast("Berhasil masuk!", "success");
    showPage("page-dashboard");
    updateProgressDots(4);
    await loadDashboard();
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
    showToast("Akun dibuat! Selamat datang.", "success");
    showPage("page-dashboard");
    updateProgressDots(4);
    await loadDashboard();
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
  const goalText = `${selectedLevel} — fokus: ${selectedTopics.join(", ")}`;

  try {
    const profile: Record<string, unknown> = { name: currentUser.name };
    if (selectedLevel) profile.level = selectedLevel;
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
async function loadDashboard(): Promise<void> {
  if (!currentUser) return;

  const [tracksRes, progressRes, analyticsRes, reviewsRes] = await Promise.allSettled([
    api<{ tracks: TrackSummary[] }>("/tracks"),
    api<{ mastered: number; attempts: number; next?: Concept }>("/progress"),
    api<AnalyticsSummary>("/analytics"),
    api<DueReviewResponse>("/reviews/due?limit=5"),
  ]);

  let selectedTrackId: string | null = null;
  if (tracksRes.status === "fulfilled") {
    const tracks = tracksRes.value.tracks;
    renderDashboardTracks(tracks);
    const selected = tracks.find((t) => t.selected);
    if (selected) {
      selectedTrackId = selected.id;
      activeTrackId = selected.id;
    }
  } else {
    $("#dashboard-tracks").textContent = `Gagal memuat jalur: ${(tracksRes.reason as Error).message}`;
  }

  let mastered = 0;
  if (progressRes.status === "fulfilled") {
    mastered = progressRes.value.mastered;
    const next = progressRes.value.next;
    if (next) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "choice-card";
      card.id = "next-concept-card";
      const title = document.createElement("span");
      const strong = document.createElement("strong");
      strong.textContent = next.title;
      title.append(strong);
      const small = document.createElement("small");
      small.textContent = "Langkah selanjutmu";
      card.append(title, small);
      card.addEventListener("click", () => openRecallProgress(next));
      $("#continue-learning").replaceChildren(card);
    } else {
      $("#continue-learning").textContent =
        "Semua konsep awal sudah dikuasai! Pilih jalur di atas atau kerjakan tinjauan jatuh tempo.";
    }
  } else {
    $("#continue-learning").textContent = "Belum bisa memuat langkah berikutnya.";
  }

  if (analyticsRes.status === "fulfilled") {
    const analytics = analyticsRes.value;
    $("#stat-concepts").textContent = String(analytics.mastered);
    $("#stat-topics").textContent = String(analytics.mastered);
    $("#stat-streak").textContent = String(analytics.streak_days);
  } else {
    $("#stat-concepts").textContent = String(mastered);
    $("#stat-topics").textContent = String(mastered);
    $("#stat-streak").textContent = "0";
  }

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
  const progress = progressRes.status === "fulfilled" ? progressRes.value : { mastered, attempts: 0 };
  void loadAiInsight(analytics, progress, dueCount);

  if (selectedTrackId) {
    const [trackResult] = await Promise.allSettled([
      openTrack(selectedTrackId, false),
      refreshConcepts(),
    ]);
    if (trackResult.status === "rejected") {
      showToast(`Gagal memuat peta: ${(trackResult.reason as Error).message}`, "error");
    }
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
  progress: { mastered: number; attempts: number; next?: Concept },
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
    const masteredNote =
      track.mastered_topics > 0 ? ` · ${track.mastered_topics} dikuasai` : "";
    meta.textContent = `${track.chapters} bab · ${track.topics} topik${masteredNote}`;

    const progressTrack = document.createElement("div");
    progressTrack.className = "progress-track";
    const fill = document.createElement("div");
    fill.className = "progress-fill";
    const pct =
      track.topics > 0 ? Math.round((track.mastered_topics / track.topics) * 100) : 0;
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
    closeOpenOverlays();
    await loadDashboard();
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
  await selectTrack(track.id);
  await openTrack(track.id);
}

async function selectTrack(trackId: string): Promise<void> {
  try {
    await api(`/tracks/${encodeURIComponent(trackId)}/select`, {
      method: "POST",
      body: JSON.stringify({ track: trackId }),
    });
    activeTrackId = trackId;
    activeConcept = null;
    await loadDashboard();
    showToast(`Jalur "${trackId}" dipilih`, "success");
  } catch (error) {
    showToast(`Gagal membuka jalur: ${(error as Error).message}`, "error");
  }
}

// ===== Recall (from existing flow) =====
function openRecallProgress(concept: Concept): void {
  // Fetch concept detail then open recall
  api<ConceptDetail>(`/concepts/${encodeURIComponent(concept.id)}`)
    .then((detail) => {
      activeConcept = detail;
      // Material first: an unseen topic goes to its lesson, not the quiz.
      if (detail.concept.topic && !detail.material_viewed) {
        void openLesson(detail.concept.track, detail.concept.topic);
      } else {
        openRecall(detail);
      }
    })
    .catch((error) => {
      showToast(`Gagal memuat konsep: ${error.message}`, "error");
    });
}

function openRecall(detail: ConceptDetail): void {
  activeConcept = detail;
  $("#recall-question").textContent = detail.question;
  $("#recall-error").hidden = true;
  const answer = document.getElementById("recall-answer") as HTMLTextAreaElement | null;
  if (answer) answer.value = "";
  showPage("page-recall");
  updateProgressDots(4);
  answer?.focus();
}

// ===== Existing Recall/Concept/Map Logic (kept for dashboard deep-dive) =====
function renderConcepts(allItems: ConceptDetail[]): void {
  const list = $("#concept-list");
  list.replaceChildren();

  const visible = allItems.filter(
    (item) => item.state === "mastered" || item.ready,
  );
  const items = visible.length > 0 ? visible : allItems.slice(0, 1);

  items.forEach((item, index) => {
    const li = document.createElement("li");
    li.className =
      "concept" +
      (item.state === "mastered" ? " mastered" : "") +
      (item.ready ? "" : " locked");

    const idx = document.createElement("span");
    idx.className = "concept-index";
    idx.textContent = item.state === "mastered" ? "✓" : String(index + 1);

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
    chip.className = "chip" + (item.ready ? "" : " locked");
    chip.textContent = item.ready
      ? (STATE_LABELS[item.state] ?? item.state)
      : `Terkunci — selesaikan prasyaratnya dulu`;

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
      item.state === "mastered" ? "Tinjau lagi" : needsMaterial ? "Baca Materi Dulu" : "Latihan recall";
    btn.disabled = !item.ready;
    btn.addEventListener("click", () => {
      // Material first, questions after: an unseen topic opens its lesson,
      // never the recall form directly.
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

  const mastered = allItems.filter((i) => i.state === "mastered").length;
  $("#step-label").textContent = `${mastered}/${allItems.length} konsep dikuasai`;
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
  const list = $("#map-list");
  showPage("page-map");
  updateProgressDots(4);
  list.innerHTML = '<p class="hint">Memuat peta…</p>';

  try {
    const detail = await api<TrackDetail>(`/tracks/${encodeURIComponent(trackId)}`);
    renderMap(detail);
  } catch (error) {
    list.textContent = `Gagal memuat peta: ${(error as Error).message}`;
  }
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
    section.className = "map-chapter" + (chapter.ready ? "" : " is-locked");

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
    s.textContent = chapter.subtitle;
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
    const visibleTopics = topics.filter((topic) => topic.ready || topic.state === "mastered");

    if (visibleTopics.length === 0) {
      const empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = "Topik bab ini terbuka setelah bab sebelumnya selesai.";
      body.append(empty);
    }

    for (const topic of visibleTopics) {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "map-topic" + (topic.state === "mastered" ? " is-mastered" : "");
      row.dataset.topicId = topic.id;
      row.dataset.trackId = detail.track.id;

      const main = document.createElement("span");
      main.className = "map-topic-main";
      const tt = document.createElement("strong");
      tt.textContent = topic.title;
      const dd = document.createElement("small");
      dd.textContent = topic.detail;
      main.append(tt, dd);

      const chip = document.createElement("span");
      chip.className = "chip" + (topic.state === "mastered" ? "" : " locked");
      chip.textContent = topic.state === "mastered" ? "Dikuasai" : topic.graded ? "Latihan" : "Materi";

      row.append(main, chip);
      row.addEventListener("click", () => void openLesson(detail.track.id, topic.id));
      body.append(row);
    }

    section.append(head, body);
    list.append(section);
  }
}

async function openLesson(trackId: string, topicId: string): Promise<void> {
  showPage("page-lesson");
  updateProgressDots(4);
  $("#lesson-title").textContent = "Memuat materi…";
  $("#lesson-brief").textContent = "";
  $("#lesson-points").replaceChildren();
  $("#lesson-action").replaceChildren();
  lessonTopicId = topicId;

  try {
    const topic = await api<TopicDetail>(`/tracks/${encodeURIComponent(trackId)}/topics/${encodeURIComponent(topicId)}`);
    renderLesson(topic);
  } catch (error) {
    $("#lesson-title").textContent = "Materi terkunci";
    $("#lesson-brief").textContent = `Topik ini belum terbuka: ${(error as Error).message}`;
  }
}

function renderLesson(topic: TopicDetail): void {
  $("#lesson-title").textContent = topic.title;
  $("#lesson-chapter").textContent = `Bab ${topic.chapter_number} · ${topic.chapter_title}`;
  $("#lesson-brief").textContent = topic.brief;

  const points = $("#lesson-points");
  points.replaceChildren();
  for (const point of topic.points) {
    const li = document.createElement("li");
    li.textContent = point;
    points.append(li);
  }

  const action = $("#lesson-action");
  action.replaceChildren();

  if (topic.concept) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn";
    btn.textContent =
      topic.state === "mastered" ? "Tinjau recall konsep ini" : "Sudah Paham — Mulai Soal";
    btn.disabled = !topic.concept.ready && topic.state !== "mastered";
    btn.addEventListener("click", () => {
      if (topic.concept) openRecall(topic.concept);
    });
    action.append(btn);

    if (!btn.disabled) {
      const hint = document.createElement("p");
      hint.className = "hint";
      hint.style.marginTop = "8px";
      hint.textContent =
        "Kalau sudah paham materinya, buktikan dengan jawabanmu sendiri. Butuh skor minimal 95 untuk bisa lanjut.";
      action.append(hint);
    }
  } else {
    const hint = document.createElement("p");
    hint.className = "hint";
    hint.textContent = "Topik materi — tidak ada latihan bergradasi. Lanjutkan ke topik berikutnya setelah paham.";
    action.append(hint);
  }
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
    if (outcome.next) tips.push(`Lanjut ke "${outcome.next.title}" selagi masih segar.`);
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
  $("#result-verdict").textContent = outcome.record.passed
    ? outcome.state === "mastered"
      ? "Luar biasa — konsep ini sudah kamu kuasai. Materi berikutnya terbuka."
      : "Lolos. Satu lagi jawaban dengan skor minimal 95 akan membuat konsep ini Menguasai."
    : "Belum lolos. Butuh skor minimal 95 untuk bisa lanjut — baca lagi materinya, fokus pada istilah yang belum muncul, lalu coba lagi.";
  $("#result-next").textContent = outcome.next
    ? `Berikutnya: ${outcome.next.title}`
    : "Tidak ada konsep berikutnya di jalur ini untuk sekarang.";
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
  nextBtn.hidden = !outcome.next;
  if (outcome.next) nextBtn.textContent = `Lanjut: ${outcome.next.title}`;
  ($("#result-retry-btn") as HTMLButtonElement).hidden = outcome.state === "mastered";
  ($("#result-lesson-btn") as HTMLButtonElement).hidden = !concept.concept.topic;
  renderSuggestions(buildAttemptSuggestions(outcome, semantic ?? null));
}

function showSessionResult(): void {
  const attempts = sessionAttempts;
  const passes = sessionPasses;
  const mastered = [...sessionMastered];
  sessionAttempts = 0;
  sessionPasses = 0;
  sessionMastered.length = 0;

  $("#result-attempt-block").hidden = true;
  $("#result-session-block").hidden = false;
  $("#result-title").textContent = "Sesi Belajarmu Selesai";
  $("#session-attempts").textContent = String(attempts);
  $("#session-passes").textContent = String(passes);
  $("#session-mastered").textContent = String(mastered.length);
  ($("#result-next-btn") as HTMLButtonElement).hidden = true;
  ($("#result-retry-btn") as HTMLButtonElement).hidden = true;
  ($("#result-lesson-btn") as HTMLButtonElement).hidden = true;

  const tips: string[] = [];
  if (attempts === 0) {
    tips.push(
      "Kamu belum mengerjakan soal di sesi ini. Mulai dari topik pertama yang terbuka di peta jalur, pahami materinya, lalu jawab soalnya.",
    );
  } else {
    if (mastered.length > 0) {
      tips.push(
        `Kamu menuntaskan: ${mastered.join(", ")}. Beri jeda sebentar, lalu lanjut ke konsep berikutnya saat siap.`,
      );
    }
    if (passes < attempts) {
      tips.push(
        "Untuk soal yang belum lolos, baca ulang materinya besok lalu coba lagi — pengulangan berjarak membuat ingatan awet.",
      );
    }
    if (passes === attempts && attempts > 0) {
      tips.push("Semua soal sesi ini lolos. Naikkan tantangannya dengan membuka bab berikutnya.");
    }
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
  if (!activeConcept) return;
  const answerEl = document.getElementById("recall-answer") as HTMLTextAreaElement | null;
  const errorEl = $("#recall-error");
  const answer = answerEl?.value.trim() ?? "";

  try {
    const concept = activeConcept;
    const outcome = await api<AttemptOutcome>(
      `/concepts/${encodeURIComponent(concept.concept.id)}/attempts`,
      { method: "POST", body: JSON.stringify({ answer }) },
    );

    sessionAttempts += 1;
    if (outcome.record.passed) sessionPasses += 1;
    if (outcome.state === "mastered" && !sessionMastered.includes(concept.concept.title)) {
      sessionMastered.push(concept.concept.title);
    }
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
    await loadDashboard(); // Refresh stats, review queue, peta, konsep, dan AI insight
  } catch (error) {
    errorEl.hidden = false;
    errorEl.textContent = (error as Error).message;
  }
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

  // Overlay dismissal: backdrop, close buttons, Escape.
  $$("[data-close-overlay]").forEach((el) => {
    el.addEventListener("click", () => {
      const overlay = el.closest(".overlay") as HTMLElement | null;
      if (overlay) closeOverlay(overlay);
    });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeOpenOverlays();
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

  // Dashboard
  $("#logout-btn").addEventListener("click", logout);

  // Recall
  $("#recall-form").addEventListener("submit", handleRecall);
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
    $(`#${backId}`).addEventListener("click", () => {
      showPage("page-dashboard");
      updateProgressDots(4);
    });
  }
  $("#finish-session-btn").addEventListener("click", showSessionResult);
  $("#result-home-btn").addEventListener("click", () => {
    showPage("page-dashboard");
    updateProgressDots(4);
  });
  $("#result-retry-btn").addEventListener("click", () => {
    if (activeConcept) openRecall(activeConcept);
  });
  $("#result-lesson-btn").addEventListener("click", () => {
    const c = activeConcept?.concept;
    if (c?.topic) void openLesson(c.track, c.topic);
  });
  $("#result-next-btn").addEventListener("click", () => {
    if (lastOutcomeNext) openRecallProgress(lastOutcomeNext);
  });
  // Top-right hamburger menu (Akun / Pengaturan / Bantuan).
  const topbarMenu = $("#topbar-menu");
  const topbarMenuBtn = $("#topbar-menu-btn") as HTMLButtonElement;
  const setMenuOpen = (open: boolean) => {
    topbarMenu.hidden = !open;
    topbarMenuBtn.setAttribute("aria-expanded", String(open));
  };
  topbarMenuBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setMenuOpen(topbarMenu.hidden);
  });
  document.addEventListener("click", (e) => {
    if (!topbarMenu.hidden && !(e.target as HTMLElement).closest(".topbar-menu-wrap")) {
      setMenuOpen(false);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !topbarMenu.hidden) setMenuOpen(false);
  });
  $("#menu-logout-btn").addEventListener("click", () => {
    setMenuOpen(false);
    void logout();
  });
  $("#menu-cancel-track-btn").addEventListener("click", () => {
    if (!menuSelectedTrackId) return;
    const selected = menuSelectedTrackTitle;
    const ok = window.confirm(
      `Batalkan jalur "${selected}"?\n\nProgres belajarmu tetap disimpan dan bisa dilanjutkan kapan saja.`,
    );
    setMenuOpen(false);
    if (ok) void cancelTrack(menuSelectedTrackId);
  });

  $("#brand-link").addEventListener("click", (e) => {
    e.preventDefault();
    if (currentUser) {
      closeOpenOverlays();
      showPage("page-dashboard");
      updateProgressDots(4);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });

  // Exit from lesson/recall subpanels back to the dashboard summary
  // (forgiving a misclick deep inside a topic).
  const exitToSummary = () => {
    showPage("page-dashboard");
    updateProgressDots(4);
  };
  $("#lesson-back").addEventListener("click", exitToSummary);
  $("#recall-exit").addEventListener("click", exitToSummary);

  $("#map-back").addEventListener("click", () => {
    showPage("page-tracks");
    updateProgressDots(4);
  });

  // Check for existing session
  const hasSession = await loadSession();
  if (hasSession && currentUser) {
    // User logged in, go to dashboard
    showPage("page-dashboard");
    updateProgressDots(4);
    await loadDashboard();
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