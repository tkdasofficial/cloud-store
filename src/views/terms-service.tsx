import React, { useEffect, useState } from 'react';
import { ChevronDown, Info, Loader2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { GlobalHeader } from '../components/GlobalHeader';
import type { LegalDocument } from '../types/store';
import { normalizeLegalDocument, splitParagraphs } from '../utils/legalDocs';

const FALLBACK_TERMS: LegalDocument = {
  key: 'legal_terms',
  title: 'Terms of Service',
  subtitle:
    'Platform-wide terms governing browsing, accounts, digital downloads, product licensing, and acceptable use on Cloud Store by HEAVEN.',
  version: '1.0',
  lastUpdated: '2026-12-24',
  status: 'published',
  sections: [
    {
      id: 'acceptance',
      title: 'Acceptance of Terms',
      body: 'By accessing or using Cloud Store by HEAVEN, you agree to these Terms of Service and our Privacy Policy.',
    },
    {
      id: 'ownership',
      title: 'Platform & Product Ownership',
      body: 'HEAVEN owns the Cloud Store platform interface and branding. Listed digital products remain the intellectual property of their respective developers, authors, or publishers and are governed by their stated license.',
    },
    {
      id: 'support',
      title: 'Support & Updates',
      body: 'If this document is temporarily unavailable from our database, please refresh the page or contact Support for assistance.',
    },
  ],
};

function formatIndex(idx: number): string {
  return String(idx + 1).padStart(2, '0');
}

export const TermsOfServicePage: React.FC = () => {
  const { legalDocs, publicConfigLoading, pathname, currentUser, adminSessionVerified, goBack } =
    useStore();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  useEffect(() => {
    if (!infoOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInfoOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [infoOpen]);

  const storedDoc = normalizeLegalDocument('legal_terms', legalDocs.legal_terms);
  const isAdmin = Boolean(currentUser?.role === 'admin' && adminSessionVerified);
  const doc =
    storedDoc && (storedDoc.status === 'published' || isAdmin) ? storedDoc : FALLBACK_TERMS;
  const sections = Array.isArray(doc.sections) ? doc.sections : FALLBACK_TERMS.sections;
  const currentActiveId = activeId ?? sections[0]?.id ?? null;

  const handleAnchorJump = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    setActiveId(id);
    setMobileTocOpen(false);
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
    if (window.location.hash !== `#${id}`) {
      window.history.replaceState(window.history.state, '', `${pathname}#${id}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] dark:bg-black dark:text-[#F5F5F7]">
      <GlobalHeader
        title={doc.title}
        onBack={goBack}
        backAriaLabel="Go back"
        maxWidthClassName="max-w-5xl"
        rightSlot={
          <button
            type="button"
            onClick={() => setInfoOpen(true)}
            aria-label="Document details"
            aria-haspopup="dialog"
            aria-expanded={infoOpen}
            className="flex h-9 w-9 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full text-[#0071E3] transition-colors hover:bg-black/[0.05] dark:text-[#0A84FF] dark:hover:bg-white/[0.1]"
          >
            <Info className="h-[19px] w-[19px]" strokeWidth={2} />
          </button>
        }
      />

      <main className="page-enter mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6 sm:pt-12 lg:px-8">
        {storedDoc?.status === 'draft' && isAdmin && (
          <div className="mb-8 rounded-[16px] bg-[#FFB340]/15 px-4 py-3 text-[13px] font-medium text-[#8C4600] dark:bg-[#FFB340]/20 dark:text-[#FFE59B]">
            Draft preview. Publish in Admin Settings to make this document visible to visitors.
          </div>
        )}

        {/* Editorial Document Masthead */}
        <header className="border-b border-black/[0.08] pb-8 dark:border-white/[0.1]">
          <h1 className="max-w-2xl font-display text-[30px] font-bold leading-[1.15] tracking-[-0.03em] text-[#1D1D1F] [text-wrap:balance] sm:text-[38px] dark:text-[#F5F5F7]">
            {doc.title}
          </h1>
          {doc.subtitle && (
            <p className="mt-4 max-w-[65ch] text-[15px] leading-[1.7] text-[#515154] sm:text-[16px] dark:text-[#A1A1A6]">
              {doc.subtitle}
            </p>
          )}
        </header>

        {publicConfigLoading && !storedDoc ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-5 w-5 animate-spin text-[#0071E3] dark:text-[#0A84FF]" />
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-10 lg:mt-12 lg:grid-cols-12 lg:gap-14">
            {/* Mobile collapsible Contents */}
            <div className="store-card-shadow rounded-[20px] bg-white px-5 py-2 lg:hidden dark:bg-[#1C1C1E]">
              <button
                type="button"
                aria-expanded={mobileTocOpen}
                onClick={() => setMobileTocOpen((prev) => !prev)}
                className="flex min-h-[44px] w-full items-center justify-between text-left text-[13.5px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
              >
                <span>Contents ({sections.length})</span>
                <ChevronDown
                  className={`h-4 w-4 text-[#0071E3] transition-transform duration-150 dark:text-[#0A84FF] ${
                    mobileTocOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {mobileTocOpen && (
                <ol className="mt-1 space-y-1 border-t border-black/[0.06] pb-3 pt-3 dark:border-white/[0.08]">
                  {sections.map((section, idx) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        onClick={(e) => handleAnchorJump(e, section.id)}
                        className="flex items-baseline gap-3 py-1.5 text-[13px] text-[#515154] transition-colors hover:text-[#0071E3] dark:text-[#A1A1A6] dark:hover:text-[#0A84FF]"
                      >
                        <span className="w-5 shrink-0 text-[12px] font-semibold tabular-nums text-[#0071E3] dark:text-[#0A84FF]">
                          {formatIndex(idx)}
                        </span>
                        <span className="leading-snug">{section.title}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {/* Desktop sticky Contents rail */}
            <aside className="hidden lg:col-span-4 lg:block">
              <nav
                aria-label="Table of contents"
                className="store-card-shadow sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto rounded-[22px] bg-white p-5 no-scrollbar dark:bg-[#1C1C1E]"
              >
                <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#6E6E73] dark:text-[#8E8E93]">
                  Contents
                </p>
                <ol className="space-y-1 border-t border-black/[0.06] pt-3 dark:border-white/[0.08]">
                  {sections.map((section, idx) => {
                    const isActive = currentActiveId === section.id;
                    return (
                      <li key={section.id}>
                        <a
                          href={`#${section.id}`}
                          onClick={(e) => handleAnchorJump(e, section.id)}
                          aria-current={isActive ? 'location' : undefined}
                          className={`group flex items-baseline gap-3 rounded-[10px] px-2.5 py-1.5 text-[13px] leading-snug transition-colors duration-150 ${
                            isActive
                              ? 'bg-[#0071E3]/10 font-semibold text-[#0071E3] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]'
                              : 'text-[#515154] hover:bg-black/[0.04] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:bg-white/[0.06] dark:hover:text-[#F5F5F7]'
                          }`}
                        >
                          <span
                            className={`w-5 shrink-0 text-[11px] font-semibold tabular-nums ${
                              isActive
                                ? 'text-[#0071E3] dark:text-[#0A84FF]'
                                : 'text-[#8E8E93] group-hover:text-[#515154]'
                            }`}
                          >
                            {formatIndex(idx)}
                          </span>
                          <span>{section.title}</span>
                        </a>
                      </li>
                    );
                  })}
                </ol>
              </nav>
            </aside>

            {/* Primary Reading Column */}
            <article className="store-card-shadow max-w-[68ch] rounded-[24px] bg-white p-6 sm:p-8 lg:col-span-8 dark:bg-[#1C1C1E]">
              <div className="divide-y divide-black/[0.07] dark:divide-white/[0.08]">
                {sections.map((section, idx) => (
                  <section
                    key={section.id}
                    id={section.id}
                    className="scroll-mt-24 py-7 first:pt-0 last:pb-0 sm:py-8 sm:first:pt-0"
                  >
                    <div className="flex items-baseline gap-3">
                      <span className="shrink-0 text-[13px] font-bold tabular-nums text-[#0071E3] dark:text-[#0A84FF]">
                        {formatIndex(idx)}
                      </span>
                      <h2 className="font-display text-[19px] font-bold leading-[1.3] tracking-[-0.015em] text-[#1D1D1F] sm:text-[21px] dark:text-[#F5F5F7]">
                        {section.title}
                      </h2>
                    </div>
                    <div className="mt-3.5 space-y-3.5 pl-0 text-[15px] leading-[1.75] text-[#515154] sm:pl-[30px] dark:text-[#D1D1D6]">
                      {splitParagraphs(section.body).map((para, pIdx) => (
                        <p key={pIdx} className="whitespace-pre-line">
                          {para}
                        </p>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            </article>
          </div>
        )}
      </main>

      {infoOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px] dark:bg-black/70"
          onClick={() => setInfoOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="terms-doc-info-title"
            onClick={(e) => e.stopPropagation()}
            className="store-card-shadow page-enter w-full max-w-sm rounded-[24px] bg-white p-6 dark:bg-[#1C1C1E]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="terms-doc-info-title"
                  className="font-display text-[18px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Document Details
                </h2>
                <p className="mt-1 text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                  Legal Document · Version {doc.version || '1.0'} · Updated{' '}
                  {doc.lastUpdated || '2026-12-24'} · {sections.length} sections
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                aria-label="Close document details"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black/[0.06] text-[#515154] transition-colors hover:bg-black/[0.1] dark:bg-white/[0.12] dark:text-[#A1A1A6] dark:hover:bg-white/[0.18]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-5 divide-y divide-black/[0.07] border-t border-black/[0.07] text-[13px] dark:divide-white/[0.08] dark:border-white/[0.08]">
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-[#6E6E73] dark:text-[#98989D]">Type</dt>
                <dd className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">Legal Document</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-[#6E6E73] dark:text-[#98989D]">Version</dt>
                <dd className="font-medium tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {doc.version || '1.0'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-[#6E6E73] dark:text-[#98989D]">Updated</dt>
                <dd className="font-medium tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {doc.lastUpdated || '2026-12-24'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-[#6E6E73] dark:text-[#98989D]">Sections</dt>
                <dd className="font-medium tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {sections.length}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
};

export default TermsOfServicePage;
