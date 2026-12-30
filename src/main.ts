const API = ((import.meta as any).env?.VITE_API_URL ?? "").replace(/\/+$/, "") + "/api/v1";
// Auth is owned by Laravel. When deployed separately (e.g. Koyeb), point this at it.
const AUTH_API = ((import.meta as any).env?.VITE_AUTH_URL ?? "").replace(/\/+$/, "") + "/api/v1";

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

interface AuthResponse {
  user: {
    id: string;
    name: string;
    email: string;
    level: string;
    topics: string[];
  };
  access_token: string;
  refresh_token: string;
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
  { id: "backend", label: "Backend, API & Database", desc: "REST, SQL, Auth, Deploy" },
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
let accessToken: string | null = null;
let refreshToken: string | null = null;

// ===== DOM Helpers =====
function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} not found`);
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

  const isAuth = path.startsWith("/auth/");
  let url = `${isAuth ? AUTH_API : API}${path}`;
  // Fallback identity when the server runs without JWT_SECRET configured.
  if (!isAuth && currentUser?.id) {
    url += (url.includes("?") ? "&" : "?") + `user=${encodeURIComponent(currentUser.id)}`;
  }

  const res = await fetch(url, {
    headers,
    ...init,
  });

  if (res.status === 401 && refreshToken && !path.includes("/auth/")) {
    // Try refresh
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return api<T>(path, init); // Retry once
    }
    // Refresh failed, logout
    await logout();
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
  try {
    const data = await api<{ access_token: string; refresh_token?: string }>("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    accessToken = data.access_token;
    localStorage.setItem("domain_access_token", accessToken);
    if (data.refresh_token) {
      refreshToken = data.refresh_token;
      localStorage.setItem("domain_refresh_token", refreshToken);
    }
    return true;
  } catch {
    return false;
  }
}

function setAuth(data: AuthResponse): void {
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
      // Token invalid, clear
      clearAuth();
    }
  }
  return false;
}

function clearAuth(): void {
  currentUser = null;
  accessToken = null;
  refreshToken = null;
  localStorage.removeItem("domain_user");
  localStorage.removeItem("domain_access_token");
  localStorage.removeItem("domain_refresh_token");
  // Also clear survey data
  localStorage.removeItem("domain_selected_topics");
  localStorage.removeItem("domain_selected_level");
  selectedTopics = [];
  selectedLevel = null;
}

async function logout(): Promise<void> {
  try {
    await api("/auth/logout", { method: "POST" });
  } catch {
    // Ignore
  }
  clearAuth();
  showPage("page-topic");
  updateProgressDots(1);
  $("#topbar").hidden = true;
  $("#footer").hidden = true;
  $("#logo-bg").classList.remove("logo-bg--subtle");
}

function applyAuthUI(): void {
  if (currentUser) {
    $("#topbar").hidden = false;
    $("#footer").hidden = false;
    $("#logo-bg").classList.add("logo-bg--subtle");
    $("#user-name").textContent = currentUser.name;
    $("#user-level").textContent = currentUser.level;
    $("#user-avatar").textContent = currentUser.name.charAt(0).toUpperCase();
  } else {
    $("#topbar").hidden = true;
    $("#footer").hidden = true;
    $("#logo-bg").classList.remove("logo-bg--subtle");
  }
}

// ===== Page Navigation =====
type PageId = "page-topic" | "page-level" | "page-auth" | "page-dashboard";

function showPage(pageId: PageId): void {
  const pages = ["page-topic", "page-level", "page-auth", "page-dashboard"] as PageId[];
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
  $$(".page-dot").forEach((dot, i) => {
    const dotStep = i + 1;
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

// ===== Topic Page =====
function renderTopics(): void {
  const grid = $("#topic-grid");
  grid.innerHTML = "";
  TOPICS.forEach((topic) => {
    const isSelected = selectedTopics.includes(topic.id);
    const card = document.createElement("label");
    card.className = `choice-card${isSelected ? " selected" : ""}`;
    card.innerHTML = `
      <input type="checkbox" name="topic" value="${topic.id}" ${isSelected ? "checked" : ""} />
      <span>${topic.label}</span>
      <small>${topic.desc}</small>
    `;
    card.addEventListener("click", (e) => {
      if (e.target === card || (e.target as HTMLElement).tagName === "SPAN" || (e.target as HTMLElement).tagName === "SMALL") {
        const input = card.querySelector("input") as HTMLInputElement;
        input.checked = !input.checked;
        handleTopicChange(input);
      }
    });
    const input = card.querySelector("input") as HTMLInputElement;
    input.addEventListener("change", () => handleTopicChange(input));
    grid.appendChild(card);
  });
}

function handleTopicChange(input: HTMLInputElement): void {
  const card = input.closest(".choice-card") as HTMLElement;
  if (input.checked) {
    selectedTopics.push(input.value);
    card.classList.add("selected");
  } else {
    selectedTopics = selectedTopics.filter((t) => t !== input.value);
    card.classList.remove("selected");
  }
  $("#topic-error").hidden = true;
  ($("#topic-next") as HTMLButtonElement).disabled = selectedTopics.length === 0;
}

async function handleTopicNext(): Promise<void> {
  if (selectedTopics.length === 0) {
    $("#topic-error").hidden = false;
    $("#topic-error").textContent = "Pilih minimal satu topik dulu ya.";
    return;
  }
  // Save to localStorage for persistence
  localStorage.setItem("domain_selected_topics", JSON.stringify(selectedTopics));
  showPage("page-level");
  updateProgressDots(2);
  renderLevels();
}

// ===== Level Page =====
function renderLevels(): void {
  const grid = $("#level-grid");
  grid.innerHTML = "";
  LEVELS.forEach((level) => {
    const isSelected = selectedLevel === level.id;
    const card = document.createElement("label");
    card.className = `choice-card${isSelected ? " selected" : ""}`;
    card.innerHTML = `
      <input type="radio" name="level" value="${level.id}" ${isSelected ? "checked" : ""} />
      <span>${level.label}</span>
      <small>${level.desc}</small>
    `;
    card.addEventListener("click", (e) => {
      if (e.target === card || (e.target as HTMLElement).tagName === "SPAN" || (e.target as HTMLElement).tagName === "SMALL") {
        const input = card.querySelector("input") as HTMLInputElement;
        input.checked = true;
        handleLevelChange(input);
      }
    });
    const input = card.querySelector("input") as HTMLInputElement;
    input.addEventListener("change", () => handleLevelChange(input));
    grid.appendChild(card);
  });
}

function handleLevelChange(input: HTMLInputElement): void {
  selectedLevel = input.value;
  $$("#level-grid .choice-card").forEach((card) => card.classList.remove("selected"));
  (input.closest(".choice-card") as HTMLElement).classList.add("selected");
  $("#level-error").hidden = true;
  ($("#level-next") as HTMLButtonElement).disabled = false;
}

async function handleLevelNext(): Promise<void> {
  if (!selectedLevel) {
    $("#level-error").hidden = false;
    $("#level-error").textContent = "Pilih tingkat dulu ya.";
    return;
  }
  localStorage.setItem("domain_selected_level", selectedLevel);
  showPage("page-auth");
  updateProgressDots(3);
}

function handleLevelBack(): void {
  showPage("page-topic");
  updateProgressDots(1);
}

// ===== Auth Page =====
function toggleAuthMode(showRegister: boolean): void {
  $("#login-form").classList.toggle("hidden", showRegister);
  $("#register-form").classList.toggle("hidden", !showRegister);
  $("#auth-toggle-text").textContent = showRegister ? "Sudah punya akun? " : "Belum punya akun? ";
  ($("#auth-toggle") as HTMLElement).textContent = showRegister ? "Masuk di sini" : "Daftar di sini";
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

async function saveSurveyToBackend(): Promise<void> {
  if (!currentUser) return;
  const goalText = `${selectedLevel} — fokus: ${selectedTopics.join(", ")}`;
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

  try {
    // Load tracks
    const tracksData = await api<{ tracks: TrackSummary[] }>("/tracks");
    renderDashboardTracks(tracksData.tracks);

    // Load progress
    const progress = await api<{ mastered: number; attempts: number; next?: Concept }>("/progress");
    $("#stat-concepts").textContent = String(progress.mastered);
    $("#stat-topics").textContent = String(progress.mastered); // Simplified

    // Load next concept
    if (progress.next) {
      $("#continue-learning").innerHTML = `
        <div class="choice-card" style="cursor: pointer;" id="next-concept-card">
          <span><strong>${progress.next.title}</strong></span>
          <small>Langkah selanjutmu</small>
        </div>
      `;
      $("#next-concept-card")?.addEventListener("click", () => {
        openRecallProgress(progress.next!);
      });
    } else {
      $("#continue-learning").textContent = "Semua konsep awal sudah dikuasai! Pilih jalur di atas untuk lanjut.";
    }
  } catch (error) {
    showToast(`Gagal memuat dashboard: ${(error as Error).message}`, "error");
  }
}

function renderDashboardTracks(tracks: TrackSummary[]): void {
  const wrap = $("#dashboard-tracks");
  wrap.innerHTML = "";
  tracks.forEach((track) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = `track-card${track.selected ? " is-selected" : ""}${!track.ready ? " locked" : ""}`;
    card.disabled = !track.ready;
    card.innerHTML = `
      <div class="track-head">
        <strong>${track.title}</strong>
        <span class="chip${track.selected ? "" : " locked"}">${track.selected ? "Jalur aktif" : track.ready ? "Buka peta" : "Terkunci"}</span>
      </div>
      <span class="track-sub">${track.subtitle}</span>
      <span class="track-meta">${track.chapters} bab · ${track.topics} topik${track.mastered_topics > 0 ? ` · ${track.mastered_topics} dikuasai` : ""}</span>
      <div class="progress-track"><div class="progress-fill" style="width: ${track.topics > 0 ? Math.round((track.mastered_topics / track.topics) * 100) : 0}%"></div></div>
    `;
    card.addEventListener("click", () => selectTrack(track.id));
    wrap.appendChild(card);
  });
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
      openRecall(detail);
    })
    .catch((error) => {
      showToast(`Gagal memuat konsep: ${error.message}`, "error");
    });
}

function openRecall(detail: ConceptDetail): void {
  activeConcept = detail;
  $("#recall-panel").hidden = false;
  $("#recall-question").textContent = detail.question;
  $("#recall-result").hidden = true;
  $("#recall-error").hidden = true;
  const answer = document.getElementById("recall-answer") as HTMLTextAreaElement | null;
  answer?.focus();
  document.getElementById("recall-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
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
    btn.textContent = item.state === "mastered" ? "Tinjau lagi" : "Latihan recall";
    btn.disabled = !item.ready;
    btn.addEventListener("click", () => openRecall(item));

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

async function refreshTracks(): Promise<void> {
  const data = await api<{ tracks: TrackSummary[] }>(`/tracks`);
  renderTracks(data.tracks);

  const selected = data.tracks.find((t) => t.selected);
  if (selected) {
    activeTrackId = selected.id;
    $("#progress-label").textContent = `${selected.title} · ${selected.mastered_topics}/${selected.topics} topik`;
    const pct = selected.topics > 0 ? Math.round((selected.mastered_topics / selected.topics) * 100) : 0;
    ($("#progress-fill") as HTMLElement).style.width = `${pct}%`;
    await openTrack(selected.id, false);
  } else {
    $("#progress-label").textContent = "Pilih satu jalur untuk mulai";
    ($("#progress-fill") as HTMLElement).style.width = "0%";
  }
  await refreshConcepts();
}

function renderTracks(tracks: TrackSummary[]): void {
  const wrap = $("#track-list");
  wrap.replaceChildren();

  for (const track of tracks) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "track-card" + (track.selected ? " is-selected" : "");
    card.dataset.trackId = track.id;

    const head = document.createElement("span");
    head.className = "track-head";
    const title = document.createElement("strong");
    title.textContent = track.title;
    const badge = document.createElement("span");
    badge.className = "chip" + (track.selected ? "" : " locked");
    badge.textContent = track.selected ? "Jalur aktif" : "Buka peta";
    head.append(title, badge);

    const sub = document.createElement("span");
    sub.className = "track-sub";
    sub.textContent = track.subtitle;

    const meta = document.createElement("span");
    meta.className = "track-meta";
    meta.textContent =
      `${track.chapters} bab · ${track.topics} topik` +
      (track.mastered_topics > 0 ? ` · ${track.mastered_topics} dikuasai` : "");

    card.append(head, sub, meta);
    card.addEventListener("click", () => void selectTrack(track.id));
    wrap.append(card);
  }
}

async function openTrack(trackId: string, scroll = true): Promise<void> {
  const panel = $("#map-panel");
  const list = $("#map-list");
  panel.hidden = false;
  list.innerHTML = '<p class="hint">Memuat peta…</p>';

  try {
    const detail = await api<TrackDetail>(`/tracks/${encodeURIComponent(trackId)}`);
    renderMap(detail);
    if (scroll) {
      panel.scrollIntoView({ behavior: "smooth", block: "start" });
    }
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
  const panel = $("#lesson-panel");
  panel.hidden = false;
  $("#lesson-title").textContent = "Memuat materi…";
  $("#lesson-brief").textContent = "";
  $("#lesson-points").replaceChildren();
  $("#lesson-action").replaceChildren();
  lessonTopicId = topicId;

  try {
    const topic = await api<TopicDetail>(`/tracks/${encodeURIComponent(trackId)}/topics/${encodeURIComponent(topicId)}`);
    renderLesson(topic);
    panel.scrollIntoView({ behavior: "smooth", block: "start" });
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
      topic.state === "mastered" ? "Tinjau recall konsep ini" : "Mulai latihan recall";
    btn.disabled = !topic.concept.ready && topic.state !== "mastered";
    btn.addEventListener("click", () => {
      if (topic.concept) openRecall(topic.concept);
    });
    action.append(btn);

    if (!btn.disabled) {
      const hint = document.createElement("p");
      hint.className = "hint";
      hint.style.marginTop = "8px";
      hint.textContent = "Baca materinya dulu di atas, lalu buktikan dengan jawabanmu sendiri.";
      action.append(hint);
    }
  } else {
    const hint = document.createElement("p");
    hint.className = "hint";
    hint.textContent = "Topik materi — tidak ada latihan bergradasi. Lanjutkan ke topik berikutnya setelah paham.";
    action.append(hint);
  }
}

async function handleRecall(e: SubmitEvent): Promise<void> {
  e.preventDefault();
  if (!activeConcept) return;
  const answerEl = document.getElementById("recall-answer") as HTMLTextAreaElement | null;
  const errorEl = $("#recall-error");
  const answer = answerEl?.value.trim() ?? "";

  try {
    const outcome = await api<AttemptOutcome>(
      `/concepts/${encodeURIComponent(activeConcept.concept.id)}/attempts`,
      { method: "POST", body: JSON.stringify({ answer }) },
    );

    $("#recall-result").hidden = false;
    errorEl.hidden = true;
    $("#recall-score").textContent = outcome.record.passed
      ? `Lolos — skor ${outcome.record.score}/100`
      : `Belum lolos — skor ${outcome.record.score}/100`;
    const stateEl = $("#recall-state");
    stateEl.textContent = STATE_LABELS[outcome.state] ?? outcome.state;
    $("#recall-next").textContent = outcome.next
      ? `Berikutnya: ${outcome.next.title}.`
      : "Jalur awal selesai. Kamu bisa meninjau konsep mana pun.";

    if (answerEl) answerEl.value = "";
    await refreshTracks();
    if (activeTrackId) await openTrack(activeTrackId, false);
    await loadDashboard(); // Update stats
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

  // Topic page
  renderTopics();
  $("#topic-next").addEventListener("click", handleTopicNext);

  // Level page
  $("#level-next").addEventListener("click", handleLevelNext);
  $("#level-back").addEventListener("click", handleLevelBack);

  // Auth page
  $("#login-form").addEventListener("submit", handleLogin);
  $("#register-form").addEventListener("submit", handleRegister);
  $("#auth-toggle").addEventListener("click", () => toggleAuthMode($("#login-form").classList.contains("hidden")));
  $("#auth-back").addEventListener("click", handleAuthBack);

  // Dashboard
  $("#logout-btn").addEventListener("click", logout);

  // Recall
  $("#recall-form").addEventListener("submit", handleRecall);
  $("#recall-again").addEventListener("click", () => {
    const answer = document.getElementById("recall-answer") as HTMLTextAreaElement | null;
    answer?.focus();
  });
  $("#map-back").addEventListener("click", () => {
    $("#map-panel").hidden = true;
    $("#lesson-panel").hidden = true;
    $("#tracks-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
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
      selectedTopics = JSON.parse(savedTopics);
      renderTopics(); // Re-render with selections
      if (savedLevel) {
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

init();