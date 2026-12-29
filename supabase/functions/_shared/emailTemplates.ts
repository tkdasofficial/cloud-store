// Unified HEAVEN Cloud Store Authentication Email System (Edge Runtime)
// Automatic Light & Dark Theme · True Square 8-Digit OTP Boxes · Pure Monochrome Minimalism
// Email-client compatible tables + inline CSS + prefers-color-scheme: dark + Outlook [data-ogsc]/[data-ogsb]

export const EMAIL_THEME_TOKENS = {
  light: {
    outerBg: '#F4F4F5',
    cardBg: '#FFFFFF',
    primaryText: '#0A0A0A',
    secondaryText: '#666666',
    otpBoxBg: '#F4F4F5',
    border: '#E5E5E5',
    ctaBg: '#0A0A0A',
    ctaText: '#FFFFFF',
  },
  dark: {
    outerBg: '#0A0A0A',
    cardBg: '#141414',
    primaryText: '#FFFFFF',
    secondaryText: '#A1A1AA',
    otpBoxBg: '#222222',
    border: '#2E2E2E',
    ctaBg: '#FFFFFF',
    ctaText: '#0A0A0A',
  },
} as const;

export const EMAIL_COLORS = EMAIL_THEME_TOKENS.light;

export const EMAIL_PUBLIC_BASE_URL =
  'https://ais-pre-rxfjluuup2t57c4nx5tyxg-944801376647.asia-southeast1.run.app';

export const EMAIL_LEGAL_URLS = {
  termsOfService: `${EMAIL_PUBLIC_BASE_URL}/terms-service`,
  privacyPolicy: `${EMAIL_PUBLIC_BASE_URL}/privacy-policy`,
  support: `${EMAIL_PUBLIC_BASE_URL}/support`,
} as const;

export const EMAIL_OTP_EXPIRY_TEXT = 'This verification code expires in 5 minutes.';

