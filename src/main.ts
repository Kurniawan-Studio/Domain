const USER_ID = "local-user";
const API = "/api/v1";

interface Concept {
  id: string;
  title: string;
  objective: string;
  prerequisites: string[];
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

function openRecall(detail: ConceptDetail): void {
  activeConcept = detail;
  $("recall-panel").hidden = false;
  $("recall-question").textContent = detail.question;
  $("recall-result").hidden = true;
  $("recall-error").hidden = true;
  const answer = document.getElementById("recall-answer") as HTMLTextAreaElement | null;
  answer?.focus();
}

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
      : `Terkunci — selesaikan ${item.concept.prerequisites.join(", ")} dulu`;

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
  $("progress-label").textContent = `${mastered}/${allItems.length} konsep dikuasai`;
  const pct = allItems.length > 0 ? Math.round((mastered / allItems.length) * 100) : 0;
  ($("progress-fill") as HTMLElement).style.width = `${pct}%`;
}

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
    await refreshConcepts();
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

  void checkHealth();
  refreshConcepts().catch((error: unknown) => {
    $("concept-list").innerHTML = "";
    const li = document.createElement("li");
    li.className = "hint";
    li.textContent = `Gagal memuat konsep: ${(error as Error).message}`;
    $("concept-list").append(li);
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
