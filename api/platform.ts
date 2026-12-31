import { getPool } from '../backend-ts/db.js';
import {
  type RequestLike,
  type ResponseLike,
  actionFromRequest,
  currentUserId,
  isAdminEmail,
  json,
  queryValue,
} from '../backend-ts/security.js';
import { isUuid } from '../backend-ts/validation.js';

declare const console: { error: (...args: unknown[]) => void };

async function requireAdmin(req: RequestLike, res: ResponseLike): Promise<Record<string, any> | null> {
  const userId = currentUserId(req);
  if (!userId) {
    json(res, 401, { error: 'authentication required' });
    return null;
  }
  const result = await getPool().query(
    'SELECT id, name, email, level FROM users WHERE id = $1',
    [userId],
  );
  const user = result.rows[0];
  if (!user) {
    json(res, 401, { error: 'Pengguna tidak ditemukan' });
    return null;
  }
  if (!isAdminEmail(user.email)) {
    json(res, 403, { error: 'akses admin diperlukan' });
    return null;
  }
  return user;
}

function clampInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.trunc(parsed)));
}

function resolvePlatformTarget(req: RequestLike): { action: string | undefined; id: string | undefined } {
  let action = actionFromRequest(req);
  let id = queryValue(req, 'id');
  if (req.url) {
    try {
      const segments = new URL(req.url, 'http://localhost').pathname.split('/').filter(Boolean);
      const index = segments.indexOf('platform');
      if (index >= 0) {
        const rest = segments.slice(index + 1);
        if (rest[0]) action = rest[0];
        if (rest[0] === 'users' && rest[1]) {
          action = 'user';
          id = rest[1];
        }
      }
    } catch {
      // keep query-derived values
    }
  }
  return { action, id };
}

async function overview(res: ResponseLike): Promise<void> {
  const pool = getPool();
  const [
    users,
    attempts,
    states,
    topConcepts,
    signups,
    activity,
    due,
  ] = await Promise.all([
    pool.query(
      `SELECT
         COUNT(*)::int AS total_users,
         COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days')::int AS new_users_7d,
         COUNT(*) FILTER (WHERE last_login_at >= NOW() - INTERVAL '24 hours')::int AS active_users_24h,
         COUNT(*) FILTER (WHERE last_login_at >= NOW() - INTERVAL '7 days')::int AS active_users_7d
       FROM users`,
    ),
    pool.query(
      `SELECT
         COUNT(*)::int AS total_attempts,
         COUNT(*) FILTER (WHERE passed)::int AS total_passes,
         COALESCE(ROUND(AVG(score))::int, 0) AS average_score,
         COUNT(DISTINCT user_id)::int AS learners_with_attempts,
         COUNT(DISTINCT user_id) FILTER (WHERE evaluated_at >= NOW() - INTERVAL '7 days')::int AS learners_active_7d
       FROM user_attempts`,
    ),
    pool.query(
      `SELECT state::text AS state, COUNT(*)::int AS count
         FROM user_concept_progress
        GROUP BY state
        ORDER BY count DESC`,
    ),
    pool.query(
      `SELECT concept_id,
              COUNT(*)::int AS learners,
              COUNT(*) FILTER (WHERE state = 'mastered')::int AS mastered,
              COALESCE(SUM(attempts), 0)::int AS attempts,
              COALESCE(ROUND(AVG(best_score))::int, 0) AS average_best_score
         FROM user_concept_progress
        GROUP BY concept_id
        ORDER BY learners DESC, mastered DESC
        LIMIT 10`,
    ),
    pool.query(
      `WITH days AS (
         SELECT generate_series(CURRENT_DATE - INTERVAL '13 days', CURRENT_DATE, INTERVAL '1 day')::date AS day
       )
       SELECT to_char(days.day, 'YYYY-MM-DD') AS date,
              COUNT(users.id)::int AS signups
         FROM days
         LEFT JOIN users ON users.created_at::date = days.day
        GROUP BY days.day
        ORDER BY days.day`,
    ),
    pool.query(
      `WITH days AS (
         SELECT generate_series(CURRENT_DATE - INTERVAL '13 days', CURRENT_DATE, INTERVAL '1 day')::date AS day
       )
       SELECT to_char(days.day, 'YYYY-MM-DD') AS date,
              COUNT(user_attempts.id)::int AS attempts,
              COUNT(user_attempts.id) FILTER (WHERE user_attempts.passed)::int AS passed
         FROM days
         LEFT JOIN user_attempts ON user_attempts.evaluated_at::date = days.day
        GROUP BY days.day
        ORDER BY days.day`,
    ),
    pool.query(
      `SELECT COUNT(*)::int AS due_reviews
         FROM user_concept_progress
        WHERE state <> 'not_started'
          AND (
            (last_reviewed IS NOT NULL AND last_reviewed + (GREATEST(interval_minutes, 10) || ' minutes')::interval <= NOW())
            OR (last_reviewed IS NULL AND state IN ('practicing', 'needs_review'))
          )`,
    ),
  ]);

  const u = users.rows[0] ?? {};
  const a = attempts.rows[0] ?? {};
  const totalAttempts = Number(a.total_attempts || 0);
  const totalPasses = Number(a.total_passes || 0);

  json(res, 200, {
    generated_at: new Date().toISOString(),
    users: {
      total: Number(u.total_users || 0),
      new_7d: Number(u.new_users_7d || 0),
      active_24h: Number(u.active_users_24h || 0),
      active_7d: Number(u.active_users_7d || 0),
    },
    learning: {
      attempts: totalAttempts,
      passes: totalPasses,
      pass_rate: totalAttempts > 0 ? Number((totalPasses / totalAttempts).toFixed(4)) : 0,
      average_score: Number(a.average_score || 0),
      learners_with_attempts: Number(a.learners_with_attempts || 0),
      learners_active_7d: Number(a.learners_active_7d || 0),
      due_reviews: Number(due.rows[0]?.due_reviews || 0),
    },
    state_distribution: states.rows,
    top_concepts: topConcepts.rows,
    signups_14d: signups.rows,
    activity_14d: activity.rows,
  });
}

