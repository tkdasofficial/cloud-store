// Unified HEAVEN Cloud Store Authentication Email Design System & Templates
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

// Backwards-compatible flat color token map for existing imports/tests
export const EMAIL_DESIGN_TOKENS = {
  ...EMAIL_THEME_TOKENS.light,
  darkOuterBg: EMAIL_THEME_TOKENS.dark.outerBg,
  darkCardBg: EMAIL_THEME_TOKENS.dark.cardBg,
  darkPrimaryText: EMAIL_THEME_TOKENS.dark.primaryText,
  darkSecondaryText: EMAIL_THEME_TOKENS.dark.secondaryText,
  darkOtpBoxBg: EMAIL_THEME_TOKENS.dark.otpBoxBg,
  darkBorder: EMAIL_THEME_TOKENS.dark.border,
} as const;

export const EMAIL_PUBLIC_BASE_URL =
  'https://ais-pre-rxfjluuup2t57c4nx5tyxg-944801376647.asia-southeast1.run.app';

export const EMAIL_LEGAL_URLS = {
  termsOfService: `${EMAIL_PUBLIC_BASE_URL}/terms-service`,
  privacyPolicy: `${EMAIL_PUBLIC_BASE_URL}/privacy-policy`,
  support: `${EMAIL_PUBLIC_BASE_URL}/support`,
} as const;

// Actual backend OTP expiry duration (Supabase Auth mailer_otp_exp=300 & Edge Function OTP_EXPIRY_MS=5min)
export const EMAIL_OTP_EXPIRY_TEXT = 'This verification code expires in 5 minutes.';

export type EmailTemplateId =
  | 'user_signin_otp'
  | 'user_signup_otp'
  | 'admin_2fa'
  | 'confirmation'
  | 'magic_link'
  | 'reauthentication'
  | 'recovery'
  | 'email_change'
  | 'invite'
  | 'password_changed_notification'
  | 'email_changed_notification'
  | 'phone_changed_notification'
  | 'mfa_factor_enrolled_notification'
  | 'mfa_factor_unenrolled_notification'
  | 'identity_linked_notification'
  | 'identity_unlinked_notification';

export type EmailPreviewTheme = 'light' | 'dark';

export interface EmailTemplateDescriptor {
  id: EmailTemplateId;
  name: string;
  category: 'OTP & Verification' | 'Account Actions' | 'Security Notifications';
  description: string;
  subject: string;
  deliverySource: string;
  supportsOtp: boolean;
  buildRawHtml: () => string;
}

export interface EmailPreviewVariables {
  otp: string;
  confirmationUrl: string;
  email: string;
  newEmail: string;
  oldEmail: string;
  phone: string;
  oldPhone: string;
  factorType: string;
  provider: string;
  termsUrl?: string;
  privacyUrl?: string;
  supportUrl?: string;
  previewTheme?: EmailPreviewTheme;
}

