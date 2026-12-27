const USER_ID = "local-user";
const API = "/api/v1";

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

const STATE_LABELS: Record<string, string> = {
  not_started: "Belum dimulai",
  introduced: "Sudah dikenalkan",
  practicing: "Sedang berlatih",
  tentative: "Pemahaman sementara",
  mastered: "Menguasai",
  needs_review: "Perlu ditinjau ulang",
};

function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} not found`);
  return el;
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) detail = body.error;
    } catch {
      /* keep the status text */
    }
    throw new Error(detail);
  }
  return (await res.json()) as T;
}

let activeConcept: ConceptDetail | null = null;
let activeTrackId: string | null = null;
let lessonTopicId: string | null = null;

// ---------- Recall panel (existing flow) ----------

function openRecall(detail: ConceptDetail): void {
  activeConcept = detail;
  $("recall-panel").hidden = false;
  $("recall-question").textContent = detail.question;
  $("recall-result").hidden = true;
  $("recall-error").hidden = true;
  const answer = document.getElementById("recall-answer") as HTMLTextAreaElement | null;
  answer?.focus();
  document.getElementById("recall-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---------- Concepts / steps ----------

function renderConcepts(allItems: ConceptDetail[]): void {
  const list = $("concept-list");
  list.replaceChildren();

  // Show only mastered concepts + the single next ready step.
  // Everything else stays hidden until its turn (no dumping all material).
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
  $("step-label").textContent = `${mastered}/${allItems.length} konsep dikuasai`;
}

async function refreshConcepts(): Promise<void> {
  const data = await api<{ concepts: ConceptDetail[] }>(
    `/concepts?user=${encodeURIComponent(USER_ID)}`,
  );
  renderConcepts(data.concepts);
  if (activeConcept) {
    const fresh = data.concepts.find((c) => c.concept.id === activeConcept?.concept.id);
    if (fresh) activeConcept = fresh;
  }
}

// ---------- Tracks picker ----------

async function refreshTracks(): Promise<void> {
  const data = await api<{ tracks: TrackSummary[] }>(
    `/tracks?user=${encodeURIComponent(USER_ID)}`,
  );
  renderTracks(data.tracks);

  const selected = data.tracks.find((t) => t.selected);
  if (selected) {
    activeTrackId = selected.id;
    $("progress-label").textContent = `${selected.title} · ${selected.mastered_topics}/${selected.topics} topik`;
    const pct = selected.topics > 0 ? Math.round((selected.mastered_topics / selected.topics) * 100) : 0;
    ($("progress-fill") as HTMLElement).style.width = `${pct}%`;
    void openTrack(selected.id, false);
  } else {
    $("progress-label").textContent = "Pilih satu jalur untuk mulai";
    ($("progress-fill") as HTMLElement).style.width = "0%";
  }
  await refreshConcepts();
}

function renderTracks(tracks: TrackSummary[]): void {
  const wrap = $("track-list");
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

async function selectTrack(trackId: string): Promise<void> {
  try {
    await api(`/tracks/${encodeURIComponent(trackId)}/select?user=${encodeURIComponent(USER_ID)}`, {
      method: "POST",
      body: JSON.stringify({ track: trackId }),
    });
  } catch (error) {
    showNotice(`Gagal membuka jalur: ${(error as Error).message}`);
    return;
  }
  activeTrackId = trackId;
  activeConcept = null;
  $("recall-panel").hidden = true;
  $("lesson-panel").hidden = true;
  lessonTopicId = null;
  await refreshTracks();
  document.getElementById("map-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---------- Mind map ----------

async function openTrack(trackId: string, scroll = true): Promise<void> {
  const panel = $("map-panel");
  const list = $("map-list");
  panel.hidden = false;
  list.innerHTML = '<p class="hint">Memuat peta…</p>';

  try {
    const detail = await api<TrackDetail>(
      `/tracks/${encodeURIComponent(trackId)}?user=${encodeURIComponent(USER_ID)}`,
    );
    renderMap(detail);
    if (scroll) {
      panel.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  } catch (error) {
    list.textContent = `Gagal memuat peta: ${(error as Error).message}`;
  }
}

function renderMap(detail: TrackDetail): void {
  const list = $("map-list");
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
    // Progressive disclosure: show only ready topics + mastered ones.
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

// ---------- Lesson (material on demand) ----------

async function openLesson(trackId: string, topicId: string): Promise<void> {
  const panel = $("lesson-panel");
  panel.hidden = false;
  $("lesson-title").textContent = "Memuat materi…";
  $("lesson-brief").textContent = "";
  $("lesson-points").replaceChildren();
  $("lesson-action").replaceChildren();
  lessonTopicId = topicId;

  try {
    const topic = await api<TopicDetail>(
      `/tracks/${encodeURIComponent(trackId)}/topics/${encodeURIComponent(topicId)}?user=${encodeURIComponent(USER_ID)}`,
    );
    renderLesson(topic);
    panel.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    $("lesson-title").textContent = "Materi terkunci";
    $("lesson-brief").textContent = `Topik ini belum terbuka: ${(error as Error).message}`;
  }
}

function renderLesson(topic: TopicDetail): void {
  $("lesson-title").textContent = topic.title;
  $("lesson-chapter").textContent = `Bab ${topic.chapter_number} · ${topic.chapter_title}`;
  $("lesson-brief").textContent = topic.brief;

  const points = $("lesson-points");
  points.replaceChildren();
  for (const point of topic.points) {
    const li = document.createElement("li");
    li.textContent = point;
    points.append(li);
  }

  const action = $("lesson-action");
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

// ---------- Survey (existing) ----------

function handleSurvey(): void {
  const topics = Array.from(
    document.querySelectorAll<HTMLInputElement>('input[name="survey-topic"]:checked'),
  ).map((el) => el.value);
  const level = document.querySelector<HTMLInputElement>('input[name="survey-level"]:checked')?.value;
  const errorEl = $("survey-error");
  const resultEl = $("survey-result");

  if (topics.length === 0 || !level) {
    errorEl.hidden = false;
    errorEl.textContent = "Pilih minimal satu topik dan satu tingkat dulu ya.";
    resultEl.textContent = "";
    return;
  }

  errorEl.hidden = true;
  const firstTopic = topics[0];
  const goalText = `${level} — fokus: ${topics.join(", ")}`;
  resultEl.textContent = `Tersimpan. Jalurmu dimulai dari: ${firstTopic} (${level}). Lengkapi tujuan di bawah lalu mulai langkah pertamamu.`;

  const input = document.getElementById("goal-input") as HTMLInputElement | null;
  if (input) input.value = goalText;

  document
    .querySelectorAll<HTMLInputElement>('input[name="survey-topic"], input[name="survey-level"]')
    .forEach((el) => {
      el.disabled = true;
    });
  ($("survey-submit") as HTMLButtonElement).disabled = true;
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

// ---------- Health / notices ----------

async function checkHealth(): Promise<void> {
  // Silent by design: health only surfaces when something is actually wrong.
  try {
    const health = await api<{ status: string }>("/health");
    if (health.status !== "ok") {
      showNotice("Server sedang bermasalah. Coba muat ulang sebentar lagi.");
    }
  } catch {
    showNotice("Tidak bisa terhubung ke server. Periksa koneksimu, lalu muat ulang halaman.");
  }
}

function showNotice(message: string): void {
  const list = $("concept-list");
  list.replaceChildren();
  const li = document.createElement("li");
  li.className = "hint";
  li.setAttribute("role", "alert");
  li.textContent = message;
  list.append(li);
}

// ---------- Goal / recall submit ----------

async function handleGoal(event: SubmitEvent): Promise<void> {
  event.preventDefault();
  const input = document.getElementById("goal-input") as HTMLInputElement | null;
  const message = $("goal-message");
  const objective = input?.value.trim() ?? "";
  try {
    const outcome = await api<{ objective: string; next: Concept | null }>(
      `/goal?user=${encodeURIComponent(USER_ID)}`,
      { method: "POST", body: JSON.stringify({ objective }) },
    );
    message.textContent = outcome.next
      ? `Tujuan tersimpan. Mulai dari konsep: ${outcome.next.title}.`
      : "Tujuan tersimpan. Semua konsep awal sudah dikuasai.";
  } catch (error) {
    message.textContent = `Gagal menyimpan tujuan: ${(error as Error).message}`;
  }
}

async function handleRecall(event: SubmitEvent): Promise<void> {
  event.preventDefault();
  if (!activeConcept) return;
  const answerEl = document.getElementById("recall-answer") as HTMLTextAreaElement | null;
  const errorEl = $("recall-error");
  const answer = answerEl?.value.trim() ?? "";

  try {
    const outcome = await api<AttemptOutcome>(
      `/concepts/${encodeURIComponent(activeConcept.concept.id)}/attempts?user=${encodeURIComponent(USER_ID)}`,
      { method: "POST", body: JSON.stringify({ answer }) },
    );

    $("recall-result").hidden = false;
    errorEl.hidden = true;
    $("recall-score").textContent = outcome.record.passed
      ? `Lolos — skor ${outcome.record.score}/100`
      : `Belum lolos — skor ${outcome.record.score}/100`;
    const stateEl = $("recall-state");
    stateEl.textContent = STATE_LABELS[outcome.state] ?? outcome.state;
    $("recall-next").textContent = outcome.next
      ? `Berikutnya: ${outcome.next.title}.`
      : "Jalur awal selesai. Kamu bisa meninjau konsep mana pun.";

    if (answerEl) answerEl.value = "";
    await refreshTracks();
    if (activeTrackId) await openTrack(activeTrackId, false);
  } catch (error) {
    errorEl.hidden = false;
    errorEl.textContent = (error as Error).message;
  }
}

function init(): void {
  initReveal();
  $("survey-submit").addEventListener("click", handleSurvey);
  $("goal-form").addEventListener("submit", (e) => void handleGoal(e as SubmitEvent));
  $("recall-form").addEventListener("submit", (e) => void handleRecall(e as SubmitEvent));
  $("recall-again").addEventListener("click", () => {
    const answer = document.getElementById("recall-answer") as HTMLTextAreaElement | null;
    answer?.focus();
  });
  $("map-back").addEventListener("click", () => {
    $("map-panel").hidden = true;
    $("lesson-panel").hidden = true;
    document.getElementById("tracks-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  void checkHealth();
  refreshTracks().catch((error: unknown) => {
    showNotice(`Gagal memuat jalur: ${(error as Error).message}`);
  });
}

init();

// PWA: cache the app shell so Domain installs to the home screen and opens
// instantly on the phone. API traffic is excluded in sw.js.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* offline support is a progressive enhancement, not a requirement */
    });
  });
}
