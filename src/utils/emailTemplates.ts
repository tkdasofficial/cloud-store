// Unified HEAVEN Cloud Store Email Design System & Template Definitions
// Design System: Pure Monochrome — Background #FFFFFF | Primary #000000 | Secondary #666666 | Borders #E5E5E5
// Used both to synchronize Supabase Auth email templates and render live in-app previews.

export const HEAVEN_OFFICIAL_LOGO_URL =
  'https://dmefngokavfhliyzxqjm.supabase.co/functions/v1/drive-media?brand=heaven-logo';

export const OFFICIAL_LOGO_DRIVE_URL =
  'https://drive.google.com/file/d/1ZWjy1_qZ0lWol3_oEA9GsMugnmVRutHb/view?usp=drivesdk';

export const EMAIL_DESIGN_TOKENS = {
  background: '#FFFFFF',
  primaryText: '#000000',
  secondaryText: '#666666',
  border: '#E5E5E5',
} as const;

export type EmailTemplateId =
  | 'user_signin_otp'
  | 'user_signup_otp'
  | 'admin_2fa'
  | 'confirmation'
  | 'reauthentication'
  | 'recovery'
  | 'magic_link'
  | 'email_change'
  | 'invite'
  | 'password_changed_notification'
  | 'email_changed_notification'
  | 'phone_changed_notification'
  | 'mfa_factor_enrolled_notification'
  | 'mfa_factor_unenrolled_notification'
  | 'identity_linked_notification'
  | 'identity_unlinked_notification';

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
}

