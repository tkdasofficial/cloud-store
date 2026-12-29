import nodemailer from 'npm:nodemailer@6.9.16';

export interface SendHeavenEmailOptions {
  to: string;
  subject: string;
  text: string;
  html: string;
  senderName?: string;
}

const DEFAULT_SMTP_SENDER = 'noreply.heaven.auth@gmail.com';

export async function sendHeavenEmail(options: SendHeavenEmailOptions): Promise<void> {
  const rawAppPassword = Deno.env.get('GOOGLE_APP_PASSWORD') ?? '';
  const appPassword = rawAppPassword.replace(/\s+/g, '').trim();
  const smtpSender = DEFAULT_SMTP_SENDER;
  const senderLabel = (options.senderName ?? 'HEAVEN Cloud Store').trim() || 'HEAVEN Cloud Store';
  const errors: string[] = [];

  if (appPassword) {
    const smtpConfigs = [
      { port: 465, secure: true, requireTLS: false },
      { port: 587, secure: false, requireTLS: true },
    ];
    for (const cfg of smtpConfigs) {
      try {
        const transporter = nodemailer.createTransport({
          host: 'smtp.gmail.com',
          port: cfg.port,
          secure: cfg.secure,
          requireTLS: cfg.requireTLS,
          connectionTimeout: 10000,
          greetingTimeout: 10000,
          socketTimeout: 12000,
          auth: {
            user: smtpSender,
            pass: appPassword,
          },
        });
        await transporter.sendMail({
          from: `${senderLabel} <${smtpSender}>`,
          to: options.to,
          subject: options.subject,
          text: options.text,
          html: options.html,
        });
        return;
      } catch (err) {
        const e = err as { code?: string; responseCode?: number; message?: string };
        const detail = `smtp:${cfg.port} failed (${e?.code ?? 'ERR'}/${e?.responseCode ?? '-'}) ${
          e?.message ? String(e.message).slice(0, 120) : ''
        }`.trim();
        errors.push(detail);
        console.error('[mail]', detail);
      }
    }
  } else {
    errors.push('smtp:GOOGLE_APP_PASSWORD missing');
  }

  const clientId = Deno.env.get('GOOGLE_CLIENT_ID');
  const clientSecret = Deno.env.get('GOOGLE_CLIENT_SECRET');
  const refreshToken = Deno.env.get('GOOGLE_REFRESH_TOKEN');
  if (clientId && clientSecret && refreshToken) {
    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: refreshToken,
          grant_type: 'refresh_token',
        }),
      });
      if (!tokenRes.ok) {
        const tErr = (await tokenRes.json().catch(() => ({}))) as { error?: string };
        const detail = `gmail_oauth:token HTTP ${tokenRes.status} ${tErr.error ?? ''}`.trim();
        errors.push(detail);
        console.error('[mail]', detail);
      } else {
        const tokenData = await tokenRes.json();
        const boundary = `heaven_mail_${crypto.randomUUID().replace(/-/g, '')}`;
        const rawMime = [
          `From: ${senderLabel} <${smtpSender}>`,
          `To: ${options.to}`,
          `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(options.subject)))}?=`,
          'MIME-Version: 1.0',
          `Content-Type: multipart/alternative; boundary="${boundary}"`,
          '',
          `--${boundary}`,
          'Content-Type: text/plain; charset="UTF-8"',
          'Content-Transfer-Encoding: 8bit',
          '',
          options.text,
          '',
          `--${boundary}`,
          'Content-Type: text/html; charset="UTF-8"',
          'Content-Transfer-Encoding: 8bit',
          '',
          options.html,
          '',
          `--${boundary}--`,
        ].join('\r\n');
        const encoded = btoa(unescape(encodeURIComponent(rawMime)))
          .replace(/\+/g, '-')
          .replace(/\//g, '_')
          .replace(/=+$/, '');
        const gmailRes = await fetch(
          'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${tokenData.access_token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ raw: encoded }),
          }
        );
        if (gmailRes.ok) return;
        const gErr = (await gmailRes.json().catch(() => ({}))) as {
          error?: { status?: string; message?: string };
        };
        const detail = `gmail_api:send HTTP ${gmailRes.status} ${gErr.error?.status ?? ''} ${
          gErr.error?.message ? String(gErr.error.message).slice(0, 120) : ''
        }`.trim();
        errors.push(detail);
        console.error('[mail]', detail);
      }
    } catch (err) {
      const detail = `gmail_api:exception ${err instanceof Error ? err.message.slice(0, 120) : ''}`.trim();
      errors.push(detail);
      console.error('[mail]', detail);
    }
  } else {
    errors.push('gmail_api:oauth credentials missing');
  }

  throw new Error(`Unable to deliver email (${errors.join('; ')})`);
}
