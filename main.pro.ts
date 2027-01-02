// ============================================================================
// DOMAIN — PROFESSIONAL FRONTEND APPLICATION
// ============================================================================

// Type definitions
interface User {
  id: string;
  name: string;
  email: string;
  level: Level;
  topics: TopicId[];
  code_learning: boolean;
  created_at: string;
}

type Level = 'beginner' | 'basic' | 'intermediate' | 'advanced';

type TopicId =
  | 'web-fund-browser' | 'web-fund-html' | 'web-fund-css' | 'web-fund-js' | 'web-fund-ts' | 'web-fund-git'
  | 'web-fe-react' | 'web-fe-tailwind' | 'web-fe-a11y' | 'web-fe-state' | 'web-fe-vitals' | 'web-fe-pwa'
  | 'web-be-runtime' | 'web-be-api' | 'web-be-auth' | 'web-be-realtime' | 'web-be-micro'
  | 'web-db-sql' | 'web-db-nosql' | 'web-db-cache' | 'web-db-orm' | 'web-db-scale'
  | 'web-ops-linux' | 'web-ops-docker' | 'web-ops-cicd' | 'web-ops-cloud' | 'web-ops-nginx' | 'web-ops-observe'
  | 'web-sec-owasp' | 'web-sec-prevent' | 'web-sec-tls' | 'web-sec-unit' | 'web-sec-e2e'
  | 'web-arch-distributed' | 'web-arch-lb' | 'web-arch-caching' | 'web-arch-ha' | 'web-arch-event'
  | 'web-ai-llm' | 'web-ai-rag' | 'web-ai-agents' | 'web-ai-edge'
  | 'fe-core-browser' | 'fe-core-html' | 'fe-core-css' | 'fe-core-js' | 'fe-core-ts'
  | 'fe-style-tailwind' | 'fe-style-responsive' | 'fe-style-tokens' | 'fe-style-headless' | 'fe-style-motion'
  | 'fe-fw-react' | 'fe-fw-state' | 'fe-fw-data' | 'fe-fw-routing' | 'fe-fw-micro'
  | 'fe-perf-vitals' | 'fe-perf-split' | 'fe-perf-bundle' | 'fe-perf-memory' | 'fe-perf-assets'
  | 'fe-a11y-wcag' | 'fe-a11y-aria' | 'fe-a11y-keyboard' | 'fe-a11y-i18n' | 'fe-a11y-compat'
  | 'fe-test-unit' | 'fe-test-e2e' | 'fe-test-visual' | 'fe-test-quality' | 'fe-test-cicd'
  | 'fe-sec-xss' | 'fe-sec-csrf' | 'fe-sec-csp' | 'fe-sec-token' | 'fe-sec-supply'
  | 'fe-mod-pwa' | 'fe-mod-realtime' | 'fe-mod-wasm' | 'fe-mod-canvas' | 'fe-mod-ai'
  | 'be-internet-cara-kerja' | 'be-dns' | 'be-http-https' | 'be-browser-client-server' | 'be-tcpip-udp' | 'be-ip-ports'
  | 'be-terminal-linux' | 'be-terminal-commands' | 'be-process-management' | 'be-file-permissions' | 'be-ssh' | 'be-package-managers'
  | 'be-git-basics' | 'be-github-gitlab' | 'be-pr-code-review' | 'be-git-workflows' | 'be-merge-rebase'
  | 'be-lang-node' | 'be-lang-python' | 'be-lang-go' | 'be-lang-rust' | 'be-lang-csharp' | 'be-lang-others'
  | 'be-sql-postgres' | 'be-sql-mysql' | 'be-sql-queries' | 'be-sql-indexes' | 'be-sql-acid' | 'be-sql-normalization' | 'be-sql-migrations'
  | 'be-nosql-redis' | 'be-nosql-mongodb' | 'be-nosql-stores' | 'be-cache-strategies' | 'be-elasticsearch'
  | 'be-api-rest' | 'be-api-graphql' | 'be-api-grpc' | 'be-api-websockets' | 'be-api-webhooks' | 'be-api-design'
  | 'be-auth-jwt-session' | 'be-auth-oauth' | 'be-auth-hashing' | 'be-auth-owasp' | 'be-auth-web-attacks' | 'be-auth-rate-limit' | 'be-auth-tls'
  | 'be-test-unit' | 'be-test-integration' | 'be-test-e2e' | 'be-test-tdd' | 'be-test-quality'
  | 'be-docker' | 'be-docker-multistage' | 'be-docker-compose' | 'be-cicd' | 'be-artifact-registries'
  | 'be-arch-monolith-micro' | 'be-arch-brokers' | 'be-arch-event-driven' | 'be-arch-load-balancing' | 'be-arch-reverse-proxy' | 'be-arch-api-gateway' | 'be-arch-patterns'
  | 'be-cloud-providers' | 'be-cloud-kubernetes' | 'be-cloud-iac' | 'be-cloud-serverless' | 'be-cloud-cdn-edge'
  | 'be-observability-logging' | 'be-observability-tracing' | 'be-scaling-strategies' | 'be-database-scaling' | 'be-ha-ft' | 'be-chaos'
  | 'ai-python' | 'ai-rust-ts-tooling' | 'ai-linear-algebra' | 'ai-calculus' | 'ai-probability'
  | 'ai-pandas-polars' | 'ai-sql-nosql' | 'ai-data-cleaning' | 'ai-feature-engineering' | 'ai-data-pipelines'
  | 'ai-sklearn' | 'ai-pytorch-tf' | 'ai-neural-networks' | 'ai-cnn-rnn' | 'ai-transformers'
  | 'ai-llms-prompting' | 'ai-tokenization' | 'ai-structured-outputs' | 'ai-function-calling' | 'ai-llm-apis'
  | 'ai-embedding-models' | 'ai-vector-dbs' | 'ai-chunking' | 'ai-similarity-search' | 'ai-vector-indexing'
  | 'ai-rag-naive-advanced' | 'ai-hybrid-search' | 'ai-reranking' | 'ai-graphrag' | 'ai-citation-grounding' | 'ai-query-rewriting'
  | 'ai-agent-frameworks' | 'ai-agentic-patterns' | 'ai-tool-use' | 'ai-agent-memory' | 'ai-mcp' | 'ai-multi-agent'
  | 'ai-peft-lora' | 'ai-alignment' | 'ai-quantization' | 'ai-inference-engines' | 'ai-datasets-ft'
  | 'ai-backend-frameworks' | 'ai-streaming' | 'ai-async-queues' | 'ai-rate-limiting-token' | 'ai-llm-caching' | 'ai-concurrency'
  | 'ai-llm-judge' | 'ai-hallucination' | 'ai-guardrails' | 'ai-prompt-injection' | 'ai-red-teaming' | 'ai-bias-auditing'
  | 'ai-containerization' | 'ai-gpu-cloud' | 'ai-llm-observability' | 'ai-cost-latency' | 'ai-model-registries' | 'ai-drift-monitoring';