interface ShellOptions {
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

export function renderHeavenEmailHtml(params: ShellOptions): string {
  const fontFamily =
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  const monoFamily =
    "'SF Mono', 'Roboto Mono', Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace";

  const otpSection = params.otpValue
    ? `
              <tr>
                <td style="padding: 0 0 24px 0;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: separate; border: 1px solid ${EMAIL_DESIGN_TOKENS.primaryText}; border-radius: 10px; overflow: hidden; background-color: ${EMAIL_DESIGN_TOKENS.background};">
                    <tr>
                      <td style="padding: 11px 16px; border-bottom: 1px solid ${EMAIL_DESIGN_TOKENS.border}; background-color: ${EMAIL_DESIGN_TOKENS.background};">
                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse;">
                          <tr>
                            <td align="left" style="font-family: ${fontFamily}; font-size: 10px; line-height: 14px; font-weight: 700; letter-spacing: 1.6px; text-transform: uppercase; color: ${EMAIL_DESIGN_TOKENS.primaryText};">
                              ${escapeHtml(params.otpLabel ?? '8-Digit Verification Code')}
                            </td>
                            ${
                              params.otpExpiryBadge
                                ? `<td align="right" style="font-family: ${fontFamily}; font-size: 10px; line-height: 14px; font-weight: 600; letter-spacing: 1.2px; text-transform: uppercase; color: ${EMAIL_DESIGN_TOKENS.secondaryText}; white-space: nowrap; padding-left: 12px;">
                              ${escapeHtml(params.otpExpiryBadge)}
                            </td>`
                                : ''
                            }
                          </tr>
                        </table>
                      </td>
                    </tr>
                    <tr>
                      <td class="heaven-otp-cell" align="center" bgcolor="${EMAIL_DESIGN_TOKENS.primaryText}" style="background-color: ${EMAIL_DESIGN_TOKENS.primaryText}; padding: 26px 12px 26px 18px; font-family: ${monoFamily}; font-size: 32px; line-height: 38px; font-weight: 700; letter-spacing: 6px; text-indent: 6px; color: ${EMAIL_DESIGN_TOKENS.background}; white-space: nowrap; user-select: all; -webkit-user-select: all;">
                        ${params.otpValue}
                      </td>
                    </tr>
                    <tr>
                      <td align="center" style="padding: 9px 16px; border-top: 1px solid ${EMAIL_DESIGN_TOKENS.border}; background-color: ${EMAIL_DESIGN_TOKENS.background}; font-family: ${fontFamily}; font-size: 11px; line-height: 16px; color: ${EMAIL_DESIGN_TOKENS.secondaryText};">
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
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse; border-top: 1px solid ${EMAIL_DESIGN_TOKENS.border}; border-bottom: 1px solid ${EMAIL_DESIGN_TOKENS.border};">
                    ${params.details
                      .map(
                        (item, idx) => `
                    <tr>
                      <td align="left" style="padding: 12px 0;${
                        idx > 0 ? ` border-top: 1px solid ${EMAIL_DESIGN_TOKENS.border};` : ''
                      } font-family: ${fontFamily}; font-size: 11px; line-height: 18px; font-weight: 600; letter-spacing: 1px; text-transform: uppercase; color: ${EMAIL_DESIGN_TOKENS.secondaryText}; vertical-align: top; width: 42%;">
                        ${escapeHtml(item.label)}
                      </td>
                      <td align="right" style="padding: 12px 0 12px 12px;${
                        idx > 0 ? ` border-top: 1px solid ${EMAIL_DESIGN_TOKENS.border};` : ''
                      } font-family: ${fontFamily}; font-size: 13px; line-height: 18px; font-weight: 600; color: ${EMAIL_DESIGN_TOKENS.primaryText}; vertical-align: top; word-break: break-word;">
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
                      <td align="center" bgcolor="${EMAIL_DESIGN_TOKENS.primaryText}" style="background-color: ${EMAIL_DESIGN_TOKENS.primaryText}; border-radius: 8px;">
                        <a href="${params.ctaUrl}" target="_blank" style="display: block; padding: 14px 24px; font-family: ${fontFamily}; font-size: 13px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; line-height: 20px; color: ${EMAIL_DESIGN_TOKENS.background}; text-decoration: none; border-radius: 8px;">
                          ${escapeHtml(params.ctaLabel)}
                        </a>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>`
      : '';

  const expirationHtml = params.expirationNotice
    ? `<p style="margin: 0 0 4px 0; font-family: ${fontFamily}; font-size: 12px; line-height: 18px; font-weight: 700; color: ${EMAIL_DESIGN_TOKENS.primaryText};">${escapeHtml(
        params.expirationNotice
      )}</p>`
    : '';

  const fallbackHtml = params.fallbackUrl
    ? `
              <tr>
                <td style="padding: 20px 0 0 0;">
                  <p style="margin: 0; font-family: ${fontFamily}; font-size: 11px; line-height: 18px; color: ${EMAIL_DESIGN_TOKENS.secondaryText}; word-break: break-all;">
                    Button not working? Copy and paste this URL into your browser:<br />
                    <a href="${params.fallbackUrl}" target="_blank" style="color: ${EMAIL_DESIGN_TOKENS.primaryText}; text-decoration: underline;">${params.fallbackUrl}</a>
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
<body style="margin: 0; padding: 0; background-color: ${EMAIL_DESIGN_TOKENS.background}; color: ${EMAIL_DESIGN_TOKENS.primaryText}; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%;">
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; font-size: 1px; line-height: 1px; color: ${EMAIL_DESIGN_TOKENS.background};">
    ${escapeHtml(params.preheader)}
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${EMAIL_DESIGN_TOKENS.background}" style="width: 100%; background-color: ${EMAIL_DESIGN_TOKENS.background}; border-collapse: collapse;">
    <tr>
      <td class="heaven-outer-pad" align="center" style="padding: 36px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; max-width: 560px; background-color: ${EMAIL_DESIGN_TOKENS.background}; border: 1px solid ${EMAIL_DESIGN_TOKENS.border}; border-radius: 12px; overflow: hidden; border-collapse: separate;">
          <tr>
            <td bgcolor="${EMAIL_DESIGN_TOKENS.primaryText}" style="background-color: ${EMAIL_DESIGN_TOKENS.primaryText}; height: 4px; font-size: 1px; line-height: 1px;">&nbsp;</td>
          </tr>
          <tr>
            <td class="heaven-header-pad" align="center" style="padding: 32px 32px 24px 32px; border-bottom: 1px solid ${EMAIL_DESIGN_TOKENS.border};">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;">
                <tr>
                  <td align="center" valign="middle" style="padding: 0;">
                    <img src="${HEAVEN_OFFICIAL_LOGO_URL}" alt="HEAVEN" width="48" height="48" style="display: block; width: 48px; height: 48px; border: 0; outline: none; text-decoration: none;" />
                  </td>
                </tr>
              </table>
              <p style="margin: 12px 0 0 0; font-family: ${fontFamily}; font-size: 12px; line-height: 16px; font-weight: 700; letter-spacing: 4px; text-transform: uppercase; color: ${EMAIL_DESIGN_TOKENS.primaryText};">
                HEAVEN
              </p>
              <p style="margin: 3px 0 0 0; font-family: ${fontFamily}; font-size: 10px; line-height: 14px; font-weight: 600; letter-spacing: 2px; text-transform: uppercase; color: ${EMAIL_DESIGN_TOKENS.secondaryText};">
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
                  <td style="padding: 0 0 8px 0; font-family: ${fontFamily}; font-size: 10px; line-height: 14px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: ${EMAIL_DESIGN_TOKENS.secondaryText};">
                    ${escapeHtml(params.eyebrow)}
                  </td>
                </tr>`
                    : ''
                }
                <tr>
                  <td style="padding: 0 0 12px 0; font-family: ${fontFamily}; font-size: 24px; line-height: 30px; font-weight: 700; letter-spacing: -0.4px; color: ${EMAIL_DESIGN_TOKENS.primaryText};">
                    ${escapeHtml(params.title)}
                  </td>
                </tr>
                <tr>
                  <td style="padding: 0 0 24px 0; font-family: ${fontFamily}; font-size: 14px; line-height: 22px; color: ${EMAIL_DESIGN_TOKENS.secondaryText};">
                    ${params.intro}
                  </td>
                </tr>
                ${otpSection}
                ${ctaSection}
                ${detailsSection}
                <tr>
                  <td style="padding: 2px 0 2px 14px; border-left: 2px solid ${EMAIL_DESIGN_TOKENS.primaryText};">
                    ${expirationHtml}
                    <p style="margin: 0; font-family: ${fontFamily}; font-size: 12px; line-height: 19px; color: ${EMAIL_DESIGN_TOKENS.secondaryText};">
                      ${escapeHtml(params.securityWarning)}
                    </p>
                  </td>
                </tr>
                ${fallbackHtml}
              </table>
            </td>
          </tr>
          <tr>
            <td class="heaven-footer-pad" style="padding: 20px 32px 26px 32px; border-top: 1px solid ${EMAIL_DESIGN_TOKENS.border};">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td align="left" style="font-family: ${fontFamily}; font-size: 11px; line-height: 16px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: ${EMAIL_DESIGN_TOKENS.primaryText};">
                    HEAVEN Cloud Store
                  </td>
                  <td align="right" style="font-family: ${fontFamily}; font-size: 11px; line-height: 16px; color: ${EMAIL_DESIGN_TOKENS.secondaryText}; white-space: nowrap;">
                    Security Notice
                  </td>
                </tr>
                <tr>
                  <td colspan="2" style="padding: 8px 0 0 0; font-family: ${fontFamily}; font-size: 11px; line-height: 17px; color: ${EMAIL_DESIGN_TOKENS.secondaryText};">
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

export const HEAVEN_EMAIL_TEMPLATES: EmailTemplateDescriptor[] = [
  {
    id: 'user_signin_otp',
    name: 'User Sign-In Verification (OTP)',
    category: 'OTP & Verification',
    description: 'Live 8-digit one-time verification code sent when existing users sign in.',
    subject: 'HEAVEN Cloud Store — Your 8-Digit Verification Code',
    deliverySource: 'Edge Function: user-auth-otp (signin)',
    supportsOtp: true,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Your 8-digit verification code for HEAVEN Cloud Store.',
        eyebrow: 'Sign-In Verification',
        title: 'Sign In to Your Account',
        intro:
          'Enter the 8-digit verification code below to sign in to HEAVEN Cloud Store.',
        otpValue: '{{ .Token }}',
        otpLabel: '8-Digit Verification Code',
        otpExpiryBadge: '5 min · Single-use',
        expirationNotice: 'Expires in 5 minutes · Single-use only.',
        securityWarning:
          'If you did not request this code, you can safely ignore this email. Never share verification codes with anyone.',
      }),
  },
  {
    id: 'user_signup_otp',
    name: 'User Sign-Up Verification (OTP)',
    category: 'OTP & Verification',
    description: 'Live 8-digit one-time verification code sent to confirm new user accounts.',
    subject: 'HEAVEN Cloud Store — Your 8-Digit Verification Code',
    deliverySource: 'Edge Function: user-auth-otp (signup)',
    supportsOtp: true,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Your 8-digit verification code for HEAVEN Cloud Store.',
        eyebrow: 'Account Verification',
        title: 'Verify Your Email Address',
        intro:
          'Enter the 8-digit verification code below to confirm your email and finish setting up your HEAVEN Cloud Store account.',
        otpValue: '{{ .Token }}',
        otpLabel: '8-Digit Verification Code',
        otpExpiryBadge: '5 min · Single-use',
        expirationNotice: 'Expires in 5 minutes · Single-use only.',
        securityWarning:
          'If you did not request this code, you can safely ignore this email. Never share verification codes with anyone.',
      }),
  },
  {
    id: 'admin_2fa',
    name: 'Administrator 2FA Verification',
    category: 'OTP & Verification',
    description: 'Mandatory 8-digit two-factor authentication OTP sent during Admin sign-in.',
    subject: 'HEAVEN Cloud Store — Admin Verification Code',
    deliverySource: 'Edge Function: admin-auth-otp',
    supportsOtp: true,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Your 8-digit HEAVEN Administrator security verification code.',
        eyebrow: 'Administrator Security',
        title: 'Verify Administrator Sign-In',
        intro:
          'Enter the 8-digit verification code below on the HEAVEN security screen to authorize your Administrator session.',
        otpValue: '{{ .Token }}',
        otpLabel: '8-Digit Security Code',
        otpExpiryBadge: '5 min · Single-use',
        expirationNotice: 'Expires in 5 minutes · Single-use only.',
        securityWarning:
          'Do not share this code with anyone. If you did not initiate this Administrator sign-in, change your password immediately and review account activity.',
      }),
  },
  {
    id: 'confirmation',
    name: 'Email Verification (Sign Up)',
    category: 'OTP & Verification',
    description: 'Sent to verify new account email addresses using an 8-digit OTP or link.',
    subject: 'Confirm your email address — HEAVEN Cloud Store',
    deliverySource: 'Supabase Auth: mailer_templates_confirmation_content',
    supportsOtp: true,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Confirm your email address to activate your HEAVEN Cloud Store account.',
        eyebrow: 'Account Verification',
        title: 'Confirm Your Email Address',
        intro:
          'Welcome to HEAVEN Cloud Store. Enter the 8-digit verification code below or select Confirm Email Address to activate your account.',
        otpValue: '{{ .Token }}',
        otpLabel: '8-Digit Verification Code',
        otpExpiryBadge: '10 min · Single-use',
        ctaLabel: 'Confirm Email Address',
        ctaUrl: '{{ .ConfirmationURL }}',
        expirationNotice: 'Verification code & link expire in 10 minutes.',
        securityWarning:
          'Never share this verification code with anyone. If you did not create a HEAVEN Cloud Store account, you can safely ignore this message.',
        fallbackUrl: '{{ .ConfirmationURL }}',
      }),
  },
  {
    id: 'reauthentication',
    name: 'Identity Reauthentication (OTP)',
    category: 'OTP & Verification',
    description: '8-digit single-use OTP confirming sensitive account security changes.',
    subject: '{{ .Token }} is your HEAVEN Cloud Store verification code',
    deliverySource: 'Supabase Auth: mailer_templates_reauthentication_content',
    supportsOtp: true,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Enter your 8-digit HEAVEN Cloud Store identity verification code.',
        eyebrow: 'Identity Verification',
        title: 'Confirm Your Identity',
        intro:
          'Use the 8-digit verification code below to confirm your identity before completing your security request.',
        otpValue: '{{ .Token }}',
        otpLabel: '8-Digit Verification Code',
        otpExpiryBadge: '10 min · Single-use',
        expirationNotice: 'Expires in 10 minutes · Single-use only.',
        securityWarning:
          'Do not share this verification code with anyone. If you did not request identity verification, secure your password immediately.',
      }),
  },
  {
    id: 'recovery',
    name: 'Password Reset & Recovery',
    category: 'Account Actions',
    description: 'Provides both the 8-digit recovery code and one-click reset password link.',
    subject: 'Reset your password — HEAVEN Cloud Store',
    deliverySource: 'Supabase Auth: mailer_templates_recovery_content',
    supportsOtp: true,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Reset your HEAVEN Cloud Store password using the code or link inside.',
        eyebrow: 'Password Recovery',
        title: 'Reset Your Password',
        intro:
          'We received a request to reset your HEAVEN Cloud Store password. Enter the 8-digit recovery code on the reset screen or select Reset Password below.',
        otpValue: '{{ .Token }}',
        otpLabel: '8-Digit Recovery Code',
        otpExpiryBadge: '10 min · Single-use',
        ctaLabel: 'Reset Password',
        ctaUrl: '{{ .ConfirmationURL }}',
        expirationNotice: 'Recovery code & link expire in 10 minutes.',
        securityWarning:
          'Do not forward this email or share the recovery code. If you did not request a password reset, no action is needed and your password remains unchanged.',
        fallbackUrl: '{{ .ConfirmationURL }}',
      }),
  },
  {
    id: 'magic_link',
    name: 'Login Verification Link',
    category: 'Account Actions',
    description: 'One-time sign-in link and 8-digit code for passwordless login verification.',
    subject: 'Your sign-in link — HEAVEN Cloud Store',
    deliverySource: 'Supabase Auth: mailer_templates_magic_link_content',
    supportsOtp: true,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Use this one-time link or 8-digit code to sign in to HEAVEN Cloud Store.',
        eyebrow: 'Sign-In Verification',
        title: 'Sign In to HEAVEN Cloud Store',
        intro:
          'Enter the 8-digit verification code or select Sign In below to continue into your HEAVEN Cloud Store account.',
        otpValue: '{{ .Token }}',
        otpLabel: '8-Digit Sign-In Code',
        otpExpiryBadge: '10 min · Single-use',
        ctaLabel: 'Sign In',
        ctaUrl: '{{ .ConfirmationURL }}',
        expirationNotice: 'Expires in 10 minutes · Single-use only.',
        securityWarning:
          'Never share this sign-in code or link with anyone. If you did not request to sign in, you can safely disregard this email.',
        fallbackUrl: '{{ .ConfirmationURL }}',
      }),
  },
  {
    id: 'email_change',
    name: 'Email Change Confirmation',
    category: 'Account Actions',
    description: 'Confirms updating an account email address to {{ .NewEmail }}.',
    subject: 'Confirm your new email address — HEAVEN Cloud Store',
    deliverySource: 'Supabase Auth: mailer_templates_email_change_content',
    supportsOtp: true,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Confirm updating your HEAVEN Cloud Store account email address.',
        eyebrow: 'Email Update',
        title: 'Confirm Your New Email Address',
        intro:
          'Use the 8-digit confirmation code or select the button below to confirm <strong style="color: #000000;">{{ .NewEmail }}</strong> as your updated HEAVEN Cloud Store email address.',
        otpValue: '{{ .Token }}',
        otpLabel: '8-Digit Confirmation Code',
        otpExpiryBadge: '10 min · Single-use',
        ctaLabel: 'Confirm New Email Address',
        ctaUrl: '{{ .ConfirmationURL }}',
        details: [{ label: 'New Email', value: '{{ .NewEmail }}' }],
        expirationNotice: 'Confirmation code & link expire in 10 minutes.',
        securityWarning:
          'If you did not request this email change, ignore this message and review your account security settings immediately.',
        fallbackUrl: '{{ .ConfirmationURL }}',
      }),
  },
  {
    id: 'invite',
    name: 'Account Invitation',
    category: 'Account Actions',
    description: 'Sent when an administrator or authorized workflow invites a new account.',
    subject: 'You have been invited — HEAVEN Cloud Store',
    deliverySource: 'Supabase Auth: mailer_templates_invite_content',
    supportsOtp: false,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Accept your invitation to join HEAVEN Cloud Store.',
        eyebrow: 'Account Invitation',
        title: 'Accept Your Invitation',
        intro:
          'You have been invited to create an account on HEAVEN Cloud Store. Select Accept Invitation below to complete setup.',
        ctaLabel: 'Accept Invitation',
        ctaUrl: '{{ .ConfirmationURL }}',
        expirationNotice: 'Invitation links are valid for one-time activation.',
        securityWarning:
          'Only accept this invitation if you expected access to HEAVEN Cloud Store. If unexpected, you may safely ignore this message.',
        fallbackUrl: '{{ .ConfirmationURL }}',
      }),
  },
  {
    id: 'password_changed_notification',
    name: 'Security Notice: Password Changed',
    category: 'Security Notifications',
    description: 'Sent when an account password is updated.',
    subject: 'Your password was changed — HEAVEN Cloud Store',
    deliverySource: 'Supabase Auth: mailer_templates_password_changed_notification_content',
    supportsOtp: false,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Security alert: your HEAVEN Cloud Store password was updated.',
        eyebrow: 'Security Notification',
        title: 'Your Password Was Changed',
        intro:
          'This notice confirms that the password for your HEAVEN Cloud Store account (<strong style="color: #000000;">{{ .Email }}</strong>) was recently updated.',
        details: [{ label: 'Account', value: '{{ .Email }}' }],
        securityWarning:
          'If you made this change, no further action is required. If you did not authorize it, reset your password immediately.',
      }),
  },
  {
    id: 'email_changed_notification',
    name: 'Security Notice: Email Changed',
    category: 'Security Notifications',
    description: 'Notifies the account holder when their registered email address changes.',
    subject: 'Your email address was changed — HEAVEN Cloud Store',
    deliverySource: 'Supabase Auth: mailer_templates_email_changed_notification_content',
    supportsOtp: false,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Security alert: your HEAVEN Cloud Store email address was changed.',
        eyebrow: 'Security Notification',
        title: 'Your Email Address Was Changed',
        intro:
          'The registered email address for your HEAVEN Cloud Store account has been updated.',
        details: [
          { label: 'Previous Email', value: '{{ .OldEmail }}' },
          { label: 'Updated Email', value: '{{ .Email }}' },
        ],
        securityWarning:
          'If you did not authorize this email address change, secure your account and contact support immediately.',
      }),
  },
  {
    id: 'phone_changed_notification',
    name: 'Security Notice: Phone Changed',
    category: 'Security Notifications',
    description: 'Notifies the user when their account phone number changes.',
    subject: 'Your phone number was changed — HEAVEN Cloud Store',
    deliverySource: 'Supabase Auth: mailer_templates_phone_changed_notification_content',
    supportsOtp: false,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Security alert: your HEAVEN Cloud Store phone number was changed.',
        eyebrow: 'Security Notification',
        title: 'Your Phone Number Was Changed',
        intro:
          'The phone number associated with your HEAVEN Cloud Store account has been updated.',
        details: [
          { label: 'Previous Phone', value: '{{ .OldPhone }}' },
          { label: 'Updated Phone', value: '{{ .Phone }}' },
        ],
        securityWarning:
          'If you did not make this update, secure your account credentials and contact support immediately.',
      }),
  },
  {
    id: 'mfa_factor_enrolled_notification',
    name: 'Security Notice: Verification Method Added',
    category: 'Security Notifications',
    description: 'Sent when a new multi-factor verification method is enrolled.',
    subject: 'A new verification method was added — HEAVEN Cloud Store',
    deliverySource: 'Supabase Auth: mailer_templates_mfa_factor_enrolled_notification_content',
    supportsOtp: false,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Security alert: a new verification method was added to your account.',
        eyebrow: 'Security Notification',
        title: 'Verification Method Added',
        intro:
          'A new multi-factor verification method was added to protect your HEAVEN Cloud Store account.',
        details: [{ label: 'Method', value: '{{ .FactorType }}' }],
        securityWarning:
          'If you did not add this verification factor, revoke active sessions and update your password immediately.',
      }),
  },
  {
    id: 'mfa_factor_unenrolled_notification',
    name: 'Security Notice: Verification Method Removed',
    category: 'Security Notifications',
    description: 'Sent when a multi-factor verification method is removed.',
    subject: 'A verification method was removed — HEAVEN Cloud Store',
    deliverySource: 'Supabase Auth: mailer_templates_mfa_factor_unenrolled_notification_content',
    supportsOtp: false,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Security alert: a verification method was removed from your account.',
        eyebrow: 'Security Notification',
        title: 'Verification Method Removed',
        intro:
          'A multi-factor verification method was removed from your HEAVEN Cloud Store account.',
        details: [{ label: 'Removed Method', value: '{{ .FactorType }}' }],
        securityWarning:
          'If you did not remove this verification factor, change your password and re-enable verification immediately.',
      }),
  },
  {
    id: 'identity_linked_notification',
    name: 'Security Notice: Sign-In Method Linked',
    category: 'Security Notifications',
    description: 'Sent when an external sign-in provider is linked.',
    subject: 'A new sign-in method was linked — HEAVEN Cloud Store',
    deliverySource: 'Supabase Auth: mailer_templates_identity_linked_notification_content',
    supportsOtp: false,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Security alert: a sign-in method was linked to your account.',
        eyebrow: 'Security Notification',
        title: 'Sign-In Method Linked',
        intro:
          'A new sign-in identity provider was linked to your HEAVEN Cloud Store account.',
        details: [
          { label: 'Provider', value: '{{ .Provider }}' },
          { label: 'Account', value: '{{ .Email }}' },
        ],
        securityWarning:
          'If you did not authorize linking this sign-in method, remove it immediately and reset your password.',
      }),
  },
  {
    id: 'identity_unlinked_notification',
    name: 'Security Notice: Sign-In Method Removed',
    category: 'Security Notifications',
    description: 'Sent when a linked sign-in provider is removed.',
    subject: 'A sign-in method was removed — HEAVEN Cloud Store',
    deliverySource: 'Supabase Auth: mailer_templates_identity_unlinked_notification_content',
    supportsOtp: false,
    buildRawHtml: () =>
      renderHeavenEmailHtml({
        preheader: 'Security alert: a sign-in method was removed from your account.',
        eyebrow: 'Security Notification',
        title: 'Sign-In Method Removed',
        intro:
          'A linked sign-in identity provider was removed from your HEAVEN Cloud Store account.',
        details: [
          { label: 'Provider', value: '{{ .Provider }}' },
          { label: 'Account', value: '{{ .Email }}' },
        ],
        securityWarning:
          'If you did not authorize removing this sign-in method, review your account security immediately.',
      }),
  },
];

export function renderEmailTemplateForPreview(
  templateId: EmailTemplateId,
  vars: EmailPreviewVariables
): { template: EmailTemplateDescriptor; subject: string; html: string } {
  const template =
    HEAVEN_EMAIL_TEMPLATES.find((item) => item.id === templateId) ?? HEAVEN_EMAIL_TEMPLATES[0];

  const cleanOtp = vars.otp.replace(/\D/g, '').padStart(8, '0').slice(0, 8);
  const replacePlaceholders = (input: string) =>
    input
      .replace(/\{\{\s*\.Token\s*\}\}/g, cleanOtp)
      .replace(/\{\{\s*\.ConfirmationURL\s*\}\}/g, escapeHtml(vars.confirmationUrl))
      .replace(/\{\{\s*\.Email\s*\}\}/g, escapeHtml(vars.email))
      .replace(/\{\{\s*\.NewEmail\s*\}\}/g, escapeHtml(vars.newEmail))
      .replace(/\{\{\s*\.OldEmail\s*\}\}/g, escapeHtml(vars.oldEmail))
      .replace(/\{\{\s*\.Phone\s*\}\}/g, escapeHtml(vars.phone))
      .replace(/\{\{\s*\.OldPhone\s*\}\}/g, escapeHtml(vars.oldPhone))
      .replace(/\{\{\s*\.FactorType\s*\}\}/g, escapeHtml(vars.factorType))
      .replace(/\{\{\s*\.Provider\s*\}\}/g, escapeHtml(vars.provider));

  return {
    template,
    subject: replacePlaceholders(template.subject),
    html: replacePlaceholders(template.buildRawHtml()),
  };
}
