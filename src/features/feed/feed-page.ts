/**
 * Feed + Buku page (`?view=feed`).
 *
 * Ranking is done by the Rust engine (`GET /api/feed`, `GET /api/books`);
 * this page only renders what the engine returns — including its
 * explanations — and records explicit feedback (save/hide) locally for
 * now. When the backend is offline it falls back to a small built-in
 * demo dataset so the page still teaches the idea, clearly labelled.
 * All post/book text goes through `textContent`, never `innerHTML`.
 */

export interface SourceItem {
  title: string;
  url: string;
}

export interface PostItem {
  id: string;
  author: { id: string; name: string; is_new_creator: boolean };
  title: string;
  body: string;
  topics: string[];
  content_type: string;
  published_at_ms: number;
  sources: SourceItem[];
}

export interface Signals {
  relevance: number;
  quality: number;
  freshness: number;
  learning_value: number;
  credibility: number;
  feedback: number;
  penalty: number;
}

export interface Explanation {
  reasons: string[];
  cautions: string[];
  credibility_label: string;
  cold_start: boolean;
}

export interface RankedPostItem {
  post: PostItem;
  score: number;
  adjusted_score: number;
  signals: Signals;
  explanation: Explanation;
}

export interface BookItem {
  id: string;
  title: string;
  author: { id: string; name: string; is_new_creator: boolean };
  description: string;
  topics: string[];
  chapters: number;
  sources: SourceItem[];
  published_at_ms: number;
}

export interface RankedBookItem {
  book: BookItem;
  score: number;
  signals: Signals;
  explanation: Explanation;
}

type ProfileName = 'student' | 'cold' | 'researcher';
type Tab = 'feed' | 'book';

const SAVED_KEY = 'domain.feed.saved';
const HIDDEN_KEY = 'domain.feed.hidden';
const PROGRESS_KEY = 'domain.books.progress';
const TIMEOUT_MS = 4_000;

export async function fetchFeed(profile: ProfileName): Promise<RankedPostItem[]> {
  try {
    const data = await fetchJson(`/api/feed?profile=${profile}&limit=20`);
    const items = (data as { items?: RankedPostItem[] }).items;
    if (Array.isArray(items) && items.length > 0) return items;
    throw new Error('empty feed');
  } catch {
    return fallbackFeed();
  }
}

export async function fetchBooks(profile: ProfileName): Promise<RankedBookItem[]> {
  try {
    const data = await fetchJson(`/api/books?profile=${profile}&limit=20`);
    const items = (data as { items?: RankedBookItem[] }).items;
    if (Array.isArray(items) && items.length > 0) return items;
    throw new Error('empty books');
  } catch {
    return fallbackBooks();
  }
}

async function fetchJson(path: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const configured = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/$/, '') ?? '';
    const response = await fetch(`${configured}${path}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as unknown;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

function signals(partial: Partial<Signals>): Signals {
  return {
    relevance: 0.5, quality: 0.5, freshness: 0.5, learning_value: 0.5,
    credibility: 0.5, feedback: 0.5, penalty: 0,
    ...partial,
  };
}

function fallbackPost(
  id: string, authorName: string, title: string, body: string,
  topics: string[], sources: number,
): RankedPostItem {
  return {
    post: {
      id, author: { id, name: authorName, is_new_creator: false },
      title, body, topics, content_type: 'article',
      published_at_ms: Date.now() - 86_400_000,
      sources: Array.from({ length: sources }, (_, i) => ({
        title: `Referensi ${i + 1}`, url: `https://example.org/ref-${i + 1}`,
      })),
    },
    score: 0.8, adjusted_score: 0.8,
    signals: signals({ relevance: 0.9, quality: 0.9, learning_value: 0.9, credibility: 0.85 }),
    explanation: {
      reasons: ['Contoh offline: konten relevan, jelas, dan ada sumbernya'],
      cautions: [], credibility_label: 'high', cold_start: false,
    },
  };
}

/** Offline demo order already reflects the engine's philosophy:
 *  relevant & useful first, viral-but-shallow last. */
export function fallbackFeed(): RankedPostItem[] {
  return [
    fallbackPost('relevant-quiet-rust', 'Budi', 'Ownership di Rust tanpa pusing',
      'Pola ownership yang benar, dengan contoh kecil yang bisa langsung dipraktikkan.', ['rust'], 2),
    fallbackPost('old-evergreen', 'Sari', 'Cara membaca paper riset dengan cepat',
      'Panduan klasik yang tetap berguna bertahun-tahun setelah diterbitkan.', ['study'], 3),
    fallbackPost('new-creator-gem', 'Dewi (baru)', 'Fotosintesis dengan analogi dapur',
      'Penulis baru, penjelasan jernih, dan sumber yang bisa dicek.', ['biology'], 2),
    fallbackPost('viral-shallow', 'Viral Vibes', 'KAMU WAJIB TAU!!!',
      'Judul heboh, isi tipis, tanpa sumber. Banyak suka ≠ banyak manfaat.', ['rust'], 0),
  ].map((item, i) => ({
    ...item,
    score: 0.85 - i * 0.15,
    adjusted_score: 0.85 - i * 0.15,
    explanation: i === 3
      ? { ...item.explanation, reasons: [], cautions: ['Contoh offline: klaim tanpa sumber — cek sendiri'], credibility_label: 'low' }
      : item.explanation,
  }));
}

