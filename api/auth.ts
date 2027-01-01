import { randomUUID } from 'node:crypto';
import { getPool } from '../backend-ts/db.js';
import {
  DUMMY_PASSWORD_HASH,
  type RequestLike,
  type ResponseLike,
  actionFromRequest,
  authResponse,
  bearerToken,
  currentUserId,
  hashPassword,
  hashRefreshToken,
  issueRefreshToken,
  json,
  newRefreshToken,
  parseBody,
  publicUser,
  revokeOldRefreshTokens,
  signJwt,
  verifyJwt,
  verifyPassword,
} from '../backend-ts/security.js';
import { enforceRateLimit } from '../backend-ts/rate-limit.js';
import { sendMail } from '../backend-ts/mailer.js';
import {
  buildResetEmail,
  generateResetCode,
  hashResetCode,
  isValidResetCode,
  normalizeResetCode,
} from '../backend-ts/password-reset.js';
import {
  isUuid,
  validateEmail,
  validateLevel,
  validateName,
  validatePassword,
  validateTopics,
} from '../backend-ts/validation.js';

declare const console: { error: (...args: unknown[]) => void };

const USER_COLUMNS = `id, name, email, password_hash, level, topics, last_login_at, created_at, updated_at`;

async function findUserByEmail(email: string) {
  const result = await getPool().query(
    `SELECT ${USER_COLUMNS} FROM users WHERE email = $1`,
    [email],
  );
  return result.rows[0] ?? null;
}

async function findUserById(id: string) {
  const result = await getPool().query(
    `SELECT ${USER_COLUMNS} FROM users WHERE id = $1`,
    [id],
  );
  return result.rows[0] ?? null;
}

function signedClaims(user: Record<string, any>): Record<string, unknown> {
  return {
    name: user.name,
    level: user.level,
    topics: Array.isArray(user.topics) ? user.topics : [],
  };
}

function requireUser(req: RequestLike, res: ResponseLike): string | null {
  const userId = currentUserId(req);
  if (!userId) {
    json(res, 401, { error: 'authentication required' });
    return null;
  }
  return userId;
}

function methodNotAllowed(res: ResponseLike): void {
  json(res, 405, { error: 'Method not allowed' });
}

async function handleRegister(req: RequestLike, res: ResponseLike, method: string): Promise<void> {
  if (method !== 'POST') return methodNotAllowed(res);
  const body = parseBody(req);
  if (!(await enforceRateLimit(req, res, { bucket: 'register', limit: 20, windowSeconds: 3600 }))) {
    return;
  }
  const name = validateName(body.name);
  if (!name.ok) return json(res, 422, { error: name.error });
  const email = validateEmail(body.email);
  if (!email.ok) return json(res, 422, { error: email.error });
  const password = validatePassword(body.password);
  if (!password.ok) return json(res, 422, { error: password.error });

  const pool = getPool();
  if (await findUserByEmail(email.value)) {
    return json(res, 409, { error: 'Email sudah terdaftar' });
  }

  try {
    const inserted = await pool.query(
      `INSERT INTO users (id, name, email, password_hash, level, topics)
       VALUES ($1, $2, $3, $4, 'beginner', '[]'::jsonb)
       RETURNING ${USER_COLUMNS}`,
      [randomUUID(), name.value, email.value, hashPassword(password.value)],
    );
    const user = inserted.rows[0];
    const accessToken = signJwt(String(user.id), signedClaims(user));
    const refreshToken = await issueRefreshToken(pool, String(user.id));
    return json(res, 201, authResponse(user, accessToken, refreshToken));
  } catch (error) {
    if ((error as { code?: string }).code === '23505') {
      return json(res, 409, { error: 'Email sudah terdaftar' });
    }
    throw error;
  }
}

