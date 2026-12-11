// Unified HEAVEN Cloud Store HTML Email Template System (Edge Runtime)
// Design System: Background #FFFFFF | Primary #000000 | Secondary #666666 | Borders #E5E5E5

export const HEAVEN_OFFICIAL_LOGO_URL =
  'https://dmefngokavfhliyzxqjm.supabase.co/functions/v1/drive-media?brand=heaven-logo';

export const EMAIL_COLORS = {
  background: '#FFFFFF',
  primaryText: '#000000',
  secondaryText: '#666666',
  border: '#E5E5E5',
} as const;

export interface HeavenEmailShellParams {
  preheader: string;
  eyebrow?: string;
  title: string;
  intro: string;
  otpValue?: string;
  otpLabel?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  details?: Array<{ label: string; value: string }>;
  expirationNotice?: string;
  securityWarning: string;
  fallbackUrl?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderHeavenEmailHtml(params: HeavenEmailShellParams): string {
  const fontFamily =
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  const monoFamily =
    "'SF Mono', 'Roboto Mono', Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace";

  const otpSection = params.otpValue
    ? `
              <tr>
                <td style="padding: 0 0 24px 0;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: separate; border: 1px solid ${EMAIL_COLORS.border}; border-radius: 12px; background-color: ${EMAIL_COLORS.background};">
                    <tr>
                      <td align="center" style="padding: 14px 16px 10px 16px; border-bottom: 1px solid ${EMAIL_COLORS.border}; font-family: ${fontFamily}; font-size: 11px; font-weight: 600; letter-spacing: 1.8px; text-transform: uppercase; color: ${EMAIL_COLORS.secondaryText};">
                        ${escapeHtml(params.otpLabel ?? '8-Digit Verification Code')}
                      </td>
                    </tr>
                    <tr>
                      <td align="center" style="padding: 22px 12px; font-family: ${monoFamily}; font-size: 28px; line-height: 34px; font-weight: 700; letter-spacing: 5px; color: ${EMAIL_COLORS.primaryText}; white-space: nowrap;">
                        ${params.otpValue}
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>`
    : '';

  const detailsSection =
    params.details && params.details.length > 0
      ? `
              <tr>
                <td style="padding: 0 0 24px 0;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: separate; border: 1px solid ${EMAIL_COLORS.border}; border-radius: 12px; background-color: ${EMAIL_COLORS.background};">
                    ${params.details
                      .map(
                        (item, idx) => `
                    <tr>
                      <td style="padding: 12px 16px;${
                        idx > 0 ? ` border-top: 1px solid ${EMAIL_COLORS.border};` : ''
                      } font-family: ${fontFamily}; font-size: 13px; line-height: 20px;">
                        <span style="color: ${EMAIL_COLORS.secondaryText};">${escapeHtml(
                          item.label
                        )}:</span>
                        <span style="color: ${EMAIL_COLORS.primaryText}; font-weight: 600;"> ${
                          item.value
                        }</span>
                      </td>
                    </tr>`
                      )
                      .join('')}
                  </table>
                </td>
              </tr>`
      : '';

  const ctaSection =
    params.ctaLabel && params.ctaUrl
      ? `
              <tr>
                <td align="center" style="padding: 0 0 24px 0;">
                  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: separate;">
                    <tr>
                      <td align="center" bgcolor="${EMAIL_COLORS.primaryText}" style="background-color: ${EMAIL_COLORS.primaryText}; border-radius: 999px;">
                        <a href="${params.ctaUrl}" target="_blank" style="display: inline-block; padding: 14px 32px; font-family: ${fontFamily}; font-size: 14px; font-weight: 600; line-height: 20px; color: ${EMAIL_COLORS.background}; text-decoration: none; border-radius: 999px;">
                          ${escapeHtml(params.ctaLabel)}
                        </a>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>`
      : '';

  const expirationHtml = params.expirationNotice
    ? `<p style="margin: 0 0 8px 0; font-family: ${fontFamily}; font-size: 13px; line-height: 20px; font-weight: 600; color: ${EMAIL_COLORS.primaryText};">${escapeHtml(
        params.expirationNotice
      )}</p>`
    : '';

