import { createHash, randomBytes } from 'node:crypto';

export const RESET_CODE_LENGTH = 32;
// 32 unambiguous characters (5 bits each -> 160 bits of entropy for the code).
export const RESET_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const RESET_CODE_PATTERN = /^[A-Z0-9]{32}$/;

/**
 * Generates a cryptographically random 32-character reset code using
 * rejection sampling so every character is uniformly distributed.
 */
export function generateResetCode(): string {
  const alphabetSize = RESET_CODE_ALPHABET.length;
  const limit = 256 - (256 % alphabetSize);
  let code = '';
  while (code.length < RESET_CODE_LENGTH) {
    const bytes = randomBytes(RESET_CODE_LENGTH);
    for (const byte of bytes) {
      if (byte >= limit) continue;
      code += RESET_CODE_ALPHABET[byte % alphabetSize];
      if (code.length === RESET_CODE_LENGTH) break;
    }
  }
  return code;
}

/** Codes are pasted from email, so tolerate spaces/newlines and lowercase. */
export function normalizeResetCode(raw: unknown): string {
  return String(raw ?? '')
    .replace(/\s+/g, '')
    .toUpperCase();
}

export function isValidResetCode(code: string): boolean {
  return RESET_CODE_PATTERN.test(code);
}

/** Only this SHA-256 digest is stored in PostgreSQL, never the code itself. */
export function hashResetCode(code: string): string {
  return createHash('sha256').update(normalizeResetCode(code), 'utf8').digest('hex');
}

export function buildResetEmail(code: string): { subject: string; text: string; html: string } {
  const subject = 'Kode reset kata sandi Domain';
  const text = [
    'Halo,',
    '',
    'Kami menerima permintaan untuk mengatur ulang kata sandi akun Domain kamu.',
    'Tempel kode 32 karakter berikut di halaman Lupa Sandi:',
    '',
    code,
    '',
    'Kode ini berlaku 1 jam dan hanya bisa dipakai satu kali.',
    'Jika kamu tidak merasa meminta reset kata sandi, abaikan email ini.',
    '',
    '— Domain',
  ].join('\n');
  const html = `<!doctype html>
<html lang="id">
  <body style="margin:0;padding:24px;background:#f6f7f9;font-family:Arial,Helvetica,sans-serif;color:#111827;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:24px;">
      <p style="margin:0 0 12px;font-size:14px;color:#6b7280;">Domain</p>
      <h1 style="margin:0 0 12px;font-size:20px;">Reset kata sandi</h1>
      <p style="margin:0 0 12px;font-size:14px;line-height:1.6;">
        Kami menerima permintaan untuk mengatur ulang kata sandi akun Domain kamu.
        Tempel kode 32 karakter berikut di halaman Lupa Sandi:
      </p>
      <p style="margin:16px 0;padding:14px 16px;background:#f3f4f6;border-radius:8px;font-family:Consolas,Menlo,monospace;font-size:13px;letter-spacing:1px;word-break:break-all;">
        ${code}
      </p>
      <p style="margin:0 0 8px;font-size:14px;line-height:1.6;">
        Kode ini berlaku <strong>1 jam</strong> dan hanya bisa dipakai satu kali.
      </p>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280;">
        Jika kamu tidak merasa meminta reset kata sandi, abaikan email ini.
      </p>
    </div>
  </body>
</html>`;
  return { subject, text, html };
}
