import { ALLOWED_LEVELS, type Level } from './validation.js';

/**
 * A level is a cognitive placement (IQ-style), not a material-completion
 * badge. Claiming a level above the current one requires a locked 10-minute
 * assessment. Questions and the answer key live server-side only.
 */
export const ASSESSMENT_DURATION_MS = 10 * 60 * 1000;
export const QUESTION_SET_VERSION = 1;

export const LEVEL_RANK: Record<Level, number> = {
  beginner: 0,
  basic: 1,
  intermediate: 2,
  advanced: 3,
};

export function levelAtRank(rank: number): Level {
  const clamped = Math.max(0, Math.min(ALLOWED_LEVELS.length - 1, rank));
  return ALLOWED_LEVELS[clamped];
}

export type AssessmentQuestion = {
  id: string;
  category: string;
  prompt: string;
  options: string[];
  answer: number;
};

export const ASSESSMENT_QUESTIONS: readonly AssessmentQuestion[] = [
  {
    id: 'q01',
    category: 'Numerik',
    prompt: 'Lanjutkan barisan: 2, 6, 12, 20, 30, ...',
    options: ['40', '42', '44', '46'],
    answer: 1,
  },
  {
    id: 'q02',
    category: 'Numerik',
    prompt: 'Lanjutkan barisan: 3, 6, 11, 18, 27, ...',
    options: ['36', '38', '40', '42'],
    answer: 1,
  },
  {
    id: 'q03',
    category: 'Pola',
    prompt: 'Lanjutkan barisan Fibonacci: 1, 1, 2, 3, 5, 8, ...',
    options: ['11', '12', '13', '21'],
    answer: 2,
  },
  {
    id: 'q04',
    category: 'Pola',
    prompt: 'Lanjutkan barisan huruf: A, C, F, J, O, ...',
    options: ['S', 'T', 'U', 'V'],
    answer: 2,
  },
  {
    id: 'q05',
    category: 'Logika',
    prompt: 'Manakah bilangan yang tidak cocok dengan kelompoknya?',
    options: ['8', '27', '100', '125'],
    answer: 2,
  },
  {
    id: 'q06',
    category: 'Logika',
    prompt:
      'Semua programmer memahami logika. Sebagian orang yang memahami logika menyukai teka-teki. Kesimpulan yang paling tepat adalah ...',
    options: [
      'Semua programmer menyukai teka-teki.',
      'Sebagian programmer bisa saja menyukai teka-teki.',
      'Tidak ada programmer yang menyukai teka-teki.',
      'Semua yang menyukai teka-teki adalah programmer.',
    ],
    answer: 1,
  },
  {
    id: 'q07',
    category: 'Logika',
    prompt: 'Jika hujan, jalan basah. Jalan tidak basah. Maka ...',
    options: ['Tidak hujan', 'Hujan', 'Jalan pasti licin', 'Tidak dapat disimpulkan'],
    answer: 0,
  },
  {
    id: 'q08',
    category: 'Kuantitatif',
    prompt:
      '12 pekerja menyelesaikan sebuah proyek dalam 6 hari. Jika kecepatan tiap pekerja sama, berapa hari yang dibutuhkan 8 pekerja?',
    options: ['8 hari', '9 hari', '10 hari', '12 hari'],
    answer: 1,
  },
  {
    id: 'q09',
    category: 'Numerik',
    prompt: 'Lanjutkan barisan: 5, 10, 9, 18, 17, 34, ...',
    options: ['31', '32', '33', '68'],
    answer: 2,
  },
  {
    id: 'q10',
    category: 'Verbal',
    prompt:
      "Jika 'MERAH' ditulis 'NFSBI', bagaimana 'BIRU' ditulis dengan aturan yang sama?",
    options: ['CJSV', 'CJTV', 'BJSV', 'DKSW'],
    answer: 0,
  },
  {
    id: 'q11',
    category: 'Probabilitas',
    prompt: 'Dua koin dilempar sekali. Peluang muncul tepat satu sisi angka adalah ...',
    options: ['1/4', '1/3', '1/2', '3/4'],
    answer: 2,
  },
  {
    id: 'q12',
    category: 'Logika',
    prompt: 'Hari ini Rabu. 100 hari lagi adalah hari ...',
    options: ['Kamis', 'Jumat', 'Sabtu', 'Minggu'],
    answer: 1,
  },
  {
    id: 'q13',
    category: 'Analogi',
    prompt: '2 : 8 :: 3 : ...',
    options: ['9', '12', '27', '81'],
    answer: 2,
  },
  {
    id: 'q14',
    category: 'Numerik',
    prompt: 'Lanjutkan barisan: 81, 27, 9, 3, ...',
    options: ['0', '1', '3', '6'],
    answer: 1,
  },
  {
    id: 'q15',
    category: 'Verbal',
    prompt: 'Dokter : Pasien :: Guru : ...',
    options: ['Murid', 'Sekolah', 'Buku', 'Pelajaran'],
    answer: 0,
  },
  {
    id: 'q16',
    category: 'Spasial',
    prompt:
      'Sebuah kubus dipotong sekali sejajar salah satu sisinya menjadi dua balok. Berapa total sisi pada kedua balok tersebut?',
    options: ['10', '12', '14', '16'],
    answer: 1,
  },
] as const;

