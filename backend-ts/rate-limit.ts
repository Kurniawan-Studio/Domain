import { getPool } from './db.js';
import { type RequestLike, type ResponseLike, clientKey } from './security.js';

declare const console: { error: (...args: unknown[]) => void };

export type RateLimitOptions = {
  bucket: string;
  limit: number;
  windowSeconds: number;
  subject?: string;
};

let warnedMissingTable = false;

export function rateLimitKey(req: RequestLike, bucket: string, subject?: string): string {
  const base = `${bucket}:${clientKey(req)}`;
  const clean = String(subject ?? '').trim().toLowerCase().slice(0, 200);
  return clean ? `${base}:${clean}` : base;
}

/**
 * Fixed-window counter stored in PostgreSQL so limits hold across serverless
 * instances. Fails open (with one log line) if the optional table has not been
 * migrated yet, so authentication never becomes unavailable because of this
 * extra layer.
 */
export async function consumeRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; retryAfter: number }> {
  try {
    const result = await getPool().query(
      `INSERT INTO auth_rate_limits (key, attempts, window_start, updated_at)
       VALUES ($1, 1, NOW(), NOW())
       ON CONFLICT (key) DO UPDATE
         SET attempts = CASE
               WHEN auth_rate_limits.window_start <= NOW() - ($2::text || ' seconds')::interval THEN 1
               ELSE auth_rate_limits.attempts + 1
             END,
             window_start = CASE
               WHEN auth_rate_limits.window_start <= NOW() - ($2::text || ' seconds')::interval THEN NOW()
               ELSE auth_rate_limits.window_start
             END,
             updated_at = NOW()
       RETURNING attempts,
                 EXTRACT(EPOCH FROM (window_start + ($2::text || ' seconds')::interval - NOW())) AS retry_after`,
      [key, String(windowSeconds)],
    );
    const row = result.rows[0] ?? {};
    const attempts = Number(row.attempts || 0);
    const retryAfter = Math.max(1, Math.ceil(Number(row.retry_after || windowSeconds)));

    if (attempts === 1) {
      // Opportunistic cleanup of stale counters; never blocks the request.
      void getPool()
        .query(`DELETE FROM auth_rate_limits WHERE updated_at < NOW() - INTERVAL '2 days'`)
        .catch(() => undefined);
    }

    return { allowed: attempts <= limit, retryAfter };
  } catch (error) {
    if (!warnedMissingTable) {
      warnedMissingTable = true;
      console.error('rate limit unavailable, continuing without it', error);
    }
    return { allowed: true, retryAfter: 0 };
  }
}

export async function enforceRateLimit(
  req: RequestLike,
  res: ResponseLike,
  options: RateLimitOptions,
): Promise<boolean> {
  const key = rateLimitKey(req, options.bucket, options.subject);
  const result = await consumeRateLimit(key, options.limit, options.windowSeconds);
  if (result.allowed) return true;

  res.statusCode = 429;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Retry-After', String(result.retryAfter));
  res.end(JSON.stringify({ error: 'Terlalu banyak percobaan. Coba lagi beberapa saat lagi.' }));
  return false;
}
