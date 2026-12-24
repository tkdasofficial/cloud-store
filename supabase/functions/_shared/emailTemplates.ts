// Unified HEAVEN Cloud Store HTML Email Template System (Edge Runtime)
// Design System: Pure Monochrome — Background #FFFFFF | Primary #000000 | Secondary #666666 | Borders #E5E5E5

export const HEAVEN_OFFICIAL_LOGO_URL =
  'https://dmefngokavfhliyzxqjm.supabase.co/functions/v1/drive-media?brand=heaven-logo';

export const OFFICIAL_LOGO_DRIVE_URL =
  'https://drive.google.com/file/d/1ZWjy1_qZ0lWol3_oEA9GsMugnmVRutHb/view?usp=drivesdk';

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
  otpExpiryBadge?: string;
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
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: separate; border: 1px solid ${EMAIL_COLORS.primaryText}; border-radius: 10px; overflow: hidden; background-color: ${EMAIL_COLORS.background};">
                    <tr>
                      <td style="padding: 11px 16px; border-bottom: 1px solid ${EMAIL_COLORS.border}; background-color: ${EMAIL_COLORS.background};">
                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse;">
                          <tr>
                            <td align="left" style="font-family: ${fontFamily}; font-size: 10px; line-height: 14px; font-weight: 700; letter-spacing: 1.6px; text-transform: uppercase; color: ${EMAIL_COLORS.primaryText};">
                              ${escapeHtml(params.otpLabel ?? '8-Digit Verification Code')}
                            </td>
                            ${
                              params.otpExpiryBadge
                                ? `<td align="right" style="font-family: ${fontFamily}; font-size: 10px; line-height: 14px; font-weight: 600; letter-spacing: 1.2px; text-transform: uppercase; color: ${EMAIL_COLORS.secondaryText}; white-space: nowrap; padding-left: 12px;">
                              ${escapeHtml(params.otpExpiryBadge)}
                            </td>`
                                : ''
                            }
                          </tr>
                        </table>
                      </td>
                    </tr>
                    <tr>
                      <td class="heaven-otp-cell" align="center" bgcolor="${EMAIL_COLORS.primaryText}" style="background-color: ${EMAIL_COLORS.primaryText}; padding: 26px 12px 26px 18px; font-family: ${monoFamily}; font-size: 32px; line-height: 38px; font-weight: 700; letter-spacing: 6px; text-indent: 6px; color: ${EMAIL_COLORS.background}; white-space: nowrap; user-select: all; -webkit-user-select: all;">
                        ${params.otpValue}
                      </td>
                    </tr>
                    <tr>
                      <td align="center" style="padding: 9px 16px; border-top: 1px solid ${EMAIL_COLORS.border}; background-color: ${EMAIL_COLORS.background}; font-family: ${fontFamily}; font-size: 11px; line-height: 16px; color: ${EMAIL_COLORS.secondaryText};">
                        Enter all 8 digits &middot; Tap or double-click the code to copy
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
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse; border-top: 1px solid ${EMAIL_COLORS.border}; border-bottom: 1px solid ${EMAIL_COLORS.border};">
                    ${params.details
                      .map(
                        (item, idx) => `
                    <tr>
                      <td align="left" style="padding: 12px 0;${
                        idx > 0 ? ` border-top: 1px solid ${EMAIL_COLORS.border};` : ''
                      } font-family: ${fontFamily}; font-size: 11px; line-height: 18px; font-weight: 600; letter-spacing: 1px; text-transform: uppercase; color: ${EMAIL_COLORS.secondaryText}; vertical-align: top; width: 42%;">
                        ${escapeHtml(item.label)}
                      </td>
                      <td align="right" style="padding: 12px 0 12px 12px;${
                        idx > 0 ? ` border-top: 1px solid ${EMAIL_COLORS.border};` : ''
                      } font-family: ${fontFamily}; font-size: 13px; line-height: 18px; font-weight: 600; color: ${EMAIL_COLORS.primaryText}; vertical-align: top; word-break: break-word;">
                        ${item.value}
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
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: separate;">
                    <tr>
                      <td align="center" bgcolor="${EMAIL_COLORS.primaryText}" style="background-color: ${EMAIL_COLORS.primaryText}; border-radius: 8px;">
                        <a href="${params.ctaUrl}" target="_blank" style="display: block; padding: 14px 24px; font-family: ${fontFamily}; font-size: 13px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; line-height: 20px; color: ${EMAIL_COLORS.background}; text-decoration: none; border-radius: 8px;">
                          ${escapeHtml(params.ctaLabel)}
                        </a>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>`
      : '';

  const expirationHtml = params.expirationNotice
    ? `<p style="margin: 0 0 4px 0; font-family: ${fontFamily}; font-size: 12px; line-height: 18px; font-weight: 700; color: ${EMAIL_COLORS.primaryText};">${escapeHtml(
        params.expirationNotice
      )}</p>`
    : '';

  const fallbackHtml = params.fallbackUrl
    ? `
              <tr>
                <td style="padding: 20px 0 0 0;">
                  <p style="margin: 0; font-family: ${fontFamily}; font-size: 11px; line-height: 18px; color: ${EMAIL_COLORS.secondaryText}; word-break: break-all;">
                    Button not working? Copy and paste this URL into your browser:<br />
                    <a href="${params.fallbackUrl}" target="_blank" style="color: ${EMAIL_COLORS.primaryText}; text-decoration: underline;">${params.fallbackUrl}</a>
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
  <style type="text/css">
    @media only screen and (max-width: 480px) {
      .heaven-outer-pad { padding: 20px 12px !important; }
      .heaven-header-pad { padding: 28px 20px 22px 20px !important; }
      .heaven-body-pad { padding: 26px 20px 24px 20px !important; }
      .heaven-footer-pad { padding: 18px 20px 24px 20px !important; }
      .heaven-otp-cell { font-size: 26px !important; line-height: 32px !important; letter-spacing: 5px !important; text-indent: 5px !important; padding: 22px 8px 22px 13px !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: ${EMAIL_COLORS.background}; color: ${EMAIL_COLORS.primaryText}; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%;">
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; font-size: 1px; line-height: 1px; color: ${EMAIL_COLORS.background};">
    ${escapeHtml(params.preheader)}
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${EMAIL_COLORS.background}" style="width: 100%; background-color: ${EMAIL_COLORS.background}; border-collapse: collapse;">
    <tr>
      <td class="heaven-outer-pad" align="center" style="padding: 36px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; max-width: 560px; background-color: ${EMAIL_COLORS.background}; border: 1px solid ${EMAIL_COLORS.border}; border-radius: 12px; overflow: hidden; border-collapse: separate;">
          <tr>
            <td bgcolor="${EMAIL_COLORS.primaryText}" style="background-color: ${EMAIL_COLORS.primaryText}; height: 4px; font-size: 1px; line-height: 1px;">&nbsp;</td>
          </tr>
          <tr>
            <td class="heaven-header-pad" align="center" style="padding: 32px 32px 24px 32px; border-bottom: 1px solid ${EMAIL_COLORS.border};">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;">
                <tr>
                  <td align="center" valign="middle" style="padding: 0;">
                    <img src="${HEAVEN_OFFICIAL_LOGO_URL}" alt="HEAVEN" width="48" height="48" style="display: block; width: 48px; height: 48px; border: 0; outline: none; text-decoration: none;" />
                  </td>
                </tr>
              </table>
              <p style="margin: 12px 0 0 0; font-family: ${fontFamily}; font-size: 12px; line-height: 16px; font-weight: 700; letter-spacing: 4px; text-transform: uppercase; color: ${EMAIL_COLORS.primaryText};">
                HEAVEN
              </p>
              <p style="margin: 3px 0 0 0; font-family: ${fontFamily}; font-size: 10px; line-height: 14px; font-weight: 600; letter-spacing: 2px; text-transform: uppercase; color: ${EMAIL_COLORS.secondaryText};">
                Cloud Store
              </p>
            </td>
          </tr>
          <tr>
            <td class="heaven-body-pad" style="padding: 32px 32px 28px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse;">
                ${
                  params.eyebrow
                    ? `<tr>
                  <td style="padding: 0 0 8px 0; font-family: ${fontFamily}; font-size: 10px; line-height: 14px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: ${EMAIL_COLORS.secondaryText};">
                    ${escapeHtml(params.eyebrow)}
                  </td>
                </tr>`
                    : ''
                }
                <tr>
                  <td style="padding: 0 0 12px 0; font-family: ${fontFamily}; font-size: 24px; line-height: 30px; font-weight: 700; letter-spacing: -0.4px; color: ${EMAIL_COLORS.primaryText};">
                    ${escapeHtml(params.title)}
                  </td>
                </tr>
                <tr>
                  <td style="padding: 0 0 24px 0; font-family: ${fontFamily}; font-size: 14px; line-height: 22px; color: ${EMAIL_COLORS.secondaryText};">
                    ${params.intro}
                  </td>
                </tr>
                ${otpSection}
                ${ctaSection}
                ${detailsSection}
                <tr>
                  <td style="padding: 2px 0 2px 14px; border-left: 2px solid ${EMAIL_COLORS.primaryText};">
                    ${expirationHtml}
                    <p style="margin: 0; font-family: ${fontFamily}; font-size: 12px; line-height: 19px; color: ${EMAIL_COLORS.secondaryText};">
                      ${escapeHtml(params.securityWarning)}
                    </p>
                  </td>
                </tr>
                ${fallbackHtml}
              </table>
            </td>
          </tr>
          <tr>
            <td class="heaven-footer-pad" style="padding: 20px 32px 26px 32px; border-top: 1px solid ${EMAIL_COLORS.border};">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td align="left" style="font-family: ${fontFamily}; font-size: 11px; line-height: 16px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: ${EMAIL_COLORS.primaryText};">
                    HEAVEN Cloud Store
                  </td>
                  <td align="right" style="font-family: ${fontFamily}; font-size: 11px; line-height: 16px; color: ${EMAIL_COLORS.secondaryText}; white-space: nowrap;">
                    Security Notice
                  </td>
                </tr>
                <tr>
                  <td colspan="2" style="padding: 8px 0 0 0; font-family: ${fontFamily}; font-size: 11px; line-height: 17px; color: ${EMAIL_COLORS.secondaryText};">
                    This is an automated message regarding your account security. Please do not reply directly to this email.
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
    otpExpiryBadge: '5 min · Single-use',
    expirationNotice: 'Expires in 5 minutes · Single-use only.',
    securityWarning:
      'Do not share this code with anyone. If you did not initiate this Administrator sign-in, change your password immediately and review account activity.',
  });

  return { subject, text, html };
}

export function buildUserOtpEmailContent(
  otp: string,
  flow: 'signin' | 'signup',
  storeName = 'HEAVEN Cloud Store'
): {
  subject: string;
  text: string;
  html: string;
} {
  const cleanOtp = otp.replace(/\D/g, '').slice(0, 8);
  const isSignup = flow === 'signup';
  const subject = `${storeName} — Your 8-Digit Verification Code`;
  const text = [
    `${storeName} — Email Verification`,
    '',
    `Your 8-digit verification code is: ${cleanOtp}`,
    '',
    isSignup
      ? `Purpose: Verify your email address to create your ${storeName} account.`
      : `Purpose: Sign in to your ${storeName} account.`,
    'Expiration: This code expires in 5 minutes and can only be used once.',
    'Security Notice: Never share this code with anyone.',
  ].join('\n');

  const html = renderHeavenEmailHtml({
    preheader: `Your 8-digit verification code for ${storeName}.`,
    eyebrow: isSignup ? 'Account Verification' : 'Sign-In Verification',
    title: isSignup ? 'Verify Your Email Address' : 'Sign In to Your Account',
    intro: isSignup
      ? `Enter the 8-digit verification code below to confirm your email and continue setting up your ${escapeHtml(storeName)} account.`
      : `Enter the 8-digit verification code below to sign in to ${escapeHtml(storeName)}.`,
    otpValue: cleanOtp,
    otpLabel: '8-Digit Verification Code',
    otpExpiryBadge: '5 min · Single-use',
    expirationNotice: 'Expires in 5 minutes · Single-use only.',
    securityWarning:
      'If you did not request this code, you can safely ignore this email. Never share verification codes with anyone.',
  });

  return { subject, text, html };
}