async function usersList(req: RequestLike, res: ResponseLike): Promise<void> {
  const pool = getPool();
  const search = String(queryValue(req, 'query') ?? '').trim().slice(0, 100);
  const limit = clampInt(queryValue(req, 'limit'), 25, 1, 100);
  const offset = clampInt(queryValue(req, 'offset'), 0, 0, 100_000);

  const [rows, total] = await Promise.all([
    pool.query(
      `SELECT u.id, u.name, u.email, u.level, u.topics, u.last_login_at, u.created_at,
              COALESCE(a.attempts, 0)::int AS attempts,
              COALESCE(a.passes, 0)::int AS passes,
              COALESCE(p.mastered, 0)::int AS mastered,
              COALESCE(p.tracked, 0)::int AS tracked_concepts
         FROM users u
         LEFT JOIN (
           SELECT user_id,
                  COUNT(*)::int AS attempts,
                  COUNT(*) FILTER (WHERE passed)::int AS passes
             FROM user_attempts
            GROUP BY user_id
         ) a ON a.user_id = u.id
         LEFT JOIN (
           SELECT user_id,
                  COUNT(*) FILTER (WHERE state = 'mastered')::int AS mastered,
                  COUNT(*) FILTER (WHERE state <> 'not_started')::int AS tracked
             FROM user_concept_progress
            GROUP BY user_id
         ) p ON p.user_id = u.id
        WHERE ($1 = '' OR u.email ILIKE '%' || $1 || '%' OR u.name ILIKE '%' || $1 || '%')
        ORDER BY u.created_at DESC
        LIMIT $2 OFFSET $3`,
      [search, limit, offset],
    ),
    pool.query(
      `SELECT COUNT(*)::int AS total
         FROM users
        WHERE ($1 = '' OR email ILIKE '%' || $1 || '%' OR name ILIKE '%' || $1 || '%')`,
      [search],
    ),
  ]);

  json(res, 200, {
    users: rows.rows,
    pagination: {
      total: Number(total.rows[0]?.total || 0),
      limit,
      offset,
      query: search,
    },
  });
}

async function userDetail(req: RequestLike, res: ResponseLike, idParam?: string): Promise<void> {
  const id = String(idParam ?? queryValue(req, 'id') ?? '').trim();
  if (!isUuid(id)) return json(res, 422, { error: 'User id tidak valid' });
  const pool = getPool();
  const [userResult, progressResult, attemptsResult] = await Promise.all([
    pool.query(
      `SELECT id, name, email, level, topics, last_login_at, created_at, updated_at
         FROM users WHERE id = $1`,
      [id],
    ),
    pool.query(
      `SELECT concept_id, state::text AS state, attempts, passes, best_score,
              interval_minutes, ease_factor, repetitions, last_reviewed, last_evaluated_at
         FROM user_concept_progress
        WHERE user_id = $1
        ORDER BY attempts DESC, best_score ASC
        LIMIT 100`,
      [id],
    ),
    pool.query(
      `SELECT concept_id, question, answer, score, passed, evaluated_at
         FROM user_attempts
        WHERE user_id = $1
        ORDER BY evaluated_at DESC
        LIMIT 50`,
      [id],
    ),
  ]);
  const user = userResult.rows[0];
  if (!user) return json(res, 404, { error: 'Pengguna tidak ditemukan' });
  return json(res, 200, {
    user,
    progress: progressResult.rows,
    recent_attempts: attemptsResult.rows,
  });
}

export default async function handler(req: RequestLike, res: ResponseLike): Promise<void> {
  try {
    const { action, id } = resolvePlatformTarget(req);
    const method = (req.method || 'GET').toUpperCase();
    if (method !== 'GET') return json(res, 405, { error: 'Method not allowed' });
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    switch (action) {
      case 'overview':
        return await overview(res);
      case 'users':
        return await usersList(req, res);
      case 'user':
        return await userDetail(req, res, id);
      default:
        return json(res, 404, { error: 'Unknown platform action' });
    }
  } catch (error) {
    console.error('platform handler failed', error);
    return json(res, 500, { error: 'Terjadi kesalahan pada server platform' });
  }
}