async function handleLogin(req: RequestLike, res: ResponseLike, method: string): Promise<void> {
  if (method !== 'POST') return methodNotAllowed(res);
  const body = parseBody(req);
  if (!(await enforceRateLimit(req, res, { bucket: 'login-ip', limit: 60, windowSeconds: 300 }))) {
    return;
  }
  const throttleEmail = String(body.email ?? '').trim().toLowerCase().slice(0, 255);
  if (
    throttleEmail &&
    !(await enforceRateLimit(req, res, {
      bucket: 'login-email',
      limit: 20,
      windowSeconds: 900,
      subject: throttleEmail,
    }))
  ) {
    return;
  }
  const email = validateEmail(body.email);
  const password = String(body.password ?? '');
  if (!email.ok || !password) {
    return json(res, 401, { error: 'Email atau kata sandi salah' });
  }

  const user = await findUserByEmail(email.value);
  const valid = verifyPassword(password, user?.password_hash ?? DUMMY_PASSWORD_HASH);
  if (!user || !valid) {
    return json(res, 401, { error: 'Email atau kata sandi salah' });
  }

  const pool = getPool();
  await pool.query('UPDATE users SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1', [
    user.id,
  ]);
  const accessToken = signJwt(String(user.id), signedClaims(user));
  const refreshToken = await issueRefreshToken(pool, String(user.id));
  return json(res, 200, authResponse(user, accessToken, refreshToken));
}

