import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import {
  DUMMY_PASSWORD_HASH,
  authResponse,
  clientKey,
  hashPassword,
  hashRefreshToken,
  isAdminEmail,
  parseBody,
  signJwt,
  verifyJwt,
  verifyPassword,
} from '../backend-ts/security';
import {
  isUuid,
  validateAnswer,
  validateEmail,
  validateLevel,
  validateName,
  validatePassword,
  validateTopics,
} from '../backend-ts/validation';

const SECRET = 'unit-test-secret-at-least-32-characters!';

beforeEach(() => {
  process.env.JWT_SECRET = SECRET;
  process.env.NODE_ENV = 'test';
  process.env.ADMIN_EMAILS = 'admin@example.com, Owner@Example.com';
  delete process.env.JWT_TTL;
});

test('JWT round-trip keeps subject and custom claims', () => {
  const token = signJwt('11111111-1111-4111-8111-111111111111', { name: 'Ayu', level: 'basic' });
  const payload = verifyJwt(token);
  assert.ok(payload);
  assert.equal(payload.sub, '11111111-1111-4111-8111-111111111111');
  assert.equal(payload.name, 'Ayu');
  assert.equal(payload.level, 'basic');
  assert.equal(payload.iss, 'domain-api');
  assert.equal(typeof payload.jti, 'string');
});

test('JWT rejects tampering and malformed tokens', () => {
  const token = signJwt('11111111-1111-4111-8111-111111111111');
  const [header, payload, signature] = token.split('.');
  const forgedPayload = Buffer.from(
    JSON.stringify({ sub: '22222222-2222-4222-8222-222222222222', exp: 9_999_999_999 }),
  ).toString('base64url');
  assert.equal(verifyJwt(`${header}.${forgedPayload}.${signature}`), null);
  assert.equal(verifyJwt(`${header}.${payload}.${signature.slice(0, -2)}`), null);
  assert.equal(verifyJwt('not-a-jwt'), null);
  assert.equal(verifyJwt(`${header}.${payload}.${signature}.extra`), null);
});

test('JWT rejects expired and alg=none tokens', () => {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub: '11111111-1111-4111-8111-111111111111', exp: 1 })).toString(
    'base64url',
  );
  const sig = createHmac('sha256', SECRET).update(`${header}.${payload}`).digest('base64url');
  assert.equal(verifyJwt(`${header}.${payload}.${sig}`), null);

  const noneHeader = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const future = Buffer.from(
    JSON.stringify({ sub: '11111111-1111-4111-8111-111111111111', exp: 9_999_999_999 }),
  ).toString('base64url');
  assert.equal(verifyJwt(`${noneHeader}.${future}.`), null);
});

test('JWT signer cannot be tricked into overriding fixed claims', () => {
  const token = signJwt('11111111-1111-4111-8111-111111111111', {
    sub: '22222222-2222-4222-8222-222222222222',
    exp: 1,
    iss: 'evil',
    role: 'admin',
  });
  const payload = verifyJwt(token);
  assert.ok(payload);
  assert.equal(payload.sub, '11111111-1111-4111-8111-111111111111');
  assert.equal(payload.iss, 'domain-api');
  assert.equal(payload.role, 'admin');
  assert.ok((payload.exp as number) > Math.floor(Date.now() / 1000));
});

test('JWT rejects tokens without expiry, missing issuer, or foreign issuer', () => {
  const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const header = b64({ alg: 'HS256', typ: 'JWT' });
  const sign = (payload: unknown) => {
    const body = b64(payload);
    const sig = createHmac('sha256', SECRET).update(`${header}.${body}`).digest('base64url');
    return `${header}.${body}.${sig}`;
  };
  const future = Math.floor(Date.now() / 1000) + 300;
  assert.equal(verifyJwt(sign({ sub: 'u', iss: 'domain-api' })), null);
  assert.equal(verifyJwt(sign({ sub: 'u', exp: future })), null);
  assert.equal(verifyJwt(sign({ sub: 'u', iss: 'evil', exp: future })), null);
  const futureNbf = sign({ sub: 'u', iss: 'domain-api', exp: future, nbf: future + 600 });
  assert.equal(verifyJwt(futureNbf), null);
  assert.ok(verifyJwt(sign({ sub: 'u', iss: 'domain-api', exp: future })));
});

