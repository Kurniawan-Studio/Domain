import { Pool } from 'pg';

declare const process: { env: Record<string, string | undefined> };

const DEV_SECRET = 'domain-local-dev-secret-change-me';

let pool: Pool | undefined;

export function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not configured');
  }
  return url;
}

export function getPool(): Pool {
  if (!pool) {
    const url = databaseUrl();
    pool = new Pool({
      connectionString: url,
      max: 3,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 8_000,
      ssl: /sslmode=require|sslmode=verify/.test(url) ? { rejectUnauthorized: false } : undefined,
    });
  }
  return pool;
}

export function isStrictRuntime(): boolean {
  const vercelEnv = (process.env.VERCEL_ENV || '').trim().toLowerCase();
  return (
    process.env.NODE_ENV === 'production' ||
    vercelEnv === 'production' ||
    vercelEnv === 'preview'
  );
}

export function jwtSecret(): string {
  const secret = (process.env.JWT_SECRET || '').trim();
  const strict = isStrictRuntime();
  if (secret) {
    if (strict && secret.length < 32) {
      throw new Error('JWT_SECRET must be at least 32 characters');
    }
    return secret;
  }
  if (strict) {
    // In production, JWT_SECRET must be set via Vercel environment variables.
    // This fallback should never be used in production.
    throw new Error('JWT_SECRET is not configured. Set JWT_SECRET in Vercel environment variables (min 32 chars).');
  }
  // Local/test fallback only; production must set a shared secret via env var.
  return process.env.DATABASE_URL || DEV_SECRET;
}

export function accessTokenTtlMinutes(): number {
  const raw = Number(process.env.JWT_TTL || 15);
  return Number.isFinite(raw) && raw > 0 ? Math.min(raw, 240) : 15;
}