export function fallbackBooks(): RankedBookItem[] {
  const make = (id: string, title: string, authorName: string, description: string, topics: string[], chapters: number): RankedBookItem => ({
    book: {
      id, title, author: { id, name: authorName, is_new_creator: false },
      description, topics, chapters, sources: [{ title: 'Referensi', url: 'https://example.org' }],
      published_at_ms: Date.now() - 86_400_000 * 30,
    },
    score: 0.85,
    signals: signals({ relevance: 0.9, quality: 0.9, learning_value: 0.95, credibility: 0.85 }),
    explanation: { reasons: ['Nilai belajar tinggi', 'Ada sumber yang bisa dicek'], cautions: [], credibility_label: 'high', cold_start: false },
  });
  return [
    make('book-rust', 'Belajar Rust dari Nol', 'Budi', 'Bab per bab dari nol sampai bisa membangun aplikasi kecil.', ['rust'], 24),
    make('book-study', 'Cara Belajar yang Melekat', 'Sari', 'Teknik belajar yang terbukti, ditulis sederhana.', ['study'], 12),
  ];
}

// --- local feedback storage (saved / hidden / reading progress) ---

function readList(key: string): string[] {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function writeList(key: string, values: string[]): void {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(values));
  } catch {
    /* storage unavailable (private mode): feedback just won't persist */
  }
}

