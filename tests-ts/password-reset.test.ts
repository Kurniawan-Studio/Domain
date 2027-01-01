import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  RESET_CODE_ALPHABET,
  RESET_CODE_LENGTH,
  buildResetEmail,
  generateResetCode,
  hashResetCode,
  isValidResetCode,
  normalizeResetCode,
} from '../backend-ts/password-reset';
import { parseMailFrom, resolveMailConfig, sendMail } from '../backend-ts/mailer';

test('reset codes are 32 random characters from the safe alphabet', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 200; i += 1) {
    const code = generateResetCode();
    assert.equal(code.length, RESET_CODE_LENGTH);
    assert.match(code, /^[A-Z2-9]{32}$/);
    for (const char of code) assert.ok(RESET_CODE_ALPHABET.includes(char));
    seen.add(code);
  }
  assert.equal(seen.size, 200);
});

test('reset code normalization and format validation handle pasted codes', () => {
  const code = generateResetCode();
  const spaced = `  ${code.slice(0, 16).toLowerCase()}\n ${code.slice(16)}  `;
  assert.equal(normalizeResetCode(spaced), code);
  assert.equal(isValidResetCode(normalizeResetCode(spaced)), true);
  assert.equal(isValidResetCode('A'.repeat(31)), false);
  assert.equal(isValidResetCode('A'.repeat(33)), false);
  assert.equal(isValidResetCode(`${'A'.repeat(31)}-`), false);
  assert.equal(isValidResetCode(''), false);
});

test('reset codes are stored only as stable SHA-256 hashes', () => {
  const code = generateResetCode();
  const expected = createHash('sha256').update(code, 'utf8').digest('hex');
  assert.equal(hashResetCode(code), expected);
  assert.equal(hashResetCode(` ${code.slice(0, 8).toLowerCase()} ${code.slice(8)} `), expected);
  assert.match(hashResetCode(code), /^[0-9a-f]{64}$/);
  assert.notEqual(hashResetCode(code), hashResetCode(generateResetCode()));
});

test('reset email contains the code and one-hour single-use guidance', () => {
  const code = generateResetCode();
  const mail = buildResetEmail(code);
  assert.match(mail.subject, /reset kata sandi/i);
  assert.ok(mail.text.includes(code));
  assert.match(mail.text, /1 jam/);
  assert.ok(mail.html.includes(code));
  assert.match(mail.html, /32 karakter/);
});

test('mail provider config selects free providers by priority', () => {
  assert.equal(resolveMailConfig({}), null);
  assert.equal(
    resolveMailConfig({ GMAIL_APP_PASSWORD: 'only-password' }),
    null,
  );

  const resend = resolveMailConfig({ RESEND_API_KEY: 're_test', GMAIL_USER: 'a@b.com', GMAIL_APP_PASSWORD: 'x' });
  assert.deepEqual(resend, {
    kind: 'resend',
    apiKey: 're_test',
    from: 'Domain <onboarding@resend.dev>',
  });

  const brevo = resolveMailConfig({
    BREVO_API_KEY: 'xkeysib-test',
    MAIL_FROM: 'Domain <halo@example.com>',
    GMAIL_USER: 'a@b.com',
    GMAIL_APP_PASSWORD: 'x',
  });
  assert.deepEqual(brevo, {
    kind: 'brevo',
    apiKey: 'xkeysib-test',
    from: 'Domain <halo@example.com>',
  });
  assert.throws(() => resolveMailConfig({ BREVO_API_KEY: 'xkeysib-test' }));

  const gmail = resolveMailConfig({ GMAIL_USER: 'sender@gmail.com', GMAIL_APP_PASSWORD: 'app-pass' });
  assert.deepEqual(gmail, {
    kind: 'smtp',
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    user: 'sender@gmail.com',
    pass: 'app-pass',
    from: 'Domain <sender@gmail.com>',
  });

  const customSmtp = resolveMailConfig({
    SMTP_HOST: 'smtp.example.com',
    SMTP_PORT: '587',
    SMTP_SECURE: 'false',
    SMTP_USER: 'u',
    SMTP_PASS: 'p',
  });
  assert.ok(customSmtp && customSmtp.kind === 'smtp');
  assert.equal(customSmtp.host, 'smtp.example.com');
  assert.equal(customSmtp.port, 587);
  assert.equal(customSmtp.secure, false);
});

test('parseMailFrom handles name/address and bare addresses', () => {
  assert.deepEqual(parseMailFrom('Domain <halo@example.com>'), {
    name: 'Domain',
    email: 'halo@example.com',
  });
  assert.deepEqual(parseMailFrom('"Domain ID" <halo@example.com>'), {
    name: 'Domain ID',
    email: 'halo@example.com',
  });
  assert.deepEqual(parseMailFrom('halo@example.com'), { name: 'Domain', email: 'halo@example.com' });
});

test('sendMail posts reset mail through Resend and Brevo HTTPS APIs', async () => {
  const originalFetch = globalThis.fetch;
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  globalThis.fetch = (async (input: any, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    return new Response(JSON.stringify({ id: 'ok' }), { status: 200 });
  }) as typeof fetch;

  try {
    const message = {
      to: 'target@example.com',
      subject: 'Kode reset kata sandi Domain',
      text: 'kode',
      html: '<p>kode</p>',
    };

    await sendMail(message, { RESEND_API_KEY: 're_test', MAIL_FROM: 'Domain <halo@example.com>' });
    assert.equal(calls[0].url, 'https://api.resend.com/emails');
    assert.equal((calls[0].init?.headers as Record<string, string>).Authorization, 'Bearer re_test');
    assert.equal(JSON.parse(String(calls[0].init?.body)).to[0], 'target@example.com');

    await sendMail(message, { BREVO_API_KEY: 'xkeysib-test', MAIL_FROM: 'Domain <halo@example.com>' });
    assert.equal(calls[1].url, 'https://api.brevo.com/v3/smtp/email');
    assert.equal((calls[1].init?.headers as Record<string, string>)['api-key'], 'xkeysib-test');
    assert.deepEqual(JSON.parse(String(calls[1].init?.body)).sender, {
      name: 'Domain',
      email: 'halo@example.com',
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('sendMail rejects when no provider is configured or provider fails', async () => {
  await assert.rejects(
    sendMail(
      { to: 'target@example.com', subject: 's', text: 't', html: 'h' },
      {},
    ),
    /belum dikonfigurasi/,
  );

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response('nope', { status: 401 })) as typeof fetch;
  try {
    await assert.rejects(
      sendMail(
        { to: 'target@example.com', subject: 's', text: 't', html: 'h' },
        { RESEND_API_KEY: 're_bad' },
      ),
      /Resend gagal \(401\)/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