export interface HeavenEmailShellParams {
  preheader: string;
  title: string;
  intro: string;
  otpValue?: string;
  otpExpiry?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  details?: Array<{ label: string; value: string }>;
  note: string;
  fallbackUrl?: string;
  termsUrl?: string;
  privacyUrl?: string;
  supportUrl?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeHttpUrl(candidate: string | undefined, fallback: string): string {
  const clean = (candidate ?? '').trim();
  if (clean.startsWith('https://') || clean.startsWith('http://')) {
    return escapeHtml(clean);
  }
  return escapeHtml(fallback);
}

function buildSquareOtpBoxesTable(digits: string[], monoFamily: string): string {
  const L = EMAIL_THEME_TOKENS.light;
  const cells: string[] = [];

  for (let i = 0; i < digits.length; i++) {
    if (i > 0) {
      cells.push(
        `<td class="heaven-digit-gap" width="10" style="width: 10px; min-width: 10px; font-size: 1px; line-height: 1px;">&nbsp;</td>`
      );
    }
    cells.push(
      `<td class="heaven-digit-box" width="56" height="56" align="center" valign="middle" bgcolor="${L.otpBoxBg}" style="width: 56px; height: 56px; min-width: 56px; border: 1px solid ${L.border}; border-radius: 12px; background-color: ${L.otpBoxBg}; font-family: ${monoFamily}; font-size: 26px; line-height: 56px; font-weight: 700; color: ${L.primaryText}; font-variant-numeric: tabular-nums; text-align: center; vertical-align: middle; padding: 0; mso-line-height-rule: exactly;">${escapeHtml(digits[i])}</td>`
    );
  }

  return `
                  <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" aria-label="8-digit verification code" style="margin: 0 auto; border-collapse: separate; border-spacing: 0;">
                    <tr>
                      ${cells.join('\n                      ')}
                    </tr>
                  </table>`;
}

export function renderHeavenEmailHtml(params: HeavenEmailShellParams): string {
  const L = EMAIL_THEME_TOKENS.light;
  const D = EMAIL_THEME_TOKENS.dark;
  const fontFamily =
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  const monoFamily =
    "'SF Mono', 'Roboto Mono', Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace";

  const termsUrl = sanitizeHttpUrl(params.termsUrl, EMAIL_LEGAL_URLS.termsOfService);
  const privacyUrl = sanitizeHttpUrl(params.privacyUrl, EMAIL_LEGAL_URLS.privacyPolicy);
  const supportUrl = sanitizeHttpUrl(params.supportUrl, EMAIL_LEGAL_URLS.support);

  let otpSection = '';
  if (params.otpValue) {
    const cleanDigits = params.otpValue.replace(/\D/g, '').slice(0, 8).split('');
    const boxesHtml =
      cleanDigits.length === 8
        ? buildSquareOtpBoxesTable(cleanDigits, monoFamily)
        : `
                  <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto; border-collapse: separate; border-spacing: 0;">
                    <tr>
                      <td class="heaven-digit-box heaven-code-fallback" align="center" valign="middle" bgcolor="${L.otpBoxBg}" style="padding: 14px 20px 14px 28px; border: 1px solid ${L.border}; border-radius: 10px; background-color: ${L.otpBoxBg}; font-family: ${monoFamily}; font-size: 24px; line-height: 28px; font-weight: 700; letter-spacing: 8px; color: ${L.primaryText}; font-variant-numeric: tabular-nums; white-space: nowrap;">
                        ${escapeHtml(params.otpValue)}
                      </td>
                    </tr>
                  </table>`;

    otpSection = `
              <tr>
                <td align="center" style="padding: 0 0 ${params.otpExpiry ? '16px' : '28px'} 0;">
                  ${boxesHtml}
                </td>
              </tr>${
                params.otpExpiry
                  ? `
              <tr>
                <td class="heaven-secondary" align="center" style="padding: 0 0 28px 0; font-family: ${fontFamily}; font-size: 12px; line-height: 18px; color: ${L.secondaryText};">
                  ${escapeHtml(params.otpExpiry)}
                </td>
              </tr>`
                  : ''
              }`;
  }

  const ctaSection =
    params.ctaLabel && params.ctaUrl
      ? `
              <tr>
                <td align="center" style="padding: 0 0 28px 0;">
                  <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto; border-collapse: separate; border-spacing: 0;">
                    <tr>
                      <td class="heaven-cta-cell" align="center" bgcolor="${L.ctaBg}" style="background-color: ${L.ctaBg}; border-radius: 999px;">
                        <a class="heaven-cta-link" href="${escapeHtml(params.ctaUrl)}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 13px 32px; font-family: ${fontFamily}; font-size: 14px; font-weight: 600; line-height: 18px; letter-spacing: -0.01em; color: ${L.ctaText}; text-decoration: none; border-radius: 999px;">
                          ${escapeHtml(params.ctaLabel)}
                        </a>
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
                <td style="padding: 0 0 28px 0;">
                  <table class="heaven-divider-table" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse; border-top: 1px solid ${L.border}; border-bottom: 1px solid ${L.border};">
                    ${params.details
                      .map(
                        (item, idx) => `
                    <tr>
                      <td class="heaven-secondary${idx > 0 ? ' heaven-divider-top' : ''}" align="left" style="padding: 13px 0;${
                        idx > 0 ? ` border-top: 1px solid ${L.border};` : ''
                      } font-family: ${fontFamily}; font-size: 13px; line-height: 18px; color: ${L.secondaryText}; vertical-align: top; width: 38%;">
                        ${escapeHtml(item.label)}
                      </td>
                      <td class="heaven-primary${idx > 0 ? ' heaven-divider-top' : ''}" align="right" style="padding: 13px 0 13px 12px;${
                        idx > 0 ? ` border-top: 1px solid ${L.border};` : ''
                      } font-family: ${fontFamily}; font-size: 13px; line-height: 18px; font-weight: 600; color: ${L.primaryText}; vertical-align: top; word-break: break-word;">
                        ${escapeHtml(item.value)}
                      </td>
                    </tr>`
                      )
                      .join('')}
                  </table>
                </td>
              </tr>`
      : '';

  const fallbackHtml = params.fallbackUrl
    ? `
              <tr>
                <td class="heaven-secondary" align="center" style="padding: 16px 0 0 0; font-family: ${fontFamily}; font-size: 11px; line-height: 18px; color: ${L.secondaryText}; word-break: break-all;">
                  If the button doesn&rsquo;t open, copy and paste this link:<br />
                  <a class="heaven-inline-link" href="${escapeHtml(params.fallbackUrl)}" target="_blank" rel="noopener noreferrer" style="color: ${L.primaryText}; text-decoration: underline;">${escapeHtml(params.fallbackUrl)}</a>
                </td>
              </tr>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
  <title>${escapeHtml(params.title)}</title>
  <style type="text/css">
    :root {
      color-scheme: light dark;
      supported-color-schemes: light dark;
    }

    @media (prefers-color-scheme: dark) {
      .heaven-body,
      .heaven-outer-bg { background-color: ${D.outerBg} !important; color: ${D.primaryText} !important; }
      .heaven-preheader { color: ${D.outerBg} !important; }
      .heaven-card { background-color: ${D.cardBg} !important; border-color: ${D.border} !important; }
      .heaven-primary,
      .heaven-wordmark,
      .heaven-title,
      .heaven-inline-link { color: ${D.primaryText} !important; }
      .heaven-secondary { color: ${D.secondaryText} !important; }
      .heaven-divider-top { border-top-color: ${D.border} !important; }
      .heaven-divider-bottom { border-bottom-color: ${D.border} !important; }
      .heaven-divider-table { border-top-color: ${D.border} !important; border-bottom-color: ${D.border} !important; }
      .heaven-digit-box { background-color: ${D.otpBoxBg} !important; border-color: ${D.border} !important; color: ${D.primaryText} !important; }
      .heaven-cta-cell { background-color: ${D.ctaBg} !important; }
      .heaven-cta-link { color: ${D.ctaText} !important; }
      .heaven-legal-link { color: ${D.secondaryText} !important; }
    }

    [data-ogsb] .heaven-body,
    [data-ogsb] .heaven-outer-bg { background-color: ${D.outerBg} !important; }
    [data-ogsb] .heaven-card { background-color: ${D.cardBg} !important; border-color: ${D.border} !important; }
    [data-ogsc] .heaven-primary,
    [data-ogsc] .heaven-wordmark,
    [data-ogsc] .heaven-title,
    [data-ogsc] .heaven-inline-link { color: ${D.primaryText} !important; }
    [data-ogsc] .heaven-secondary { color: ${D.secondaryText} !important; }
    [data-ogsb] .heaven-digit-box { background-color: ${D.otpBoxBg} !important; border-color: ${D.border} !important; }
    [data-ogsc] .heaven-digit-box { color: ${D.primaryText} !important; }
    [data-ogsb] .heaven-cta-cell { background-color: ${D.ctaBg} !important; }
    [data-ogsc] .heaven-cta-link { color: ${D.ctaText} !important; }
    [data-ogsc] .heaven-legal-link { color: ${D.secondaryText} !important; }

    @media only screen and (max-width: 520px) {
      .heaven-outer { padding: 24px 10px !important; }
      .heaven-card { border-radius: 14px !important; }
      .heaven-card-inner { padding: 32px 12px 28px 12px !important; }
      .heaven-wordmark { font-size: 26px !important; line-height: 30px !important; letter-spacing: 0.24em !important; padding-left: 0.24em !important; }
      .heaven-title { font-size: 20px !important; line-height: 26px !important; }
      .heaven-intro { padding-left: 4px !important; padding-right: 4px !important; }
      .heaven-digit-gap { width: 5px !important; min-width: 5px !important; }
      .heaven-digit-box { width: 36px !important; height: 36px !important; min-width: 36px !important; font-size: 18px !important; line-height: 36px !important; border-radius: 8px !important; }
      .heaven-code-fallback { font-size: 22px !important; line-height: 26px !important; letter-spacing: 5px !important; }
    }
  </style>
</head>
<body class="heaven-body" bgcolor="${L.outerBg}" style="margin: 0; padding: 0; background-color: ${L.outerBg}; color: ${L.primaryText}; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%;">
  <div class="heaven-preheader" style="display: none; max-height: 0; overflow: hidden; opacity: 0; font-size: 1px; line-height: 1px; color: ${L.outerBg};">
    ${escapeHtml(params.preheader)}
  </div>
  <table class="heaven-outer-bg" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${L.outerBg}" style="width: 100%; background-color: ${L.outerBg}; border-collapse: collapse;">
    <tr>
      <td class="heaven-outer" align="center" style="padding: 48px 20px;">
        <table class="heaven-card" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${L.cardBg}" style="width: 100%; max-width: 600px; background-color: ${L.cardBg}; border: 1px solid ${L.border}; border-radius: 16px; border-collapse: separate; border-spacing: 0;">
          <tr>
            <td style="padding: 44px 36px 36px 36px;" class="heaven-card-inner">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td class="heaven-divider-bottom" align="center" style="padding: 0 0 28px 0; border-bottom: 1px solid ${L.border};">
                    <span class="heaven-wordmark" style="display: inline-block; font-family: ${fontFamily}; font-size: 34px; line-height: 38px; font-weight: 800; letter-spacing: 0.28em; padding-left: 0.28em; text-transform: uppercase; color: ${L.primaryText};">HEAVEN</span>
                  </td>
                </tr>
                <tr>
                  <td class="heaven-title" align="center" style="padding: 32px 0 10px 0; font-family: ${fontFamily}; font-size: 22px; line-height: 28px; font-weight: 700; letter-spacing: -0.025em; color: ${L.primaryText};">
                    ${escapeHtml(params.title)}
                  </td>
                </tr>
                <tr>
                  <td class="heaven-intro heaven-secondary" align="center" style="padding: 0 16px 28px 16px; font-family: ${fontFamily}; font-size: 14px; line-height: 22px; color: ${L.secondaryText};">
                    ${escapeHtml(params.intro)}
                  </td>
                </tr>
                ${otpSection}
                ${ctaSection}
                ${detailsSection}
                <tr>
                  <td class="heaven-secondary" align="center" style="padding: 0 12px; font-family: ${fontFamily}; font-size: 12px; line-height: 19px; color: ${L.secondaryText};">
                    ${escapeHtml(params.note)}
                  </td>
                </tr>
                ${fallbackHtml}
                <tr>
                  <td style="padding: 32px 0 0 0;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse;">
                      <tr>
                        <td class="heaven-divider-top heaven-secondary" align="center" style="padding: 24px 0 16px 0; border-top: 1px solid ${L.border}; font-family: ${fontFamily}; font-size: 11px; line-height: 16px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; color: ${L.secondaryText};">
                          HEAVEN Cloud Store
                        </td>
                      </tr>
                      <tr>
                        <td align="center" style="padding: 0 0 10px 0; font-family: ${fontFamily}; font-size: 12px; line-height: 18px; color: ${L.secondaryText};">
                          <a class="heaven-legal-link" href="${termsUrl}" target="_blank" rel="noopener noreferrer" style="font-family: ${fontFamily}; font-size: 12px; line-height: 18px; font-weight: 500; color: ${L.secondaryText}; text-decoration: underline; white-space: nowrap;">Terms of Service</a><span class="heaven-secondary" aria-hidden="true" style="padding: 0 10px; color: ${L.secondaryText};">&middot;</span><a class="heaven-legal-link" href="${privacyUrl}" target="_blank" rel="noopener noreferrer" style="font-family: ${fontFamily}; font-size: 12px; line-height: 18px; font-weight: 500; color: ${L.secondaryText}; text-decoration: underline; white-space: nowrap;">Privacy Policy</a>
                        </td>
                      </tr>
                      <tr>
                        <td class="heaven-secondary" align="center" style="padding: 0; font-family: ${fontFamily}; font-size: 11px; line-height: 16px; color: ${L.secondaryText};">
                          Need help? <a class="heaven-inline-link" href="${supportUrl}" target="_blank" rel="noopener noreferrer" style="color: ${L.primaryText}; text-decoration: underline; font-weight: 500;">Contact Support</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildAdminOtpEmailContent(
  otp: string,
  baseUrl = EMAIL_PUBLIC_BASE_URL
): {
  subject: string;
  text: string;
  html: string;
} {
  const cleanOtp = otp.replace(/\D/g, '').slice(0, 8);
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const termsUrl = `${cleanBase}/terms-service`;
  const privacyUrl = `${cleanBase}/privacy-policy`;
  const supportUrl = `${cleanBase}/support`;
  const subject = 'Complete Your Admin Verification — HEAVEN';
  const text = [
    'HEAVEN',
    '',
    'Complete Your Security Verification',
    `Your verification code: ${cleanOtp}`,
    '',
    EMAIL_OTP_EXPIRY_TEXT,
    'Never share this code with anyone. If you didn’t initiate this request, review your account security immediately.',
    '',
    `Terms of Service: ${termsUrl}`,
    `Privacy Policy: ${privacyUrl}`,
    `Support: ${supportUrl}`,
  ].join('\n');

  const html = renderHeavenEmailHtml({
    preheader: 'Authorize your HEAVEN administrator session.',
    title: 'Complete Your Security Verification',
    intro: 'Enter the 8-digit verification code below to authorize your administrator session.',
    otpValue: cleanOtp,
    otpExpiry: EMAIL_OTP_EXPIRY_TEXT,
    note: 'Never share this code with anyone. If you didn’t initiate this request, review your account security immediately.',
    termsUrl,
    privacyUrl,
    supportUrl,
  });

  return { subject, text, html };
}

export function buildUserOtpEmailContent(
  otp: string,
  flow: 'signin' | 'signup',
  storeName = 'HEAVEN Cloud Store',
  baseUrl = EMAIL_PUBLIC_BASE_URL
): {
  subject: string;
  text: string;
  html: string;
} {
  const cleanOtp = otp.replace(/\D/g, '').slice(0, 8);
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const termsUrl = `${cleanBase}/terms-service`;
  const privacyUrl = `${cleanBase}/privacy-policy`;
  const supportUrl = `${cleanBase}/support`;
  const isSignup = flow === 'signup';
  const subject = isSignup
    ? 'Verify Your Email — HEAVEN'
    : 'Your HEAVEN Verification Code';
  const text = [
    'HEAVEN',
    '',
    isSignup ? 'Verify Your Email' : 'Your HEAVEN Verification Code',
    `Your verification code: ${cleanOtp}`,
    '',
    EMAIL_OTP_EXPIRY_TEXT,
    isSignup
      ? 'For your security, never share this code. If you didn’t request this email, you can safely ignore it.'
      : 'For your security, never share this code. If you didn’t request to sign in, you can safely ignore this email.',
    '',
    `Terms of Service: ${termsUrl}`,
    `Privacy Policy: ${privacyUrl}`,
    `Support: ${supportUrl}`,
  ].join('\n');

  const html = renderHeavenEmailHtml({
    preheader: isSignup
      ? `Verify your email address to create your ${storeName} account.`
      : `Use your 8-digit code to sign in to ${storeName}.`,
    title: isSignup ? 'Verify Your Email' : 'Your HEAVEN Verification Code',
    intro: isSignup
      ? 'You’re one step away from creating your HEAVEN account. Enter this verification code to verify your email address and continue.'
      : 'Use this verification code to securely sign in to your HEAVEN account.',
    otpValue: cleanOtp,
    otpExpiry: EMAIL_OTP_EXPIRY_TEXT,
    note: isSignup
      ? 'For your security, never share this code. If you didn’t request this email, you can safely ignore it.'
      : 'For your security, never share this code. If you didn’t request to sign in, you can safely ignore this email.',
    termsUrl,
    privacyUrl,
    supportUrl,
  });

  return { subject, text, html };
}