interface ShellOptions {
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

function buildSquareOtpBoxesTable(
  digits: string[],
  monoFamily: string,
  tokenLabel: string
): string {
  const L = EMAIL_THEME_TOKENS.light;
  const cells: string[] = [];

  for (let i = 0; i < digits.length; i++) {
    if (i > 0) {
      cells.push(
        `<td class="heaven-digit-gap" width="10" style="width: 10px; min-width: 10px; font-size: 1px; line-height: 1px;">&nbsp;</td>`
      );
    }
    cells.push(
      `<td class="heaven-digit-box" width="56" height="56" align="center" valign="middle" bgcolor="${L.otpBoxBg}" style="width: 56px; height: 56px; min-width: 56px; border: 1px solid ${L.border}; border-radius: 12px; background-color: ${L.otpBoxBg}; font-family: ${monoFamily}; font-size: 26px; line-height: 56px; font-weight: 700; color: ${L.primaryText}; font-variant-numeric: tabular-nums; text-align: center; vertical-align: middle; padding: 0; mso-line-height-rule: exactly;">${digits[i]}</td>`
    );
  }

  return `
                  <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" aria-label="${escapeHtml(tokenLabel)}" style="margin: 0 auto; border-collapse: separate; border-spacing: 0;">
                    <tr>
                      ${cells.join('\n                      ')}
                    </tr>
                  </table>`;
}

function buildOtpSection(
  otpValue: string,
  otpExpiry: string | undefined,
  fontFamily: string,
  monoFamily: string
): string {
  const L = EMAIL_THEME_TOKENS.light;
  const trimmed = otpValue.trim();
  const isGoTemplateToken = trimmed === '{{ .Token }}';

  let boxesHtml: string;
  if (isGoTemplateToken) {
    const goDigits = Array.from({ length: 8 }, (_, idx) => `{{ slice .Token ${idx} ${idx + 1} }}`);
    boxesHtml = `{{ if ge (len .Token) 8 }}${buildSquareOtpBoxesTable(
      goDigits,
      monoFamily,
      '8-digit verification code'
    )}{{ else }}
                  <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto; border-collapse: separate; border-spacing: 0;">
                    <tr>
                      <td class="heaven-digit-box heaven-code-fallback" align="center" valign="middle" bgcolor="${L.otpBoxBg}" style="padding: 14px 20px 14px 28px; border: 1px solid ${L.border}; border-radius: 10px; background-color: ${L.otpBoxBg}; font-family: ${monoFamily}; font-size: 24px; line-height: 28px; font-weight: 700; letter-spacing: 8px; color: ${L.primaryText}; font-variant-numeric: tabular-nums; white-space: nowrap;">
                        {{ .Token }}
                      </td>
                    </tr>
                  </table>{{ end }}`;
  } else {
    const cleanDigits = trimmed.replace(/\D/g, '').slice(0, 8).split('');
    if (cleanDigits.length === 8) {
      boxesHtml = buildSquareOtpBoxesTable(cleanDigits, monoFamily, '8-digit verification code');
    } else {
      boxesHtml = `
                  <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto; border-collapse: separate; border-spacing: 0;">
                    <tr>
                      <td class="heaven-digit-box heaven-code-fallback" align="center" valign="middle" bgcolor="${L.otpBoxBg}" style="padding: 14px 20px 14px 28px; border: 1px solid ${L.border}; border-radius: 10px; background-color: ${L.otpBoxBg}; font-family: ${monoFamily}; font-size: 24px; line-height: 28px; font-weight: 700; letter-spacing: 8px; color: ${L.primaryText}; font-variant-numeric: tabular-nums; white-space: nowrap;">
                        ${escapeHtml(trimmed)}
                      </td>
                    </tr>
                  </table>`;
    }
  }

  return `
              <tr>
                <td align="center" style="padding: 0 0 ${otpExpiry ? '16px' : '28px'} 0;">
                  ${boxesHtml}
                </td>
              </tr>${
                otpExpiry
                  ? `
              <tr>
                <td class="heaven-secondary" align="center" style="padding: 0 0 28px 0; font-family: ${fontFamily}; font-size: 12px; line-height: 18px; color: ${L.secondaryText};">
                  ${escapeHtml(otpExpiry)}
                </td>
              </tr>`
                  : ''
              }`;
}

export function renderHeavenEmailHtml(params: ShellOptions): string {
  const L = EMAIL_THEME_TOKENS.light;
  const D = EMAIL_THEME_TOKENS.dark;
  const fontFamily =
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  const monoFamily =
    "'SF Mono', 'Roboto Mono', Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace";

  const termsUrl = sanitizeHttpUrl(params.termsUrl, EMAIL_LEGAL_URLS.termsOfService);
  const privacyUrl = sanitizeHttpUrl(params.privacyUrl, EMAIL_LEGAL_URLS.privacyPolicy);
  const supportUrl = sanitizeHttpUrl(params.supportUrl, EMAIL_LEGAL_URLS.support);

  const otpSection = params.otpValue
    ? buildOtpSection(params.otpValue, params.otpExpiry, fontFamily, monoFamily)
    : '';

  const ctaSection =
    params.ctaLabel && params.ctaUrl
      ? `
              <tr>
                <td align="center" style="padding: 0 0 28px 0;">
                  <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto; border-collapse: separate; border-spacing: 0;">
                    <tr>
                      <td class="heaven-cta-cell" align="center" bgcolor="${L.ctaBg}" style="background-color: ${L.ctaBg}; border-radius: 999px;">
                        <a class="heaven-cta-link" href="${params.ctaUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 13px 32px; font-family: ${fontFamily}; font-size: 14px; font-weight: 600; line-height: 18px; letter-spacing: -0.01em; color: ${L.ctaText}; text-decoration: none; border-radius: 999px;">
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
                        ${item.value}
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
                  <a class="heaven-inline-link" href="${params.fallbackUrl}" target="_blank" rel="noopener noreferrer" style="color: ${L.primaryText}; text-decoration: underline;">${params.fallbackUrl}</a>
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

    /* Outlook.com / Webmail dark-mode attribute hooks */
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
                    ${params.intro}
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

export const HEAVEN_EMAIL_TEMPLATES: EmailTemplateDescriptor[] = [
  {
    id: 'user_signin_otp',
    name: 'Email OTP / Login',
    category: 'OTP & Verification',
    description: '8-digit verification code sent when signing in.',
    subject: 'Your HEAVEN Verification Code',
    deliverySource: 'Edge Function: user-auth-otp (signin)',
    supportsOtp: true,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Use your 8-digit code to sign in to HEAVEN Cloud Store.',
        title: 'Your HEAVEN Verification Code',
        intro: 'Use this verification code to securely sign in to your HEAVEN account.',
        otpValue: '{{ .Token }}',
        otpExpiry: EMAIL_OTP_EXPIRY_TEXT,
        note: 'For your security, never share this code. If you didn’t request to sign in, you can safely ignore this email.',
      }),
  },
  {
    id: 'user_signup_otp',
    name: 'Account Creation OTP',
    category: 'OTP & Verification',
    description: '8-digit verification code sent when creating a new account.',
    subject: 'Verify Your Email — HEAVEN',
    deliverySource: 'Edge Function: user-auth-otp (signup)',
    supportsOtp: true,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Verify your email address to create your HEAVEN account.',
        title: 'Verify Your Email',
        intro:
          'You’re one step away from creating your HEAVEN account. Enter this verification code to verify your email address and continue.',
        otpValue: '{{ .Token }}',
        otpExpiry: EMAIL_OTP_EXPIRY_TEXT,
        note: 'For your security, never share this code. If you didn’t request this email, you can safely ignore it.',
      }),
  },
  {
    id: 'admin_2fa',
    name: 'Admin Verification Code',
    category: 'OTP & Verification',
    description: '8-digit verification code for administrator security verification.',
    subject: 'Complete Your Admin Verification — HEAVEN',
    deliverySource: 'Edge Function: admin-auth-otp',
    supportsOtp: true,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Authorize your HEAVEN administrator session.',
        title: 'Complete Your Security Verification',
        intro:
          'Enter the 8-digit verification code below to authorize your administrator session.',
        otpValue: '{{ .Token }}',
        otpExpiry: EMAIL_OTP_EXPIRY_TEXT,
        note: 'Never share this code with anyone. If you didn’t initiate this request, review your account security immediately.',
      }),
  },
  {
    id: 'confirmation',
    name: 'Confirm Signup',
    category: 'OTP & Verification',
    description: 'New account verification with 8-digit code and confirmation URL.',
    subject: 'Confirm Your Account — HEAVEN',
    deliverySource: 'Supabase Auth: mailer_templates_confirmation_content',
    supportsOtp: true,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Confirm your email address for HEAVEN Cloud Store.',
        title: 'Confirm Your Account',
        intro:
          'You’re one step away from creating your HEAVEN account. Enter this verification code below or select the button to confirm your email address.',
        otpValue: '{{ .Token }}',
        otpExpiry: EMAIL_OTP_EXPIRY_TEXT,
        ctaLabel: 'Confirm Account',
        ctaUrl: '{{ .ConfirmationURL }}',
        note: 'For your security, never share this code. If you didn’t create a HEAVEN account, you can safely ignore this email.',
        fallbackUrl: '{{ .ConfirmationURL }}',
      }),
  },
  {
    id: 'magic_link',
    name: 'Magic Link / Sign-In OTP',
    category: 'OTP & Verification',
    description: 'Primary passwordless sign-in email sent by Supabase Auth.',
    subject: 'Your HEAVEN Sign-In Code',
    deliverySource: 'Supabase Auth: mailer_templates_magic_link_content',
    supportsOtp: true,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Use your 8-digit verification code to sign in to HEAVEN.',
        title: 'Your HEAVEN Verification Code',
        intro: 'Use this code to securely sign in to your HEAVEN account.',
        otpValue: '{{ .Token }}',
        otpExpiry: EMAIL_OTP_EXPIRY_TEXT,
        note: 'For your security, never share this code. If you didn’t request this sign-in, you can safely ignore this email.',
      }),
  },
  {
    id: 'reauthentication',
    name: 'Reauthentication Code',
    category: 'OTP & Verification',
    description: '8-digit identity confirmation code for sensitive account actions.',
    subject: 'Complete Your Security Verification — HEAVEN',
    deliverySource: 'Supabase Auth: mailer_templates_reauthentication_content',
    supportsOtp: true,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Confirm your identity to continue with your HEAVEN account.',
        title: 'Complete Your Security Verification',
        intro:
          'Use the verification code below to confirm your identity and continue with your request.',
        otpValue: '{{ .Token }}',
        otpExpiry: EMAIL_OTP_EXPIRY_TEXT,
        note: 'For your security, never share this code. If you didn’t initiate this action, review your account security immediately.',
      }),
  },
  {
    id: 'recovery',
    name: 'Password Recovery',
    category: 'Account Actions',
    description: '8-digit recovery code and secure password reset link.',
    subject: 'Reset Your Password — HEAVEN',
    deliverySource: 'Supabase Auth: mailer_templates_recovery_content',
    supportsOtp: true,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Reset your HEAVEN Cloud Store password securely.',
        title: 'Reset Your Password',
        intro:
          'Enter the 8-digit recovery code below or select the button to set a new password for your HEAVEN account.',
        otpValue: '{{ .Token }}',
        otpExpiry: EMAIL_OTP_EXPIRY_TEXT,
        ctaLabel: 'Reset Password',
        ctaUrl: '{{ .ConfirmationURL }}',
        note: 'For your security, never share this code. If you didn’t request a password reset, your account remains unchanged.',
        fallbackUrl: '{{ .ConfirmationURL }}',
      }),
  },
  {
    id: 'email_change',
    name: 'Email Change Confirmation',
    category: 'Account Actions',
    description: 'Confirms updating an account email address to {{ .NewEmail }}.',
    subject: 'Confirm Your Email Address — HEAVEN',
    deliverySource: 'Supabase Auth: mailer_templates_email_change_content',
    supportsOtp: true,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Confirm your new email address for HEAVEN Cloud Store.',
        title: 'Confirm Your Email Address',
        intro:
          'Enter the 8-digit code below or confirm using the button to update the email address on your HEAVEN account.',
        otpValue: '{{ .Token }}',
        otpExpiry: EMAIL_OTP_EXPIRY_TEXT,
        ctaLabel: 'Confirm Email Change',
        ctaUrl: '{{ .ConfirmationURL }}',
        details: [{ label: 'New email', value: '{{ .NewEmail }}' }],
        note: 'For your security, never share this code. If you didn’t request this change, ignore this email and secure your account.',
        fallbackUrl: '{{ .ConfirmationURL }}',
      }),
  },
  {
    id: 'invite',
    name: 'Account Invitation',
    category: 'Account Actions',
    description: 'Sent when inviting a new member to HEAVEN Cloud Store.',
    subject: 'You’re Invited to HEAVEN Cloud Store',
    deliverySource: 'Supabase Auth: mailer_templates_invite_content',
    supportsOtp: false,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Accept your invitation to join HEAVEN Cloud Store.',
        title: 'You’re Invited to HEAVEN',
        intro:
          'You have been invited to join HEAVEN Cloud Store. Select the button below to accept and finish setting up your account.',
        ctaLabel: 'Accept Invitation',
        ctaUrl: '{{ .ConfirmationURL }}',
        note: 'If you weren’t expecting this invitation, you can safely ignore this email.',
        fallbackUrl: '{{ .ConfirmationURL }}',
      }),
  },
  {
    id: 'password_changed_notification',
    name: 'Password Changed',
    category: 'Security Notifications',
    description: 'Sent after an account password is updated.',
    subject: 'Your Password Was Changed — HEAVEN',
    deliverySource: 'Supabase Auth: mailer_templates_password_changed_notification_content',
    supportsOtp: false,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Your HEAVEN Cloud Store password has been updated.',
        title: 'Password Changed',
        intro: 'The password for your HEAVEN account was recently updated.',
        details: [{ label: 'Account', value: '{{ .Email }}' }],
        note: 'If you didn’t make this change, contact support immediately to secure your account.',
      }),
  },
  {
    id: 'email_changed_notification',
    name: 'Email Address Changed',
    category: 'Security Notifications',
    description: 'Sent when a registered email address is updated.',
    subject: 'Your Email Address Was Changed — HEAVEN',
    deliverySource: 'Supabase Auth: mailer_templates_email_changed_notification_content',
    supportsOtp: false,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'The email address on your HEAVEN account was updated.',
        title: 'Email Address Changed',
        intro: 'The email address associated with your HEAVEN account has been updated.',
        details: [
          { label: 'Previous', value: '{{ .OldEmail }}' },
          { label: 'Updated', value: '{{ .Email }}' },
        ],
        note: 'If you didn’t authorize this change, contact support immediately.',
      }),
  },
  {
    id: 'phone_changed_notification',
    name: 'Phone Number Changed',
    category: 'Security Notifications',
    description: 'Sent when an account phone number is updated.',
    subject: 'Your Phone Number Was Changed — HEAVEN',
    deliverySource: 'Supabase Auth: mailer_templates_phone_changed_notification_content',
    supportsOtp: false,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'The phone number on your HEAVEN account was updated.',
        title: 'Phone Number Changed',
        intro: 'The phone number linked to your HEAVEN account has been updated.',
        details: [
          { label: 'Previous', value: '{{ .OldPhone }}' },
          { label: 'Updated', value: '{{ .Phone }}' },
        ],
        note: 'If you didn’t make this update, secure your account immediately.',
      }),
  },
  {
    id: 'mfa_factor_enrolled_notification',
    name: 'Verification Method Added',
    category: 'Security Notifications',
    description: 'Sent when a new multi-factor verification method is added.',
    subject: 'Verification Method Added — HEAVEN',
    deliverySource: 'Supabase Auth: mailer_templates_mfa_factor_enrolled_notification_content',
    supportsOtp: false,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'A new verification method was added to your HEAVEN account.',
        title: 'Verification Method Added',
        intro: 'A new verification method has been enrolled on your HEAVEN account.',
        details: [{ label: 'Method', value: '{{ .FactorType }}' }],
        note: 'If you didn’t add this method, review your account security immediately.',
      }),
  },
  {
    id: 'mfa_factor_unenrolled_notification',
    name: 'Verification Method Removed',
    category: 'Security Notifications',
    description: 'Sent when a multi-factor verification method is removed.',
    subject: 'Verification Method Removed — HEAVEN',
    deliverySource: 'Supabase Auth: mailer_templates_mfa_factor_unenrolled_notification_content',
    supportsOtp: false,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'A verification method was removed from your HEAVEN account.',
        title: 'Verification Method Removed',
        intro: 'A verification method has been removed from your HEAVEN account.',
        details: [{ label: 'Method', value: '{{ .FactorType }}' }],
        note: 'If you didn’t remove this method, secure your account immediately.',
      }),
  },
  {
    id: 'identity_linked_notification',
    name: 'Sign-In Method Linked',
    category: 'Security Notifications',
    description: 'Sent when an external sign-in provider is linked.',
    subject: 'Sign-In Method Linked — HEAVEN',
    deliverySource: 'Supabase Auth: mailer_templates_identity_linked_notification_content',
    supportsOtp: false,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'A sign-in provider was linked to your HEAVEN account.',
        title: 'Sign-In Method Linked',
        intro: 'A new sign-in provider was linked to your HEAVEN account.',
        details: [
          { label: 'Provider', value: '{{ .Provider }}' },
          { label: 'Account', value: '{{ .Email }}' },
        ],
        note: 'If you didn’t authorize this, remove the provider and secure your account.',
      }),
  },
  {
    id: 'identity_unlinked_notification',
    name: 'Sign-In Method Removed',
    category: 'Security Notifications',
    description: 'Sent when a linked sign-in provider is removed.',
    subject: 'Sign-In Method Removed — HEAVEN',
    deliverySource: 'Supabase Auth: mailer_templates_identity_unlinked_notification_content',
    supportsOtp: false,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'A sign-in provider was removed from your HEAVEN account.',
        title: 'Sign-In Method Removed',
        intro: 'A linked sign-in provider was removed from your HEAVEN account.',
        details: [
          { label: 'Provider', value: '{{ .Provider }}' },
          { label: 'Account', value: '{{ .Email }}' },
        ],
        note: 'If you didn’t authorize this, review your account security immediately.',
      }),
  },
];

function buildPreviewThemeOverrideCss(theme: EmailPreviewTheme): string {
  const T = EMAIL_THEME_TOKENS[theme];
  return `
  <style type="text/css">
    :root { color-scheme: ${theme} !important; supported-color-schemes: ${theme} !important; }
    html, body, .heaven-body, .heaven-outer-bg { background-color: ${T.outerBg} !important; color: ${T.primaryText} !important; }
    .heaven-preheader { color: ${T.outerBg} !important; }
    .heaven-card { background-color: ${T.cardBg} !important; border-color: ${T.border} !important; }
    .heaven-primary, .heaven-wordmark, .heaven-title, .heaven-inline-link { color: ${T.primaryText} !important; }
    .heaven-secondary { color: ${T.secondaryText} !important; }
    .heaven-divider-top { border-top-color: ${T.border} !important; }
    .heaven-divider-bottom { border-bottom-color: ${T.border} !important; }
    .heaven-divider-table { border-top-color: ${T.border} !important; border-bottom-color: ${T.border} !important; }
    .heaven-digit-box { background-color: ${T.otpBoxBg} !important; border-color: ${T.border} !important; color: ${T.primaryText} !important; }
    .heaven-cta-cell { background-color: ${T.ctaBg} !important; }
    .heaven-cta-link { color: ${T.ctaText} !important; }
    .heaven-legal-link { color: ${T.secondaryText} !important; }
  </style>`;
}

export function renderEmailTemplateForPreview(
  templateId: EmailTemplateId,
  vars: EmailPreviewVariables
): { template: EmailTemplateDescriptor; subject: string; html: string } {
  const template =
    HEAVEN_EMAIL_TEMPLATES.find((item) => item.id === templateId) ?? HEAVEN_EMAIL_TEMPLATES[0];

  const cleanOtp = vars.otp.replace(/\D/g, '').padStart(8, '0').slice(0, 8);
  const termsUrl = sanitizeHttpUrl(vars.termsUrl, EMAIL_LEGAL_URLS.termsOfService);
  const privacyUrl = sanitizeHttpUrl(vars.privacyUrl, EMAIL_LEGAL_URLS.privacyPolicy);
  const supportUrl = sanitizeHttpUrl(vars.supportUrl, EMAIL_LEGAL_URLS.support);

  const replacePlaceholders = (input: string) =>
    input
      .replace(
        /\{\{\s*if ge \(len \.Token\) 8\s*\}\}([\s\S]*?)\{\{\s*else\s*\}\}([\s\S]*?)\{\{\s*end\s*\}\}/g,
        (_match, digitBoxesBranch: string, fallbackBranch: string) =>
          cleanOtp.length >= 8 ? digitBoxesBranch : fallbackBranch
      )
      .replace(
        /\{\{\s*slice \.Token (\d+) (\d+)\s*\}\}/g,
        (_match, start: string, end: string) => cleanOtp.slice(Number(start), Number(end))
      )
      .replace(/\{\{\s*\.Token\s*\}\}/g, cleanOtp)
      .replace(/\{\{\s*\.ConfirmationURL\s*\}\}/g, escapeHtml(vars.confirmationUrl))
      .replace(/\{\{\s*\.Email\s*\}\}/g, escapeHtml(vars.email))
      .replace(/\{\{\s*\.NewEmail\s*\}\}/g, escapeHtml(vars.newEmail))
      .replace(/\{\{\s*\.OldEmail\s*\}\}/g, escapeHtml(vars.oldEmail))
      .replace(/\{\{\s*\.Phone\s*\}\}/g, escapeHtml(vars.phone))
      .replace(/\{\{\s*\.OldPhone\s*\}\}/g, escapeHtml(vars.oldPhone))
      .replace(/\{\{\s*\.FactorType\s*\}\}/g, escapeHtml(vars.factorType))
      .replace(/\{\{\s*\.Provider\s*\}\}/g, escapeHtml(vars.provider))
      .replaceAll(escapeHtml(EMAIL_LEGAL_URLS.termsOfService), termsUrl)
      .replaceAll(escapeHtml(EMAIL_LEGAL_URLS.privacyPolicy), privacyUrl)
      .replaceAll(escapeHtml(EMAIL_LEGAL_URLS.support), supportUrl);

  let html = replacePlaceholders(template.buildRawHtml());
  if (vars.previewTheme) {
    html = html.replace('</head>', `${buildPreviewThemeOverrideCss(vars.previewTheme)}\n</head>`);
  }

  return {
    template,
    subject: replacePlaceholders(template.subject),
    html,
  };
}
