declare const process: { env: Record<string, string | undefined> };

export const ALLOWED_LEVELS = ['beginner', 'basic', 'intermediate', 'advanced'] as const;
export type Level = (typeof ALLOWED_LEVELS)[number];

export type Validated<T> = { ok: true; value: T } | { ok: false; error: string };

export function validateName(raw: unknown): Validated<string> {
  const value = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (value.length < 2 || value.length > 100) {
    return { ok: false, error: 'Nama harus 2-100 karakter' };
  }
  return { ok: true, value };
}

export function validateEmail(raw: unknown): Validated<string> {
  const value = String(raw ?? '').trim().toLowerCase();
  if (value.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return { ok: false, error: 'Email tidak valid' };
  }
  return { ok: true, value };
}

export function validatePassword(raw: unknown, field = 'Kata sandi'): Validated<string> {
  const value = String(raw ?? '');
  if (value.length < 8 || value.length > 200) {
    return { ok: false, error: `${field} harus 8-200 karakter` };
  }
  return { ok: true, value };
}

export function validateLevel(raw: unknown): Validated<Level> {
  const value = String(raw ?? '').trim().toLowerCase();
  if (!(ALLOWED_LEVELS as readonly string[]).includes(value)) {
    return { ok: false, error: 'Level tidak valid' };
  }
  return { ok: true, value: value as Level };
}

export function validateTopics(raw: unknown): Validated<string[]> {
  if (!Array.isArray(raw)) return { ok: false, error: 'Topik harus berupa daftar' };
  const cleaned: string[] = [];
  for (const item of raw) {
    const topic = String(item ?? '').trim();
    if (!topic) continue;
    if (topic.length > 60) return { ok: false, error: 'Nama topik terlalu panjang' };
    if (!cleaned.includes(topic)) cleaned.push(topic);
    if (cleaned.length > 12) return { ok: false, error: 'Maksimal 12 topik' };
  }
  return { ok: true, value: cleaned };
}

export function validateAnswer(raw: unknown): Validated<string> {
  const value = String(raw ?? '').trim();
  if (value.length < 1) return { ok: false, error: 'Jawaban tidak boleh kosong' };
  if (value.length > 4000) return { ok: false, error: 'Jawaban maksimal 4000 karakter' };
  return { ok: true, value };
}

export function isUuid(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
  );
}

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}