type TopicId = string;

interface TrackDef {
  id: string;
  title: string;
  subtitle: string;
  core_chapters: number;
  icon: string;
  color: string;
  total_topics: number;
  core_topics: number;
  expert_topics: number;
  chapters: ChapterDef[];
}

interface ChapterDef {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  phase: 'core' | 'expert';
  phase_label: string;
  guide: string;
  sources: [string, string][];
  topics: TopicDef[];
}

interface TopicDef {
  id: string;
  title: string;
  detail: string;
  points: string[];
  brief: string;
  systems_thinking: string;
  trade_offs: string[];
  feynman_question: string;
  feynman_key_concepts: string[];
  prerequisites: string[];
  code_required: boolean;
  code_exercise: string;
  code_hints: string[];
  code_acceptance: string[];
  primary_sources: [string, string][];
  estimated_minutes: number;
  difficulty: 1 | 2 | 3;
  tags: string[];
}

type Level = 'beginner' | 'basic' | 'intermediate' | 'advanced';

interface ProgressSummary {
  mastered: number;
  attempts: number;
  total_topics: number;
  completed_topics: number;
  core_topics: number;
  core_completed: number;
  expert_completed: number;
  job_ready: boolean;
  code_learning: boolean;
  track: TopicId | null;
  next: NextTopicStep | null;
  next_topic: NextTopicStep | null;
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
  concept_id: string;
  action: 'material' | 'recall' | 'code';
  code_required: boolean;
  code_passed: boolean;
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

interface ConceptDetail {
  concept: Concept;
  question: string;
  state: KnowledgeState;
  attempts: number;
  passes: number;
  best_score: number;
  ready: boolean;
  material_viewed: boolean;
  code_required: boolean;
  code_available: boolean;
  code_passed: boolean;
  code_best_score: number;
  code_exercise: string | null;
  code_attempts: number;
  next: NextTopicStep | null;
}

interface TrackDetail {
  track: TrackSummary;
  chapters: ChapterSummary[];
  topics: TopicSummary[];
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
  state: KnowledgeState;
  attempts: number;
  code_available: boolean;
  code_required: boolean;
  code_passed: boolean;
  code_best_score: number;
  code_attempts: number;
}

type KnowledgeState =
  | 'not_started'
  | 'introduced'
  | 'practicing'
  | 'tentative'
  | 'mastered'
  | 'needs_review';

interface TopicDetail {
  id: string;
  title: string;
  detail: string;
  brief: string;
  points: string[];
  chapter_id: string;
  chapter_number: number;
  phase: string;
  phase_label: string;
  material_viewed: boolean;
  code_required: boolean;
  code_available: boolean;
  code_passed: boolean;
  code_best_score: number;
  code_exercise: string | null;
  concept: ConceptDetail | null;
  code_available: boolean;
  code_required: boolean;
}

interface Concept {
  id: string;
  title: string;
  objective: string;
  prerequisites: string[];
  track: string;
  topic: string | null;
}

interface DueReview {
  concept: Concept;
  state: KnowledgeState;
  overdue_days: number;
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
  activity: DayActivity[];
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

interface DayActivity {
  date: string;
  attempts: number;
  passed: number;
}

interface AiInsight {
  headline: string;
  summary: string;
  readiness_score: number;
  next_action: {
    type: 'review' | 'practice' | 'learn';
    label: string;
    detail: string;
    concept_id?: string;
  };
  recommendations: {
    priority: 'tinggi' | 'sedang' | 'rendah';
    title: string;
    detail: string;
  }[];
  seven_day_plan: {
    day: number;
    theme: string;
    activity: string;
    focus: string;
    minutes: number;
  }[];
}

interface AiGrade {
  authority: 'formative-only';
  mastery_authority: 'rust-core';
  score: number;
  breakdown: Record<string, number>;
  weights: Record<string, number>;
  feedback: string;
  suggestions: string[];
}

interface AiPlan {
  authority: 'formative-only';
  headline: string;
  seven_day_plan: {
    day: number;
    theme: string;
    activity: string;
    focus: string;
    minutes: number;
  }[];
  next_action: {
    type: 'review' | 'practice' | 'learn';
    label: string;
    detail: string;
    concept_id?: string;
  };
}

interface PlatformOverview {
  users_total: number;
  users_active_24h: number;
  users_active_7d: number;
  assessments_started: number;
  assessments_completed: number;
  avg_level: string;
  distribution: Record<string, number>;
}

interface PlatformUser {
  id: string;
  email: string;
  name: string;
  level: Level;
  topics: TopicId[];
  code_learning: boolean;
  created_at: string;
  last_login_at: string | null;
  stats: {
    mastered: number;
    attempts: number;
    streak: number;
  };
}

const API_BASE = '/api/v1';

const STORAGE_KEYS = {
  user: 'domain_user',
  accessToken: 'domain_access_token',
  refreshToken: 'domain_refresh_token',
  theme: 'domain_theme',
  readingSize: 'domain_reading_size',
  readingTheme: 'domain_reading_theme',
  assessment: 'domain_assessment',
} as const;

const READING_THEMES = ['comfort', 'light', 'dark'] as const;
type ReadingTheme = typeof READING_THEMES[number];
const READING_SIZES = [15, 16, 17, 18, 19, 20, 21, 22] as const;
const READING_SIZE_MIN = 15;
const READING_SIZE_MAX = 22;
const READING_SIZE_DEFAULT = 17;

const READING_THEME_LABEL: Record<ReadingTheme, string> = {
  comfort: 'Nyaman',
  light: 'Terang',
  dark: 'Gelap',
};

const READING_THEME_ORDER: ReadingTheme[] = ['comfort', 'light', 'dark'];

const LEVEL_LABELS: Record<Level, string> = {
  beginner: 'Pemula',
  basic: 'Dasar',
  intermediate: 'Menengah',
  advanced: 'Lanjutan',
};

const LEVEL_ORDER: Level[] = ['beginner', 'basic', 'intermediate', 'advanced'];

const STATE_LABELS: Record<KnowledgeState, string> = {
  not_started: 'Belum dimulai',
  introduced: 'Diperkenalkan',
  practicing: 'Berlatih',
  tentative: 'Tentatif',
  mastered: 'Menguasai',
  needs_review: 'Perlu ditinjau',
};

const TOPICS: TopicDef[] = [
  // Web track topics would be loaded from catalog
];

// ============================================================================
// API CLIENT
// ============================================================================

class ApiClient {
  private baseUrl: string;
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private refreshPromise: Promise<string> | null = null;

