import React, { useMemo, useState } from 'react';
import { Code2, Eye, Mail, Monitor, RefreshCw, Smartphone } from 'lucide-react';
import {
  HEAVEN_EMAIL_TEMPLATES,
  HEAVEN_OFFICIAL_LOGO_URL,
  renderEmailTemplateForPreview,
  type EmailTemplateId,
} from '../utils/emailTemplates';

function generatePreviewEightDigitCode(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(buf[0] % 100_000_000).padStart(8, '0');
}

export const EmailTemplatesPreview: React.FC<{ adminEmail: string }> = ({ adminEmail }) => {
  const [selectedId, setSelectedId] = useState<EmailTemplateId>('admin_2fa');
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [viewMode, setViewMode] = useState<'preview' | 'html'>('preview');
  const [previewOtp, setPreviewOtp] = useState<string>(() => generatePreviewEightDigitCode());

  const rendered = useMemo(
    () =>
      renderEmailTemplateForPreview(selectedId, {
        otp: previewOtp,
        confirmationUrl: 'https://heaven.cloud/auth/confirm?token=verified-session',
        email: adminEmail || 'member@heaven.cloud',
        newEmail: 'updated@heaven.cloud',
        oldEmail: adminEmail || 'member@heaven.cloud',
        phone: '+1 (555) 014-8820',
        oldPhone: '+1 (555) 010-2290',
        factorType: 'Authenticator App (TOTP)',
        provider: 'Email Verification',
      }),
    [selectedId, previewOtp, adminEmail]
  );

  const groupedTemplates = useMemo(() => {
    const groups: Array<{
      category: 'OTP & Verification' | 'Account Actions' | 'Security Notifications';
      items: typeof HEAVEN_EMAIL_TEMPLATES;
    }> = [
      { category: 'OTP & Verification', items: [] },
      { category: 'Account Actions', items: [] },
      { category: 'Security Notifications', items: [] },
    ];
    for (const tpl of HEAVEN_EMAIL_TEMPLATES) {
      const target = groups.find((g) => g.category === tpl.category);
      if (target) target.items.push(tpl);
    }
    return groups;
  }, []);

  return (
    <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Template Selector Sidebar */}
      <aside className="space-y-5 lg:col-span-4">
        <div className="rounded-3xl bg-[#FAFAFA] p-5 dark:bg-[#121212]">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white p-2 dark:bg-[#191919]">
              <img
                src={HEAVEN_OFFICIAL_LOGO_URL}
                alt="HEAVEN Official Logo"
                className="h-7 w-7 object-contain"
              />
            </div>
            <div>
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
                Email Templates
              </h2>
              <p className="text-[11px] text-[#888888]">
                {HEAVEN_EMAIL_TEMPLATES.length} active templates · 8-digit OTP enabled
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-5">
            {groupedTemplates.map((group) => (
              <div key={group.category}>
                <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#888888]">
                  {group.category}
                </p>
                <div className="mt-2 space-y-1.5">
                  {group.items.map((tpl) => {
                    const active = tpl.id === selectedId;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setSelectedId(tpl.id)}
                        className={`flex w-full items-start justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left transition-colors ${
                          active
                            ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                            : 'bg-white text-[#090909] hover:bg-[#F0F0F0] dark:bg-[#191919] dark:text-white dark:hover:bg-[#222222]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[12px] font-semibold">{tpl.name}</p>
                          <p
                            className={`mt-0.5 line-clamp-1 text-[11px] ${
                              active ? 'text-white/75 dark:text-[#090909]/70' : 'text-[#888888]'
                            }`}
                          >
                            {tpl.description}
                          </p>
                        </div>
                        {tpl.supportsOtp && (
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              active
                                ? 'bg-white/15 text-white dark:bg-[#090909]/15 dark:text-[#090909]'
                                : 'bg-[#F5F5F5] text-[#666666] dark:bg-[#252525] dark:text-[#AAAAAA]'
                            }`}
                          >
                            8-OTP
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* Live Preview Panel */}
      <section className="space-y-4 lg:col-span-8">
        <div className="rounded-3xl bg-[#FAFAFA] p-5 dark:bg-[#121212]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs text-[#888888]">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{rendered.template.deliverySource}</span>
              </div>
              <h3 className="mt-1 text-[16px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
                {rendered.subject}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {rendered.template.supportsOtp && (
                <div className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 dark:bg-[#191919]">
                  <span className="text-[11px] text-[#888888]">OTP</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    aria-label="Preview 8-digit OTP code"
                    value={previewOtp}
                    onChange={(e) => setPreviewOtp(e.target.value.replace(/\D/g, '').slice(0, 8))}
                    className="font-mono-tabular w-20 bg-transparent text-xs font-semibold tracking-[0.12em] text-[#090909] focus:outline-none dark:text-white"
                  />
                  <button
                    type="button"
                    aria-label="Generate new preview OTP"
                    onClick={() => setPreviewOtp(generatePreviewEightDigitCode())}
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] hover:bg-[#EAEAEA] dark:bg-[#252525] dark:text-white"
                  >
                    <RefreshCw className="h-3 w-3" />
                  </button>
                </div>
              )}

              <div className="flex rounded-full bg-white p-1 dark:bg-[#191919]">
                <button
                  type="button"
                  onClick={() => setViewport('desktop')}
                  aria-label="Desktop email preview"
                  className={`flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
                    viewport === 'desktop'
                      ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                      : 'text-[#888888]'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewport('mobile')}
                  aria-label="Mobile email preview"
                  className={`flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
                    viewport === 'mobile'
                      ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                      : 'text-[#888888]'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>Mobile</span>
                </button>
              </div>

              <div className="flex rounded-full bg-white p-1 dark:bg-[#191919]">
                <button
                  type="button"
                  onClick={() => setViewMode('preview')}
                  className={`flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
                    viewMode === 'preview'
                      ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                      : 'text-[#888888]'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Live</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('html')}
                  className={`flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
                    viewMode === 'html'
                      ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                      : 'text-[#888888]'
                  }`}
                >
                  <Code2 className="h-3.5 w-3.5" />
                  <span>Template Source</span>
                </button>
              </div>
            </div>
          </div>

          <div className="mt-4 flex justify-center rounded-2xl bg-[#F2F2F2] p-3 dark:bg-[#191919] sm:p-5">
            {viewMode === 'preview' ? (
              <div
                className={`w-full overflow-hidden rounded-2xl bg-white transition-all duration-200 ${
                  viewport === 'mobile' ? 'max-w-[375px]' : 'max-w-[640px]'
                }`}
              >
                <iframe
                  title={`Live Preview: ${rendered.template.name}`}
                  srcDoc={rendered.html}
                  sandbox=""
                  className="h-[740px] w-full bg-white"
                />
              </div>
            ) : (
              <pre className="max-h-[740px] w-full overflow-auto rounded-2xl bg-white p-4 font-mono text-[11px] leading-relaxed text-[#090909] dark:bg-[#121212] dark:text-[#E5E5E5]">
                {rendered.template.buildRawHtml()}
              </pre>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