async function handleRefresh(req: RequestLike, res: ResponseLike, method: string): Promise<void> {
  if (method !== 'POST') return methodNotAllowed(res);
  const body = parseBody(req);
  const token = String(body.refresh_token ?? '').trim();
  if (!token) return json(res, 401, { error: 'Refresh token tidak valid' });
  if (!(await enforceRateLimit(req, res, { bucket: 'refresh', limit: 300, windowSeconds: 900 }))) {
    return;
  }

  const tokenHash = hashRefreshToken(token);
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query(
      `SELECT id, user_id, token, expires_at, revoked_at
         FROM refresh_tokens
        WHERE token = $1
        FOR UPDATE`,
      [tokenHash],
    );
    const stored = found.rows[0];

    if (stored && stored.revoked_at) {
      // Reuse of an already-rotated/revoked token means it was copied. Ignore
      // the first minute so two tabs refreshing at once do not log the user
      // out, then revoke every active session for this user. Either way the
      // replayed token itself never yields a new session.
      const revokedAgoMs = Date.now() - new Date(stored.revoked_at).getTime();
      if (revokedAgoMs > 60_000) {
        await client.query(
          `UPDATE refresh_tokens
              SET revoked_at = NOW()
            WHERE user_id = $1 AND revoked_at IS NULL`,
          [stored.user_id],
        );
      }
      await client.query('COMMIT');
      return json(res, 401, { error: 'Sesi tidak valid, silakan login lagi' });
    }
    if (!stored || new Date(stored.expires_at).getTime() <= Date.now()) {
      await client.query('ROLLBACK');
      return json(res, 401, { error: 'Refresh token tidak valid atau kedaluwarsa' });
    }

    const nextToken = newRefreshToken();
    const nextHash = hashRefreshToken(nextToken);
    await client.query(
      `UPDATE refresh_tokens
          SET revoked_at = NOW(), replaced_by_token = $2
        WHERE id = $1`,
      [stored.id, nextHash],
    );
    await client.query(
      `INSERT INTO refresh_tokens (id, user_id, token, expires_at)
       VALUES ($1, $2, $3, NOW() + INTERVAL '30 days')`,
      [randomUUID(), stored.user_id, nextHash],
    );
    const userResult = await client.query(
      `SELECT ${USER_COLUMNS} FROM users WHERE id = $1`,
      [stored.user_id],
    );
    const user = userResult.rows[0];
    if (!user) {
      await client.query('ROLLBACK');
      return json(res, 401, { error: 'Pengguna tidak ditemukan' });
    }
    await client.query('COMMIT');

    await revokeOldRefreshTokens(pool, String(user.id));
    const accessToken = signJwt(String(user.id), signedClaims(user));
    return json(res, 200, authResponse(user, accessToken, nextToken));
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function handleLogout(req: RequestLike, res: ResponseLike, method: string): Promise<void> {
  if (method !== 'POST') return methodNotAllowed(res);
  const body = parseBody(req);
  const refreshToken = String(body.refresh_token ?? '').trim();
  if (refreshToken) {
    await getPool().query(
      `UPDATE refresh_tokens SET revoked_at = NOW()
        WHERE token = $1 AND revoked_at IS NULL`,
      [hashRefreshToken(refreshToken)],
    );
  }
  res.statusCode = 204;
  res.end();
}

async function handleMe(req: RequestLike, res: ResponseLike, method: string): Promise<void> {
  if (method !== 'GET') return methodNotAllowed(res);
  const userId = requireUser(req, res);
  if (!userId) return;
  const user = await findUserById(userId);
  if (!user) return json(res, 401, { error: 'Pengguna tidak ditemukan' });
  return json(res, 200, publicUser(user));
}

async function handleSessions(req: RequestLike, res: ResponseLike, method: string): Promise<void> {
  if (method !== 'GET') return methodNotAllowed(res);
  const userId = requireUser(req, res);
  if (!userId) return;
  const result = await getPool().query(
    `SELECT id, created_at, expires_at, revoked_at,
            replaced_by_token IS NOT NULL AS rotated,
            (revoked_at IS NULL AND expires_at > NOW()) AS active
       FROM refresh_tokens
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT 20`,
    [userId],
  );
  return json(res, 200, { sessions: result.rows });
}

async function handleRevokeSession(
  req: RequestLike,
  res: ResponseLike,
  method: string,
): Promise<void> {
  if (method !== 'POST') return methodNotAllowed(res);
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = parseBody(req);
  const sessionId = String(body.session_id ?? '').trim();
  if (!isUuid(sessionId)) return json(res, 422, { error: 'Session id tidak valid' });
  const result = await getPool().query(
    `UPDATE refresh_tokens
        SET revoked_at = NOW()
      WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL
      RETURNING id`,
    [sessionId, userId],
  );
  if (result.rowCount === 0) return json(res, 404, { error: 'Sesi tidak ditemukan' });
  return json(res, 200, { ok: true });
}

async function handleChangePassword(
  req: RequestLike,
  res: ResponseLike,
  method: string,
): Promise<void> {
  if (method !== 'POST') return methodNotAllowed(res);
  const userId = requireUser(req, res);
  if (!userId) return;
  if (
    !(await enforceRateLimit(req, res, {
      bucket: 'change-password',
      limit: 10,
      windowSeconds: 900,
      subject: userId,
    }))
  ) {
    return;
  }
  const body = parseBody(req);
  const currentPassword = String(body.current_password ?? '');
  const nextPassword = validatePassword(body.new_password, 'Kata sandi baru');
  if (!nextPassword.ok) return json(res, 422, { error: nextPassword.error });

  const nextPasswordHash = hashPassword(nextPassword.value);
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query(
      'SELECT password_hash FROM users WHERE id = $1 FOR UPDATE',
      [userId],
    );
    const currentHash = found.rows[0]?.password_hash;
    if (!currentHash || !verifyPassword(currentPassword, currentHash)) {
      await client.query('ROLLBACK');
      return json(res, 401, { error: 'Kata sandi saat ini salah' });
    }
    await client.query('UPDATE users SET password_hash = $2, updated_at = NOW() WHERE id = $1', [
      userId,
      nextPasswordHash,
    ]);
    await client.query(
      `UPDATE refresh_tokens SET revoked_at = NOW()
        WHERE user_id = $1 AND revoked_at IS NULL`,
      [userId],
    );
    await client.query('COMMIT');
    return json(res, 200, { ok: true });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function handleProfile(req: RequestLike, res: ResponseLike, method: string): Promise<void> {
  if (method !== 'POST') return methodNotAllowed(res);
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = parseBody(req);

  const current = await findUserById(userId);
  if (!current) return json(res, 401, { error: 'Pengguna tidak ditemukan' });

  let name = String(current.name);
  if (body.name !== undefined) {
    const parsed = validateName(body.name);
    if (!parsed.ok) return json(res, 422, { error: parsed.error });
    name = parsed.value;
  }

  let level = String(current.level);
  if (body.level !== undefined) {
    const parsed = validateLevel(body.level);
    if (!parsed.ok) return json(res, 422, { error: parsed.error });
    level = parsed.value;
  }

  let topics: string[] = Array.isArray(current.topics) ? current.topics : [];
  if (body.topics !== undefined) {
    const parsed = validateTopics(body.topics);
    if (!parsed.ok) return json(res, 422, { error: parsed.error });
    topics = parsed.value;
  }

  const updated = await getPool().query(
    `UPDATE users
        SET name = $2, level = $3, topics = $4::jsonb, updated_at = NOW()
      WHERE id = $1
      RETURNING ${USER_COLUMNS}`,
    [userId, name, level, JSON.stringify(topics)],
  );
  const user = updated.rows[0];
  return json(res, 200, {
    user: publicUser(user),
    access_token: signJwt(String(user.id), signedClaims(user)),
  });
}

async function handleForgotPassword(req: RequestLike, res: ResponseLike, method: string): Promise<void> {
  if (method !== 'POST') return methodNotAllowed(res);
  const body = parseBody(req);
  const email = validateEmail(body.email);
  if (!email.ok) return json(res, 422, { error: email.error });

  if (
    !(await enforceRateLimit(req, res, {
      bucket: 'forgot-password-ip',
      limit: 5,
      windowSeconds: 3600,
    }))
  ) {
    return;
  }
  if (
    !(await enforceRateLimit(req, res, {
      bucket: 'forgot-password-email',
      limit: 3,
      windowSeconds: 900,
      subject: email.value,
    }))
  ) {
    return;
  }

  const pool = getPool();
  const user = await findUserByEmail(email.value);
  if (user) {
    const code = generateResetCode();
    const tokenHash = hashResetCode(code);
    const client = await pool.connect();
    try {
      // Serialize concurrent requests for the same account so exactly one
      // unused reset token can exist at a time.
      await client.query('BEGIN');
      await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [user.id]);
      await client.query(
        `UPDATE password_reset_tokens
            SET used_at = NOW()
          WHERE user_id = $1 AND used_at IS NULL`,
        [user.id],
      );
      await client.query(
        `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, NOW() + INTERVAL '1 hour')`,
        [user.id, tokenHash],
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    try {
      const mail = buildResetEmail(code);
      await sendMail({ to: email.value, ...mail });
    } catch (error) {
      // Never log the code or reveal whether the email exists.
      console.error('password reset email failed', (error as Error)?.message || 'unknown error');
      try {
        await pool.query(
          `UPDATE password_reset_tokens SET used_at = NOW() WHERE token_hash = $1`,
          [tokenHash],
        );
      } catch {
        // Best-effort cleanup; the token already expires automatically.
      }
    }
  }

  return json(res, 200, {
    ok: true,
    message: 'Jika email terdaftar, kode reset sudah dikirim.',
  });
}

async function handleResetPassword(req: RequestLike, res: ResponseLike, method: string): Promise<void> {
  if (method !== 'POST') return methodNotAllowed(res);
  const body = parseBody(req);
  const code = normalizeResetCode(body.code);
  if (!isValidResetCode(code)) {
    return json(res, 422, { error: 'Kode reset harus 32 karakter' });
  }
  const nextPassword = validatePassword(body.new_password, 'Kata sandi baru');
  if (!nextPassword.ok) {
    return json(res, 422, { error: nextPassword.error });
  }
  if (
    !(await enforceRateLimit(req, res, {
      bucket: 'reset-password',
      limit: 10,
      windowSeconds: 900,
    }))
  ) {
    return;
  }

  const tokenHash = hashResetCode(code);
  const passwordHash = hashPassword(nextPassword.value);
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const candidate = await client.query(
      `SELECT user_id
         FROM password_reset_tokens
        WHERE token_hash = $1
          AND used_at IS NULL
          AND expires_at > NOW()`,
      [tokenHash],
    );
    const candidateUserId = candidate.rows[0]?.user_id;
    if (!candidateUserId) {
      await client.query('ROLLBACK');
      return json(res, 400, { error: 'Kode reset tidak valid atau sudah kedaluwarsa' });
    }
    // Lock the user row first (same order as forgot-password) so concurrent
    // reset/forgot requests serialize instead of deadlocking on token rows.
    const lockedUser = await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [
      candidateUserId,
    ]);
    if (lockedUser.rowCount === 0) {
      await client.query('ROLLBACK');
      return json(res, 400, { error: 'Kode reset tidak valid atau sudah kedaluwarsa' });
    }
    const found = await client.query(
      `SELECT id, user_id
         FROM password_reset_tokens
        WHERE token_hash = $1
          AND used_at IS NULL
          AND expires_at > NOW()
        FOR UPDATE`,
      [tokenHash],
    );
    const token = found.rows[0];
    if (!token) {
      await client.query('ROLLBACK');
      return json(res, 400, { error: 'Kode reset tidak valid atau sudah kedaluwarsa' });
    }

    await client.query(
      `UPDATE users
          SET password_hash = $2, updated_at = NOW()
        WHERE id = $1`,
      [token.user_id, passwordHash],
    );
    await client.query(
      `UPDATE password_reset_tokens
          SET used_at = NOW()
        WHERE user_id = $1 AND used_at IS NULL`,
      [token.user_id],
    );
    await client.query(
      `UPDATE refresh_tokens
          SET revoked_at = NOW()
        WHERE user_id = $1 AND revoked_at IS NULL`,
      [token.user_id],
    );
    await client.query('COMMIT');
    return json(res, 200, {
      ok: true,
      message: 'Kata sandi berhasil direset. Silakan masuk.',
    });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function handleVerify(req: RequestLike, res: ResponseLike, method: string): Promise<void> {
  if (method !== 'GET' && method !== 'POST') return methodNotAllowed(res);
  const token = bearerToken(req);
  const payload = token ? verifyJwt(token) : null;
  if (!payload) return json(res, 401, { valid: false });
  return json(res, 200, { valid: true, sub: payload.sub });
}

export default async function handler(req: RequestLike, res: ResponseLike): Promise<void> {
  try {
    const action = actionFromRequest(req);
    const method = (req.method || 'GET').toUpperCase();
    switch (action) {
      case 'register':
        return await handleRegister(req, res, method);
      case 'login':
        return await handleLogin(req, res, method);
      case 'refresh':
        return await handleRefresh(req, res, method);
      case 'logout':
        return await handleLogout(req, res, method);
      case 'me':
        return await handleMe(req, res, method);
      case 'sessions':
        return await handleSessions(req, res, method);
      case 'revoke_session':
        return await handleRevokeSession(req, res, method);
      case 'change_password':
        return await handleChangePassword(req, res, method);
      case 'forgot_password':
        return await handleForgotPassword(req, res, method);
      case 'reset_password':
        return await handleResetPassword(req, res, method);
      case 'profile':
        return await handleProfile(req, res, method);
      case 'verify':
        return await handleVerify(req, res, method);
      default:
        return json(res, 404, { error: 'Unknown auth action' });
    }
  } catch (error) {
    console.error('auth handler failed', error);
    if (!res.statusCode || res.statusCode === 200) {
      return json(res, 500, { error: 'Terjadi kesalahan pada server auth' });
    }
  }
}