  constructor(baseUrl: string = API_BASE) {
    this.baseUrl = baseUrl;
  }

  setTokens(access: string | null, refresh: string | null) {
    this.accessToken = access;
    this.refreshToken = refresh;
  }

  async request<T>(
    path: string,
    options: RequestInit = {}
  ): Promise<T> {
    const headers = new Headers(options.headers);
    headers.set('Content-Type', 'application/json');
    headers.set('Accept', 'application/json');

    if (this.accessToken) {
      headers.set('Authorization', `Bearer ${this.accessToken}`);
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers,
      credentials: 'include',
    });

    if (response.status === 401 && this.refreshToken && !path.includes('/auth/refresh')) {
      const refreshed = await this.refreshAccessToken();
      if (refreshed) {
        return this.request(path, options);
      }
    }

    if (!response.ok) {
      let error: any;
      try {
        error = await response.json();
      } catch {
        error = { message: `HTTP ${response.status}` };
      }
      throw new Error(error?.message || `HTTP ${response.status}`);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return response.json();
  }

  private async refreshAccessToken(): Promise<boolean> {
    if (this.refreshPromise) return this.refreshPromise;

    this.refreshPromise = (async () => {
      try {
        const response = await fetch(`${this.baseUrl}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: this.refreshToken }),
          credentials: 'include',
        });

        if (!response.ok) throw new Error('Refresh failed');

        const data = await response.json();
        this.accessToken = data.access_token;
        this.refreshToken = data.refresh_token;
        this.saveTokens();
        return true;
      } catch {
        this.clearAuth();
        return false;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  private saveTokens() {
    if (this.accessToken) localStorage.setItem(STORAGE_KEYS.accessToken, this.accessToken);
    if (this.refreshToken) localStorage.setItem(STORAGE_KEYS.refreshToken, this.refreshToken);
  }

  private clearAuth() {
    this.accessToken = null;
    this.refreshToken = null;
    localStorage.removeItem(STORAGE_KEYS.user);
    localStorage.removeItem(STORAGE_KEYS.accessToken);
    localStorage.removeItem(STORAGE_KEYS.refreshToken);
  }

  // Auth methods
  async register(data: { name: string; email: string; password: string; level?: Level; topics?: TopicId[]; code_learning?: boolean }) {
    return this.request<{ user: User; access_token: string; refresh_token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async login(email: string, password: string) {
    return this.request<{ user: User; access_token: string; refresh_token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async logout(refreshToken?: string) {
    return this.request('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
  }

  async me() {
    return this.request<User>('/auth/me');
  }

  async verify() {
    return this.request<{ valid: boolean; sub: string }>('/auth/verify');
  }

  async changePassword(current: string, newPassword: string) {
    return this.request<{ ok: boolean }>('/auth/change_password', {
      method: 'POST',
      body: JSON.stringify({ current_password: current, new_password: newPassword }),
    });
  }

  async updateProfile(data: { name?: string; topics?: TopicId[]; code_learning?: boolean }) {
    return this.request<{ user: User; access_token: string }>('/auth/profile', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async forgotPassword(email: string) {
    return this.request<{ ok: boolean; message?: string }>('/auth/forgot_password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  async resetPassword(code: string, newPassword: string) {
    return this.request<{ ok: boolean; message?: string }>('/auth/reset_password', {
      method: 'POST',
      body: JSON.stringify({ code, new_password: newPassword }),
    });
  }

  // Assessment
  async getAssessment() {
    return this.request<{ active: boolean; current_level: Level; assessment?: Assessment }>('/auth/assessment');
  }

  async startAssessment(targetLevel: Level) {
    return this.request<{ assessment: Assessment; access_token: string }>('/auth/assessment/start', {
      method: 'POST',
      body: JSON.stringify({ target_level: targetLevel }),
    });
  }

  async completeAssessment(assessmentId: string, answers: Record<string, number>) {
    return this.request<{ result: AssessmentResult; user: User; access_token: string }>('/auth/assessment/complete', {
      method: 'POST',
      body: JSON.stringify({ assessment_id: assessmentId, answers }),
    });
  }

  // Learning
  async getTracks() {
    return this.request<{ tracks: TrackSummary[] }>('/tracks');
  }

  async getTrack(trackId: string) {
    return this.request<TrackDetail>(`/tracks/${trackId}`);
  }

  async selectTrack(trackId: string) {
    return this.request<TrackSummary>(`/tracks/${trackId}/select`, {
      method: 'POST',
      body: JSON.stringify({ track: trackId }),
    });
  }

  async cancelTrack(trackId: string) {
    return this.request<TrackSummary>(`/tracks/${trackId}/select`, {
      method: 'DELETE',
    });
  }

  async getProgress() {
    return this.request<ProgressSummary>('/progress');
  }

  async getConcepts() {
    return this.request<{ concepts: ConceptDetail[] }>('/concepts');
  }

  async getConcept(conceptId: string) {
    return this.request<ConceptDetail>(`/concepts/${conceptId}`);
  }

  async introduceConcept(conceptId: string) {
    return this.request<{ state: KnowledgeState }>(`/concepts/${conceptId}/introduce`, {
      method: 'POST',
    });
  }

  async submitAttempt(conceptId: string, answer: string) {
    return this.request<{
      record: AttemptRecord;
      passed: boolean;
      score: number;
      topic_completed: boolean;
      next: NextTopicStep | null;
      code_required: boolean;
      code_available: boolean;
    }>(`/concepts/${conceptId}/attempts`, {
      method: 'POST',
      body: JSON.stringify({ answer }),
    });
  }

  async submitCodeAttempt(trackId: string, topicId: string, code: string) {
    return this.request<{
      record: CodeAttemptRecord;
      passed: boolean;
      score: number;
      topic_completed: boolean;
      next: NextTopicStep | null;
    }>(`/tracks/${trackId}/topics/${topicId}/code-attempts`, {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  }

  async getTopic(trackId: string, topicId: string) {
    return this.request<TopicDetail>(`/tracks/${trackId}/topics/${topicId}`);
  }

  async setGoal(objective: string) {
    return this.request<{ objective: string; next: NextTopicStep | null }>('/goal', {
      method: 'POST',
      body: JSON.stringify({ objective }),
    });
  }

  async getDueReviews(limit = 20) {
    return this.request<{ reviews: DueReview[]; count: number }>(`/reviews/due?limit=${limit}`);
  }

  async getUpcomingReviews(days = 7, limit = 20) {
    return this.request<{ reviews: DueReview[]; count: number }>(`/reviews/upcoming?days=${days}&limit=${limit}`);
  }

  async getAnalytics() {
    return this.request<AnalyticsSummary>('/analytics');
  }

  async getGraph() {
    return this.request<{ nodes: GraphNode[]; edges: GraphEdge[] }>('/graph');
  }

  async getLearningPath(target: string) {
    return this.request<{ target: string; path: GraphNode[] }>(`/graph/path?target=${target}`);
  }

  // AI
  async aiHealth() {
    return this.request<{ status: string; runtime: string; mode: string }>('/ai/health');
  }

  async aiGrade(data: { title: string; question: string; objective: string; keywords: string[]; answer: string }) {
    return this.request<AiGrade>('/ai/grade', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async aiInsight(data: { user: User; analytics: AnalyticsSummary; progress: ProgressSummary; due_reviews: number }) {
    return this.request<AiInsight>('/ai/insight', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async aiPlan(data: { user: User; analytics: AnalyticsSummary; progress: ProgressSummary; due_reviews: number }) {
    return this.request<AiPlan>('/ai/plan', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Platform (admin)
  async getPlatformOverview() {
    return this.request<PlatformOverview>('/platform/overview');
  }

  async getPlatformUsers() {
    return this.request<{ users: PlatformUser[] }>('/platform/users');
  }

  // Health
  async health() {
    return this.request<{ status: string; service: string; version: string }>('/health');
  }
}

// ============================================================================
// STATE MANAGEMENT
// ============================================================================

class StateManager {
  private currentUser: User | null = null;
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private assessmentState: Assessment | null = null;
  private currentPage: string = 'page-topic';
  private theme: ReadingTheme = 'comfort';
  private readingSize: number = READING_SIZE_DEFAULT;
  private readingTheme: ReadingTheme = 'comfort';
  private sideMenuOpen: boolean = false;
  private activeOverlay: string | null = null;
  private toasts: Toast[] = [];
  private sideMenuOpen: boolean = false;
  private assessmentState_: Assessment | null = null;
  private activeTrackId: string | null = null;
  private listeners: Map<string, Set<() => void>> = new Map();

  constructor(private api: ApiClient) {
    this.loadFromStorage();
    this.applyTheme();
    this.applyReadingSize();
  }

  private loadFromStorage() {
    try {
      const user = localStorage.getItem(STORAGE_KEYS.user);
      if (user) this.currentUser = JSON.parse(user);
      this.accessToken = localStorage.getItem(STORAGE_KEYS.accessToken);
      this.refreshToken = localStorage.getItem(STORAGE_KEYS.refreshToken);
      this.theme = (localStorage.getItem(STORAGE_KEYS.theme) as ReadingTheme) || 'comfort';
      this.readingSize = parseInt(localStorage.getItem(STORAGE_KEYS.readingSize) || String(READING_SIZE_DEFAULT), 10);
      this.readingTheme = (localStorage.getItem(STORAGE_KEYS.readingTheme) as ReadingTheme) || 'comfort';
    } catch {
      // Ignore storage errors
    }
  }

  private saveToStorage() {
    if (this.currentUser) localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(this.currentUser));
    if (this.accessToken) localStorage.setItem(STORAGE_KEYS.accessToken, this.accessToken);
    if (this.refreshToken) localStorage.setItem(STORAGE_KEYS.refreshToken, this.refreshToken);
    localStorage.setItem(STORAGE_KEYS.theme, this.theme);
    localStorage.setItem(STORAGE_KEYS.readingSize, String(this.readingSize));
    localStorage.setItem(STORAGE_KEYS.readingTheme, this.readingTheme);
  }

  private applyTheme() {
    document.documentElement.dataset.theme = this.theme;
  }

  private applyReadingSize() {
    document.documentElement.style.setProperty('--reading-size', `${this.readingSize}px`);
    document.documentElement.dataset.theme = this.readingTheme;
  }

  // Event system
  on(event: string, callback: () => void) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(callback);
  }

  off(event: string, callback: () => void) {
    this.listeners.get(event)?.delete(callback);
  }

  private emit(event: string) {
    this.listeners.get(event)?.forEach(cb => cb());
  }

  // Getters
  get user() { return this.currentUser; }
  get isAuthenticated() { return !!this.currentUser && !!this.accessToken; }
  get isAssessmentActive() { return !!this.assessmentState_; }
  get currentTheme() { return this.theme; }
  get currentReadingSize() { return this.readingSize; }
  get currentReadingTheme() { return this.readingTheme; }

  // Theme management
  setTheme(theme: ReadingTheme) {
    this.theme = theme;
    this.applyTheme();
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  }

  setReadingTheme(theme: ReadingTheme) {
    this.readingTheme = theme;
    this.applyTheme();
    localStorage.setItem(STORAGE_KEYS.readingTheme, theme);
  }

  setReadingSize(size: number) {
    this.readingSize = Math.max(READING_SIZE_MIN, Math.min(READING_SIZE_MAX, size));
    this.applyReadingSize();
    localStorage.setItem(STORAGE_KEYS.readingSize, String(this.readingSize));
  }

  // Auth methods
  async register(data: { name: string; email: string; password: string; level?: Level; topics?: TopicId[]; code_learning?: boolean }) {
    const result = await this.api.register(data);
    this.setAuth(result);
    return result;
  }

  async login(email: string, password: string) {
    const result = await this.api.login(email, password);
    this.setAuth(result);
    return result;
  }

  async logout() {
    if (this.refreshToken) {
      try {
        await this.api.logout(this.refreshToken);
      } catch {
        // Ignore logout errors
      }
    }
    this.clearAuth();
    this.showPage('page-topic');
  }

  private setAuth(data: { user: User; access_token: string; refresh_token: string }) {
    this.currentUser = data.user;
    this.accessToken = data.access_token;
    this.refreshToken = data.refresh_token;
    this.saveToStorage();
    this.emit('auth:change');
  }

  private clearAuth() {
    this.currentUser = null;
    this.accessToken = null;
    this.refreshToken = null;
    localStorage.removeItem(STORAGE_KEYS.user);
    localStorage.removeItem(STORAGE_KEYS.accessToken);
    localStorage.removeItem(STORAGE_KEYS.refreshToken);
    this.emit('auth:change');
  }

  // Page navigation
  private pages = [
    'page-topic', 'page-level', 'page-auth', 'page-forgot',
    'page-dashboard', 'page-map', 'page-lesson', 'page-code',
    'page-recall', 'page-result', 'page-tracks', 'page-reviews',
    'page-coach', 'page-level-change', 'page-assessment',
  ] as const;

  showPage(pageId: string) {
    if (!this.pages.includes(pageId as any)) return;
    if (this.assessmentState_ && pageId !== 'page-assessment') return;

    this.pages.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.hidden = id !== pageId;
        el.classList.toggle('hidden', id !== pageId);
        if (id === pageId) {
          requestAnimationFrame(() => el.classList.add('is-visible'));
        } else {
          el.classList.remove('is-visible');
        }
      }
    });

    const app = document.getElementById('app');
    if (app) {
      app.classList.toggle('is-wide', ['page-lesson', 'page-code', 'page-recall'].includes(pageId));
    }

    this.currentPage = pageId;
    this.closeOverlays();
    this.closeSideMenu(false);

    // Update progress dots
    const stepMap: Record<string, number> = {
      'page-topic': 1, 'page-level': 2, 'page-auth': 3, 'page-forgot': 3,
      'page-dashboard': 4, 'page-map': 4, 'page-lesson': 4, 'page-code': 4,
      'page-recall': 4, 'page-result': 4, 'page-tracks': 4, 'page-reviews': 4,
      'page-coach': 4, 'page-level-change': 4, 'page-assessment': 4,
    };
    this.updateProgressDots(stepMap[pageId] || 1);
  }

  private updateProgressDots(step: number) {
    document.querySelectorAll('.page-dot').forEach((dot, i) => {
      const stepNum = i + 1;
      dot.classList.toggle('active', stepNum === step);
      dot.classList.toggle('completed', stepNum < step);
    });
  }

  // Page rendering methods (simplified - actual implementation would be more comprehensive)
  async renderDashboard() {
    if (!this.currentUser) return;
    // Render dashboard components
    this.emit('dashboard:render');
  }

  async renderTracks() {
    // Render tracks page
    this.emit('tracks:render');
  }

  // Overlay management
  private overlays = ['topic-overlay', 'level-overlay', 'level-change-overlay'];

  openOverlay(id: string) {
    const overlay = document.getElementById(id);
    if (!overlay) return;
    overlay.hidden = false;
    document.body.classList.add('overlay-open');
    requestAnimationFrame(() => overlay.classList.add('is-visible'));
    this.activeOverlay = id;
    this.emit('overlay:open', id);
  }

  closeOverlay(id?: string) {
    if (id) {
      const overlay = document.getElementById(id);
      if (overlay) {
        overlay.classList.remove('is-visible');
        overlay.hidden = true;
        document.body.classList.remove('overlay-open');
      }
    } else {
      this.overlays.forEach(id => {
        const overlay = document.getElementById(id);
        if (overlay) {
          overlay.classList.remove('is-visible');
          overlay.hidden = true;
        }
        document.body.classList.remove('overlay-open');
      });
      this.activeOverlay = null;
    }
    this.emit('overlay:close');
  }

  closeOverlays() {
    this.closeOverlay();
  }

  // Side menu
  private sideMenuOpen_ = false;

  openSideMenu(animate = true) {
    this.sideMenuOpen_ = true;
    const drawer = document.getElementById('topbar-menu');
    const backdrop = document.getElementById('side-menu-backdrop');
    if (drawer && backdrop) {
      drawer.hidden = false;
      backdrop.hidden = false;
      requestAnimationFrame(() => {
        drawer.classList.add('open');
        document.body.classList.add('side-menu-open');
      });
    }
  }

  closeSideMenu(animate = true) {
    this.sideMenuOpen_ = false;
    const drawer = document.getElementById('topbar-menu');
    const backdrop = document.getElementById('side-menu-backdrop');
    if (drawer && backdrop) {
      drawer.classList.remove('open');
      document.body.classList.remove('side-menu-open');
      setTimeout(() => {
        drawer.hidden = true;
        backdrop.hidden = true;
      }, animate ? 220 : 0);
    }
  }

  toggleSideMenu() {
    if (this.sideMenuOpen_) this.closeSideMenu();
    else this.openSideMenu();
  }

  closeOverlays() {
    this.overlays.forEach(id => {
      const overlay = document.getElementById(id);
      if (overlay) {
        overlay.classList.remove('is-visible');
        overlay.hidden = true;
      }
    });
    document.body.classList.remove('overlay-open');
    this.activeOverlay = null;
  }

  // Toast notifications
  private showToast(message: string, type: 'success' | 'error' | 'info' = 'info') {
    const container = this.getOrCreateToastContainer();
    const toast = document.createElement('div');
    toast.className = `toast toast-${type} animate-slide-in`;
    toast.innerHTML = `
      <div class="toast-icon">
        ${type === 'success' ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>' :
        type === 'error' ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>' :
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="12"/></svg>'}
      </div>
      <div class="toast-content">
        <div class="toast-message">${message}</div>
      </div>
      <button class="toast-close" aria-label="Tutup">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </div>
    `;
    container.appendChild(toast);

    const closeBtn = toast.querySelector('.toast-close');
    closeBtn?.addEventListener('click', () => this.removeToast(toast));

    setTimeout(() => this.removeToast(toast), 5000);
  }

  private getOrCreateToastContainer(): HTMLElement {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    return container;
  }

  private removeToast(toast: HTMLElement) {
    toast.classList.add('animate-fade-out');
    setTimeout(() => toast.remove(), 200);
  }

  // Assessment
  private assessmentState_: any = null;

  async resumeActiveAssessment(): Promise<boolean> {
    try {
      const assessment = await this.api.getAssessment();
      if (assessment.active && assessment.assessment) {
        this.assessmentState_ = assessment.assessment;
        this.showPage('page-assessment');
        return true;
      }
    } catch {
      // Ignore
    }
    return false;
  }

  // Utility
  private $(id: string): HTMLElement | null {
    return document.getElementById(id);
  }

  private $$(selector: string): NodeListOf<HTMLElement> {
    return document.querySelectorAll(selector);
  }

  private debounce<T extends (...args: any[]) => any>(fn: T, ms: number): T {
    let timeoutId: ReturnType<typeof setTimeout>;
    return ((...args: any[]) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => fn(...args), ms);
    }) as T;
  }

  // Assessment rendering (placeholder)
  private renderAssessment() {
    // Assessment rendering would go here
  }

  // Track rendering (placeholder)
  private renderTracks() {
    // Track rendering would go here
  }

  // Dashboard rendering (placeholder)
  private renderDashboard() {
    // Dashboard rendering would go here
  }

  // Topic/Lesson rendering (placeholder)
  private renderLesson() {
    // Lesson rendering would go here
  }

  // Recall rendering (placeholder)
  private renderRecall() {
    // Recall rendering would go here
  }
}

// ============================================================================
// INITIALIZATION
// ============================================================================

async function init() {
  const api = new ApiClient();
  const state = new StateManager(api);

  // Make globally available for debugging
  (window as any).__domain = { api, state };

  // Setup event listeners
  document.addEventListener('DOMContentLoaded', async () => {
    // Theme initialization
    const savedTheme = localStorage.getItem('domain_theme') as ReadingTheme | null;
    if (savedTheme) state.setTheme(savedTheme);

    const savedReadingTheme = localStorage.getItem('domain_reading_theme') as ReadingTheme | null;
    if (savedReadingTheme) state.setReadingTheme(savedReadingTheme);

    const savedReadingSize = localStorage.getItem('domain_reading_size');
    if (savedReadingSize) state.setReadingSize(parseInt(savedReadingSize, 10));

    // Check for existing session
    const hasSession = await state.resumeActiveAssessment();
    if (!hasSession) {
      const savedUser = localStorage.getItem('domain_user');
      if (savedUser) {
        state.showPage('page-dashboard');
        await state.renderDashboard();
      } else {
        state.showPage('page-topic');
      }
    }
  });

  // Global keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      state.toggleSideMenu();
    }
    if (e.key === 'Escape') {
      state.closeOverlays();
      state.closeSideMenu();
    }
  });

  // Register service worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
}

init().catch(console.error);

// Export for testing
export { ApiClient, StateManager, type User, type TopicDef, type TrackDef };