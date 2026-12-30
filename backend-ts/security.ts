import { createHmac, randomBytes, scryptSync, timingSafeEqual, randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { accessTokenTtlMinutes, jwtSecret } from './db';
import { adminEmails } from './validation';

declare const process: { env: Record<string, string | undefined> };

const SCRYPT_KEYLEN = 64;
const REFRESH_TTL_DAYS = 30;
const MAX_ACTIVE_REFRESH_TOKENS = 5;

export type RequestLike = {
  method?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  query: Record<string, string | string[] | undefined>;
  body: any;
};

export type ResponseLike = {
  statusCode: number;
  setHeader(name: string, value: string): void;
  end(body?: string): void;
};

export function json(res: ResponseLike, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export function queryValue(req: RequestLike, key: string): string | undefined {
  const value = req.query?.[key];
  return Array.isArray(value) ? value[0] : value;
}

export function actionFromRequest(req: RequestLike): string | undefined {
  const fromQuery = queryValue(req, 'action');
  if (fromQuery) return fromQuery;
  if (!req.url) return undefined;
  try {
    const segments = new URL(req.url, 'http://localhost').pathname.split('/').filter(Boolean);
    return segments[segments.length - 1];
  } catch {
    return undefined;
  }
}

export function headerValue(req: RequestLike, key: string): string | undefined {
  const raw = req.headers?.[key.toLowerCase()] ?? req.headers?.[key];
  return Array.isArray(raw) ? raw[0] : raw;
}

export function parseBody(req: RequestLike): Record<string, any> {
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    return req.body as Record<string, any>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, any>)
        : {};
    } catch {
      return {};
    }
  }
  return {};
}

const b64url = (input: string | Buffer): string =>
  Buffer.from(input).toString('base64url');

export function signJwt(userId: string, claims: Record<string, unknown> = {}): string {
  const now = Math.floor(Date.now() / 1000);
  const ttl = accessTokenTtlMinutes() * 60;
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = b64url(
    JSON.stringify({
      iss: 'domain-api',
      sub: userId,
      iat: now,
      nbf: now,
      exp: now + ttl,
      jti: randomUUID(),
      ...claims,
    }),
  );
  const signature = createHmac('sha256', jwtSecret())
    .update(`${header}.${payload}`)
    .digest('base64url');
  return `${header}.${payload}.${signature}`;
}

export function verifyJwt(token: string): { sub: string; [key: string]: unknown } | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  const expected = createHmac('sha256', jwtSecret())
    .update(`${header}.${payload}`)
    .digest();
  let actual: Buffer;
  try {
    actual = Buffer.from(signature, 'base64url');
  } catch {
    return null;
  }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const head = JSON.parse(Buffer.from(header, 'base64url').toString('utf8'));
    if (!head || head.alg !== 'HS256') return null;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof decoded.sub !== 'string') return null;
    const now = Math.floor(Date.now() / 1000);
    if (typeof decoded.exp === 'number' && decoded.exp <= now) return null;
    if (typeof decoded.nbf === 'number' && decoded.nbf > now + 60) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function bearerToken(req: RequestLike): string | null {
  const header = headerValue(req, 'authorization');
  if (!header) return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export function currentUserId(req: RequestLike): string | null {
  const token = bearerToken(req);
  if (!token) return null;
  const payload = verifyJwt(token);
  return payload ? payload.sub : null;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, SCRYPT_KEYLEN);
  return `scrypt$${salt.toString('base64')}$${derived.toString('base64')}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  try {
    const salt = Buffer.from(parts[1], 'base64');
    const expected = Buffer.from(parts[2], 'base64');
    if (expected.length === 0 || salt.length < 8) return false;
    const actual = scryptSync(password, salt, expected.length);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

// A valid hash used to keep the timing of unknown-email logins close to known ones.
export const DUMMY_PASSWORD_HASH = hashPassword('not-a-real-user-password');

export function newRefreshToken(): string {
  return randomBytes(48).toString('hex');
}

export async function revokeOldRefreshTokens(
  pool: Pool,
  userId: string,
  keep = MAX_ACTIVE_REFRESH_TOKENS,
): Promise<void> {
  await pool.query(
    `UPDATE refresh_tokens
        SET revoked_at = NOW()
      WHERE user_id = $1
        AND revoked_at IS NULL
        AND expires_at > NOW()
        AND id NOT IN (
          SELECT id FROM refresh_tokens
           WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
           ORDER BY created_at DESC
           LIMIT $2
        )`,
    [userId, keep],
  );
}

export async function issueRefreshToken(pool: Pool, userId: string): Promise<string> {
  const token = newRefreshToken();
  await pool.query(
    `INSERT INTO refresh_tokens (id, user_id, token, expires_at)
     VALUES ($1, $2, $3, NOW() + ($4 || ' days')::interval)`,
    [randomUUID(), userId, token, String(REFRESH_TTL_DAYS)],
  );
  await revokeOldRefreshTokens(pool, userId);
  return token;
}

export function publicUser(row: Record<string, any>): Record<string, unknown> {
  return {
    id: String(row.id),
    name: row.name,
    email: row.email,
    level: row.level,
    topics: Array.isArray(row.topics) ? row.topics : [],
  };
}

export function authResponse(
  user: Record<string, any>,
  accessToken: string,
  refreshToken: string,
): Record<string, unknown> {
  return {
    user: publicUser(user),
    access_token: accessToken,
    refresh_token: refreshToken,
    token_type: 'bearer',
    expires_in: accessTokenTtlMinutes() * 60,
  };
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return adminEmails().includes(email.toLowerCase());
}