export const ASSESSMENT_TOTAL = ASSESSMENT_QUESTIONS.length;

/** Questions safe to send to the browser (answer key stripped). */
export function questionsForClient(): Array<Omit<AssessmentQuestion, 'answer'>> {
  return ASSESSMENT_QUESTIONS.map(({ answer: _answer, ...question }) => question);
}

export type NormalizedAnswers = Record<string, number>;

/**
 * Keep only known question ids with an integer option index inside range.
 * Unknown keys and malformed values are ignored (counted as wrong).
 */
export function normalizeAssessmentAnswers(raw: unknown): NormalizedAnswers {
  const out: NormalizedAnswers = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const source = raw as Record<string, unknown>;
  for (const question of ASSESSMENT_QUESTIONS) {
    const value = source[question.id];
    if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < question.options.length) {
      out[question.id] = value;
    }
  }
  return out;
}

export function assessmentIsComplete(answers: NormalizedAnswers): boolean {
  return ASSESSMENT_QUESTIONS.every((q) => typeof answers[q.id] === 'number');
}

export type AssessmentResult = {
  score: number;
  correct: number;
  total: number;
  target_level: Level;
  target_score: number;
  passed: boolean;
  assigned_level: Level;
};

export function targetPassScore(target: Level): number {
  switch (target) {
    case 'advanced':
      return 85;
    case 'intermediate':
      return 70;
    default:
      return 50;
  }
}

/** Convert a raw percentage into the highest level it justifies. */
export function levelForScore(score: number): Level {
  if (score >= 85) return 'advanced';
  if (score >= 70) return 'intermediate';
  if (score >= 50) return 'basic';
  return 'beginner';
}

export function gradeAssessment(rawAnswers: unknown, target: Level): AssessmentResult {
  const answers = normalizeAssessmentAnswers(rawAnswers);
  const correct = ASSESSMENT_QUESTIONS.reduce(
    (sum, question) => sum + (answers[question.id] === question.answer ? 1 : 0),
    0,
  );
  const total = ASSESSMENT_TOTAL;
  const score = Math.round((correct / total) * 100);
  const targetScore = targetPassScore(target);
  const computed = levelForScore(score);
  const assigned = levelAtRank(Math.min(LEVEL_RANK[target], LEVEL_RANK[computed]));
  return {
    score,
    correct,
    total,
    target_level: target,
    target_score: targetScore,
    passed: score >= targetScore,
    assigned_level: assigned,
  };
}

export function assessmentWindow(startMs: number): { started_at: string; ends_at: string } {
  return {
    started_at: new Date(startMs).toISOString(),
    ends_at: new Date(startMs + ASSESSMENT_DURATION_MS).toISOString(),
  };
}
