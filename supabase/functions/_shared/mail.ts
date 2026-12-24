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
  const appPassword = Deno.env.get('GOOGLE_APP_PASSWORD');
  const smtpSender = DEFAULT_SMTP_SENDER;
  const senderLabel = (options.senderName ?? 'HEAVEN Cloud Store').trim() || 'HEAVEN Cloud Store';

  if (appPassword) {
    try {
      const transporter = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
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
    } catch {
      // Fall through to Gmail OAuth2 API fallback if configured
    }
  }

  const clientId = Deno.env.get('GOOGLE_CLIENT_ID');
  const clientSecret = Deno.env.get('GOOGLE_CLIENT_SECRET');
  const refreshToken = Deno.env.get('GOOGLE_REFRESH_TOKEN');
  if (clientId && clientSecret && refreshToken) {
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
    if (tokenRes.ok) {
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
    }
  }

  throw new Error('Unable to deliver email via configured mail transport.');
}