  const fallbackHtml = params.fallbackUrl
    ? `
              <tr>
                <td style="padding: 16px 0 0 0;">
                  <p style="margin: 0; font-family: ${fontFamily}; font-size: 12px; line-height: 18px; color: ${EMAIL_COLORS.secondaryText}; word-break: break-all;">
                    If the button above does not open automatically, copy and open this URL:<br />
                    <a href="${params.fallbackUrl}" target="_blank" style="color: ${EMAIL_COLORS.secondaryText}; text-decoration: underline;">${params.fallbackUrl}</a>
                  </p>
                </td>
              </tr>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${escapeHtml(params.title)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: ${EMAIL_COLORS.background}; color: ${EMAIL_COLORS.primaryText}; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%;">
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; font-size: 1px; line-height: 1px; color: ${EMAIL_COLORS.background};">
    ${escapeHtml(params.preheader)}
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${EMAIL_COLORS.background}" style="width: 100%; background-color: ${EMAIL_COLORS.background}; border-collapse: collapse;">
    <tr>
      <td align="center" style="padding: 32px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; max-width: 560px; background-color: ${EMAIL_COLORS.background}; border: 1px solid ${EMAIL_COLORS.border}; border-radius: 16px; border-collapse: separate;">
          <!-- 1. Branded Header with Official HEAVEN Logo -->
          <tr>
            <td align="center" style="padding: 36px 28px 24px 28px; border-bottom: 1px solid ${EMAIL_COLORS.border};">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: separate;">
                <tr>
                  <td align="center" valign="middle" style="width: 68px; height: 68px; border: 1px solid ${EMAIL_COLORS.border}; border-radius: 16px; background-color: ${EMAIL_COLORS.background}; padding: 10px;">
                    <img src="${HEAVEN_OFFICIAL_LOGO_URL}" alt="HEAVEN" width="48" height="48" style="display: block; width: 48px; height: 48px; border: 0; outline: none; text-decoration: none;" />
                  </td>
                </tr>
              </table>
              <p style="margin: 14px 0 0 0; font-family: ${fontFamily}; font-size: 11px; font-weight: 700; letter-spacing: 3px; text-transform: uppercase; color: ${EMAIL_COLORS.primaryText};">
                HEAVEN
              </p>
              <p style="margin: 3px 0 0 0; font-family: ${fontFamily}; font-size: 11px; font-weight: 500; letter-spacing: 1.4px; text-transform: uppercase; color: ${EMAIL_COLORS.secondaryText};">
                Cloud Store
              </p>
            </td>
          </tr>

          <!-- 2-5. Main Body -->
          <tr>
            <td style="padding: 32px 28px 28px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse;">
                ${
                  params.eyebrow
                    ? `<tr>
                  <td style="padding: 0 0 8px 0; font-family: ${fontFamily}; font-size: 11px; font-weight: 600; letter-spacing: 1.6px; text-transform: uppercase; color: ${EMAIL_COLORS.secondaryText};">
                    ${escapeHtml(params.eyebrow)}
                  </td>
                </tr>`
                    : ''
                }
                <tr>
                  <td style="padding: 0 0 12px 0; font-family: ${fontFamily}; font-size: 22px; line-height: 28px; font-weight: 700; letter-spacing: -0.3px; color: ${EMAIL_COLORS.primaryText};">
                    ${escapeHtml(params.title)}
                  </td>
                </tr>
                <tr>
                  <td style="padding: 0 0 24px 0; font-family: ${fontFamily}; font-size: 15px; line-height: 24px; color: ${EMAIL_COLORS.secondaryText};">
                    ${params.intro}
                  </td>
                </tr>
                ${otpSection}
                ${ctaSection}
                ${detailsSection}
                <!-- Security Warning & Expiration Notice -->
                <tr>
                  <td style="padding: 16px; border: 1px solid ${EMAIL_COLORS.border}; border-radius: 12px; background-color: ${EMAIL_COLORS.background};">
                    ${expirationHtml}
                    <p style="margin: 0; font-family: ${fontFamily}; font-size: 13px; line-height: 20px; color: ${EMAIL_COLORS.secondaryText};">
                      ${escapeHtml(params.securityWarning)}
                    </p>
                  </td>
                </tr>
                ${fallbackHtml}
              </table>
            </td>
          </tr>

          <!-- 6-7. Subtle Divider & HEAVEN Footer -->
          <tr>
            <td style="padding: 20px 28px 28px 28px; border-top: 1px solid ${EMAIL_COLORS.border};">
              <p style="margin: 0 0 4px 0; font-family: ${fontFamily}; font-size: 12px; font-weight: 600; color: ${EMAIL_COLORS.primaryText};">
                HEAVEN Cloud Store
              </p>
              <p style="margin: 0; font-family: ${fontFamily}; font-size: 12px; line-height: 18px; color: ${EMAIL_COLORS.secondaryText};">
                Automated account &amp; security notification. Please do not reply directly to this message.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildAdminOtpEmailContent(otp: string): {
  subject: string;
  text: string;
  html: string;
} {
  const cleanOtp = otp.replace(/\D/g, '').slice(0, 8);
  const subject = 'HEAVEN Cloud Store — Admin Verification Code';
  const text = [
    'HEAVEN Cloud Store — Administrator Security Verification',
    '',
    `Your 8-digit Admin verification code is: ${cleanOtp}`,
    '',
    'Purpose: Authorize Administrator access to HEAVEN Cloud Store.',
    'Expiration: This code expires in 5 minutes and is valid for one use only.',
    'Security Notice: Never share this verification code with anyone. HEAVEN staff will never ask for it.',
  ].join('\n');

  const html = renderHeavenEmailHtml({
    preheader: 'Your 8-digit HEAVEN Administrator security verification code.',
    eyebrow: 'Administrator Security',
    title: 'Verify Administrator Sign-In',
    intro:
      'Enter the 8-digit verification code below on the HEAVEN security screen to authorize your Administrator session.',
    otpValue: cleanOtp,
    otpLabel: '8-Digit Security Code',
    expirationNotice: 'Expires in 5 minutes · Single-use only.',
    securityWarning:
      'Do not share this code with anyone. If you did not initiate this Administrator sign-in, change your password immediately and review account activity.',
  });

  return { subject, text, html };
}
