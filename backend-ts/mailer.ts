import { createTransport } from 'nodemailer';

declare const process: { env: Record<string, string | undefined> };

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export type ResendConfig = { kind: 'resend'; apiKey: string; from: string };
export type BrevoConfig = { kind: 'brevo'; apiKey: string; from: string };
export type SmtpConfig = {
  kind: 'smtp';
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
};
export type MailConfig = ResendConfig | BrevoConfig | SmtpConfig;

function envValue(env: Record<string, string | undefined>, key: string): string {
  return String(env[key] ?? '').trim();
}

export function parseMailFrom(raw: string): { name: string; email: string } {
  const value = raw.trim();
  const match = value.match(/^\s*(.*?)\s*<([^<>]+)>\s*$/);
  if (match) {
    const name = match[1].replace(/^["']|["']$/g, '').trim() || 'Domain';
    return { name, email: match[2].trim() };
  }
  return { name: 'Domain', email: value };
}

/**
 * Picks the first configured free email provider:
 * Resend (HTTPS) -> Brevo (HTTPS) -> SMTP/Gmail.
 */
export function resolveMailConfig(
  env: Record<string, string | undefined> = process.env,
): MailConfig | null {
  const resendKey = envValue(env, 'RESEND_API_KEY');
  if (resendKey) {
    return {
      kind: 'resend',
      apiKey: resendKey,
      from: envValue(env, 'MAIL_FROM') || 'Domain <onboarding@resend.dev>',
    };
  }

  const brevoKey = envValue(env, 'BREVO_API_KEY');
  if (brevoKey) {
    const from = envValue(env, 'MAIL_FROM') || envValue(env, 'BREVO_SENDER_EMAIL');
    if (!from) throw new Error('MAIL_FROM belum diatur untuk Brevo');
    return { kind: 'brevo', apiKey: brevoKey, from };
  }

  const user = envValue(env, 'SMTP_USER') || envValue(env, 'GMAIL_USER');
  const pass = envValue(env, 'SMTP_PASS') || envValue(env, 'GMAIL_APP_PASSWORD');
  if (user && pass) {
    const rawPort = Number(envValue(env, 'SMTP_PORT') || 465);
    const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 465;
    const secureRaw = envValue(env, 'SMTP_SECURE').toLowerCase();
    const secure = secureRaw ? secureRaw !== 'false' && secureRaw !== '0' : port === 465;
    const host = envValue(env, 'SMTP_HOST') || 'smtp.gmail.com';
    return {
      kind: 'smtp',
      host,
      port,
      secure,
      user,
      pass,
      from: envValue(env, 'MAIL_FROM') || `Domain <${user}>`,
    };
  }

  return null;
}

async function sendWithResend(config: ResendConfig, message: MailMessage): Promise<void> {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(8000),
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: config.from,
      to: [message.to],
      subject: message.subject,
      text: message.text,
      html: message.html,
    }),
  });
  if (!response.ok) throw new Error(`Resend gagal (${response.status})`);
}

async function sendWithBrevo(config: BrevoConfig, message: MailMessage): Promise<void> {
  const sender = parseMailFrom(config.from);
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    signal: AbortSignal.timeout(8000),
    headers: {
      'api-key': config.apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender,
      to: [{ email: message.to }],
      subject: message.subject,
      textContent: message.text,
      htmlContent: message.html,
    }),
  });
  if (!response.ok) throw new Error(`Brevo gagal (${response.status})`);
}

async function sendWithSmtp(config: SmtpConfig, message: MailMessage): Promise<void> {
  const transport = createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: { user: config.user, pass: config.pass },
    connectionTimeout: 4000,
    greetingTimeout: 4000,
    socketTimeout: 6000,
  });
  try {
    await transport.sendMail({
      from: config.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  } finally {
    transport.close();
  }
}

export async function sendMail(
  message: MailMessage,
  env: Record<string, string | undefined> = process.env,
): Promise<void> {
  const config = resolveMailConfig(env);
  if (!config) {
    throw new Error('Email provider belum dikonfigurasi');
  }
  if (config.kind === 'resend') return sendWithResend(config, message);
  if (config.kind === 'brevo') return sendWithBrevo(config, message);
  return sendWithSmtp(config, message);
}