function readProgress(): Record<string, number> {
  try {
    const raw = globalThis.localStorage?.getItem(PROGRESS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

// --- page ---

export function mountFeedPage(root: HTMLElement): void {
  root.replaceChildren();
  let tab: Tab = 'feed';
  let profile: ProfileName = 'student';
  let posts: RankedPostItem[] = [];
  let books: RankedBookItem[] = [];
  let saved = new Set(readList(SAVED_KEY));
  const hidden = new Set(readList(HIDDEN_KEY));
  const progress = readProgress();

  const shell = el('div', 'feed-shell');
  const header = el('header', 'feed-header');
  const back = document.createElement('a');
  back.className = 'feed-back';
  back.textContent = '← Ke Editor Kode';
  back.href = '?view=editor';
  const titleWrap = el('div');
  titleWrap.append(
    el('h1', 'feed-title', 'Feed & Buku'),
    el('p', 'feed-subtitle', 'Materi dipilih sesuai level dan minatmu. Informasi berguna > belajar > penemuan sehat — suka yang viral tidak membuat konten jadi berkualitas.'),
  );
  const profileLabel = el('label', 'feed-profile-label', 'Level saya: ');
  const profileSelect = document.createElement('select');
  profileSelect.className = 'feed-profile-select';
  profileSelect.setAttribute('aria-label', 'Jenis pembaca');
  for (const [value, label] of [['cold', 'Pemula (baru mulai)'], ['student', 'Pelajar'], ['researcher', 'Lanjutan (peneliti)']] as Array<[ProfileName, string]>) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    profileSelect.append(option);
  }
  profileSelect.value = profile;
  profileLabel.append(profileSelect);
  header.append(back, titleWrap, profileLabel);

  const tabs = el('div', 'feed-tabs');
  tabs.setAttribute('role', 'tablist');
  const feedTab = tabButton('Feed', () => setTab('feed'));
  const bookTab = tabButton('Buku', () => setTab('book'));
  tabs.append(feedTab, bookTab);

  const status = el('p', 'feed-status', 'Memuat…');
  const list = el('section', 'feed-list');
  shell.append(header, tabs, status, list);
  root.append(shell);

  function tabButton(label: string, onClick: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button button--quiet';
    button.textContent = label;
    button.setAttribute('role', 'tab');
    button.addEventListener('click', onClick);
    return button;
  }

  function setTab(next: Tab): void {
    tab = next;
    feedTab.dataset.active = String(tab === 'feed');
    bookTab.dataset.active = String(tab === 'book');
    renderList();
  }

  async function reload(): Promise<void> {
    status.textContent = 'Memuat…';
    [posts, books] = await Promise.all([fetchFeed(profile), fetchBooks(profile)]);
    status.textContent = posts.length === 0
      ? 'Belum ada konten.'
      : `${posts.length} konten diurutkan mesin Rust berdasarkan relevansi, kualitas, dan nilai belajar — bukan jumlah suka.`;
    renderList();
  }

  function renderList(): void {
    list.replaceChildren();
    if (tab === 'feed') {
      const visible = posts.filter((p) => !hidden.has(p.post.id));
      if (visible.length === 0) list.append(el('p', 'feed-empty', 'Semua konten disembunyikan. Bagus — kamu yang pegang kendali.'));
      for (const item of visible) list.append(postCard(item));
    } else {
      for (const item of books) list.append(bookCard(item));
    }
  }

  function postCard(item: RankedPostItem): HTMLElement {
    const { post } = item;
    const card = el('article', 'feed-card');
    const top = el('div', 'feed-card-top');
    top.append(
      el('span', 'feed-author', post.author.name),
      el('span', 'feed-date', formatDate(post.published_at_ms)),
      credibilityChip(item.explanation.credibility_label),
    );
    card.append(top, el('h2', 'feed-card-title', post.title), el('p', 'feed-card-body', post.body));

    const chips = el('div', 'feed-chips');
    for (const topic of post.topics) chips.append(el('span', 'feed-chip', `#${topic}`));
    card.append(chips);

    if (item.explanation.reasons.length > 0) {
      const reasons = el('ul', 'feed-reasons');
      for (const reason of item.explanation.reasons) reasons.append(el('li', undefined, `✓ ${reason}`));
      card.append(reasons);
    }
    for (const caution of item.explanation.cautions) {
      card.append(el('p', 'feed-caution', `⚠ ${caution}`));
    }

    const sourceRow = el('div', 'feed-sources');
    for (const source of post.sources) {
      if (!source.url.startsWith('https://')) continue;
      const link = document.createElement('a');
      link.href = source.url;
      link.target = '_blank';
      link.rel = 'noreferrer noopener';
      link.textContent = `Sumber: ${source.title}`;
      sourceRow.append(link);
    }
    if (sourceRow.childNodes.length > 0) card.append(sourceRow);

    const actions = el('div', 'feed-actions');
    const saveButton = document.createElement('button');
    saveButton.type = 'button';
    saveButton.className = 'button button--quiet';
    const refreshSave = (): void => {
      saveButton.textContent = saved.has(post.id) ? '★ Tersimpan' : 'Simpan';
    };
    refreshSave();
    saveButton.addEventListener('click', () => {
      if (saved.has(post.id)) saved.delete(post.id); else saved.add(post.id);
      writeList(SAVED_KEY, [...saved]);
      refreshSave();
    });
    const hideButton = document.createElement('button');
    hideButton.type = 'button';
    hideButton.className = 'button button--quiet';
    hideButton.textContent = 'Tidak tertarik';
    hideButton.addEventListener('click', () => {
      hidden.add(post.id);
      writeList(HIDDEN_KEY, [...hidden]);
      renderList();
    });
    const score = el('span', 'feed-score', `Skor informasi ${Math.round(item.score * 100)}%`);
    actions.append(score, saveButton, hideButton);
    card.append(actions);
    return card;
  }

  function bookCard(item: RankedBookItem): HTMLElement {
    const { book } = item;
    const card = el('article', 'feed-card');
    const percent = Math.min(1, Math.max(0, progress[book.id] ?? 0));
    card.append(
      el('h2', 'feed-card-title', book.title),
      el('p', 'feed-card-body', book.description),
      el('p', 'feed-meta', `${book.author.name} • ${book.chapters} bab • Nilai belajar ${Math.round(item.signals.learning_value * 100)}%`),
    );
    const chips = el('div', 'feed-chips');
    for (const topic of book.topics) chips.append(el('span', 'feed-chip', `#${topic}`));
    card.append(chips);

    const barOuter = el('div', 'feed-progress');
    const bar = el('div', 'feed-progress-bar');
    bar.style.width = `${Math.round(percent * 100)}%`;
    barOuter.append(bar);
    const label = el('span', 'feed-meta', `Progres baca: ${Math.round(percent * 100)}%`);
    const readButton = document.createElement('button');
    readButton.type = 'button';
    readButton.className = 'button button--primary';
    readButton.textContent = percent >= 1 ? 'Selesai dibaca ✓' : 'Baca bab berikutnya (+10%)';
    readButton.disabled = percent >= 1;
    readButton.addEventListener('click', () => {
      progress[book.id] = Math.min(1, (progress[book.id] ?? 0) + 0.1);
      try {
        globalThis.localStorage?.setItem(PROGRESS_KEY, JSON.stringify(progress));
      } catch { /* ignore */ }
      renderList();
    });
    card.append(barOuter, label, readButton);
    return card;
  }

  profileSelect.addEventListener('change', () => {
    profile = profileSelect.value as ProfileName;
    void reload();
  });

  setTab('feed');
  void reload();
}

function credibilityChip(label: string): HTMLElement {
  const text = label === 'high' ? 'Sumber: kuat' : label === 'low' ? 'Sumber: lemah' : 'Sumber: sedang';
  return el('span', `feed-chip feed-chip--${label}`, text);
}

function formatDate(ms: number): string {
  try {
    return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(ms));
  } catch {
    return '';
  }
}

function el(tag: string, className?: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