test('refresh tokens are stored hashed and client identity prefers proxy headers', () => {
  const token = 'refresh-token-example';
  const hashed = hashRefreshToken(token);
  assert.match(hashed, /^[0-9a-f]{64}$/);
  assert.equal(hashRefreshToken(token), hashed);
  assert.notEqual(hashRefreshToken(`${token}x`), hashed);

  const base = { headers: {}, query: {} };
  assert.equal(
    clientKey({
      ...base,
      headers: { 'x-real-ip': '203.0.113.9', 'x-forwarded-for': '10.0.0.1, 10.0.0.2' },
    }),
    '203.0.113.9',
  );
  assert.equal(
    clientKey({ ...base, headers: { 'x-forwarded-for': '10.0.0.1, 10.0.0.2' } }),
    '10.0.0.2',
  );
  assert.equal(clientKey(base), 'local');
});

test('password hashing uses scrypt and rejects wrong passwords', () => {
  const hashed = hashPassword('rahasia-panjang-123');
  assert.match(hashed, /^scrypt\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
  assert.equal(verifyPassword('rahasia-panjang-123', hashed), true);
  assert.equal(verifyPassword('rahasia-panjang-124', hashed), false);
  assert.equal(verifyPassword('x', 'bcrypt$abc$def'), false);
  assert.equal(verifyPassword('x', 'scrypt$$'), false);
  assert.equal(verifyPassword('x', DUMMY_PASSWORD_HASH), false);
});

test('authResponse exposes the public token contract', () => {
  const response = authResponse(
    { id: '11111111-1111-4111-8111-111111111111', name: 'Ayu', email: 'ayu@example.com', level: 'basic', topics: ['html'] },
    'access',
    'refresh',
  );
  assert.equal(response.token_type, 'bearer');
  assert.equal(response.access_token, 'access');
  assert.equal(response.refresh_token, 'refresh');
  assert.equal(response.expires_in, 900);
  assert.deepEqual(response.user, {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Ayu',
    email: 'ayu@example.com',
    level: 'basic',
    topics: ['html'],
    code_learning: true,
  });
});

test('admin email matching is case-insensitive and exact', () => {
  assert.equal(isAdminEmail('ADMIN@example.com'), true);
  assert.equal(isAdminEmail('owner@example.com'), true);
  assert.equal(isAdminEmail('owner@example.com.evil'), false);
  assert.equal(isAdminEmail(null), false);
});

test('request body parsing handles objects, strings and invalid JSON', () => {
  const base = { headers: {}, query: {} };
  assert.deepEqual(parseBody({ ...base, body: { a: 1 } }), { a: 1 });
  assert.deepEqual(parseBody({ ...base, body: '{"a":2}' }), { a: 2 });
  assert.deepEqual(parseBody({ ...base, body: '{oops' }), {});
  assert.deepEqual(parseBody({ ...base, body: '[]' }), {});
});

test('validation accepts clean input', () => {
  assert.deepEqual(validateName('  Ayu   Lestari '), { ok: true, value: 'Ayu Lestari' });
  assert.deepEqual(validateEmail(' Ayu@Example.com '), { ok: true, value: 'ayu@example.com' });
  assert.deepEqual(validatePassword('12345678'), { ok: true, value: '12345678' });
  assert.deepEqual(validateLevel('BEGINNER'), { ok: true, value: 'beginner' });
  assert.deepEqual(validateTopics(['html', 'css', 'html']), { ok: true, value: ['html', 'css'] });
  assert.deepEqual(validateAnswer('  jawaban  '), { ok: true, value: 'jawaban' });
  assert.equal(isUuid('11111111-1111-4111-8111-111111111111'), true);
});

test('validation rejects hostile or malformed input', () => {
  assert.equal(validateName('A').ok, false);
  assert.equal(validateEmail('bukan-email').ok, false);
  assert.equal(validatePassword('pendek').ok, false);
  assert.equal(validateLevel('owner').ok, false);
  assert.equal(validateTopics('html').ok, false);
  assert.equal(validateTopics(Array.from({ length: 13 }, (_, i) => `t${i}`)).ok, false);
  assert.equal(validateAnswer('   ').ok, false);
  assert.equal(validateAnswer('x'.repeat(4001)).ok, false);
  assert.equal(isUuid('1; DROP TABLE users'), false);
});
