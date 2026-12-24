import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronDown, Info, Loader2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { LegalDocument } from '../types/store';
import { normalizeLegalDocument, splitParagraphs } from '../utils/legalDocs';

const FALLBACK_TERMS: LegalDocument = {
  key: 'legal_terms',
  title: 'Terms of Service',
  subtitle:
    'Platform-wide terms governing browsing, accounts, digital downloads, product licensing, and acceptable use on HEAVEN Cloud Store.',
  version: '1.0',
  lastUpdated: '2026-12-24',
  status: 'published',
  sections: [
    {
      id: 'acceptance',
      title: 'Acceptance of Terms',
      body: 'By accessing or using HEAVEN Cloud Store, you agree to these Terms of Service and our Privacy Policy.',
    },
    {
      id: 'ownership',
      title: 'Platform & Product Ownership',
      body: 'HEAVEN Cloud Store owns the platform interface and branding. Listed digital products remain the intellectual property of their respective developers, authors, or publishers and are governed by their stated license.',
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
    <div className="min-h-screen bg-white text-[#090909] dark:bg-[#090909] dark:text-white">
      <header className="sticky top-0 z-30 border-b border-[#EBEBEB] bg-white/95 backdrop-blur-md dark:border-[#1E1E1E] dark:bg-[#090909]/95 pt-safe">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={goBack}
              aria-label="Go back"
              className="flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] transition-colors duration-150 hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-white dark:hover:bg-[#222222]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={2} />
            </button>
            <span className="truncate font-display text-[15px] font-semibold tracking-[-0.01em] text-[#090909] dark:text-white">
              {doc.title}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setInfoOpen(true)}
            aria-label="Document details"
            aria-haspopup="dialog"
            aria-expanded={infoOpen}
            className="flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] transition-colors duration-150 hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-white dark:hover:bg-[#222222]"
          >
            <Info className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>
      </header>

      <main className="page-enter mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6 sm:pt-12 lg:px-8">
        {storedDoc?.status === 'draft' && isAdmin && (
          <div className="mb-8 rounded-xl border border-[#D4D4D4] bg-[#F7F7F7] px-4 py-3 text-[13px] font-medium text-[#090909] dark:border-[#2E2E2E] dark:bg-[#141414] dark:text-[#E5E5E5]">
            Draft preview. Publish in Admin Settings to make this document visible to visitors.
          </div>
        )}

        {/* Editorial Document Masthead */}
        <header className="border-b border-[#E5E5E5] pb-8 dark:border-[#242424]">
          <h1 className="max-w-2xl font-display text-[30px] font-bold leading-[1.15] tracking-[-0.03em] text-[#090909] [text-wrap:balance] sm:text-[38px] dark:text-white">
            {doc.title}
          </h1>
          {doc.subtitle && (
            <p className="mt-4 max-w-[65ch] text-[15px] leading-[1.7] text-[#525252] sm:text-[16px] dark:text-[#A8A8A8]">
              {doc.subtitle}
            </p>
          )}
        </header>

        {publicConfigLoading && !storedDoc ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-5 w-5 animate-spin text-[#737373] dark:text-[#8A8A8A]" />
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-10 lg:mt-12 lg:grid-cols-12 lg:gap-14">
            {/* Mobile collapsible Contents */}
            <div className="border-b border-[#EBEBEB] pb-6 lg:hidden dark:border-[#1E1E1E]">
              <button
                type="button"
                aria-expanded={mobileTocOpen}
                onClick={() => setMobileTocOpen((prev) => !prev)}
                className="flex min-h-[44px] w-full items-center justify-between text-left text-[13px] font-semibold text-[#090909] dark:text-white"
              >
                <span>Contents ({sections.length})</span>
                <ChevronDown
                  className={`h-4 w-4 text-[#737373] transition-transform duration-150 dark:text-[#8A8A8A] ${
                    mobileTocOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {mobileTocOpen && (
                <ol className="mt-3 space-y-1.5 border-t border-[#EBEBEB] pt-3 dark:border-[#1E1E1E]">
                  {sections.map((section, idx) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        onClick={(e) => handleAnchorJump(e, section.id)}
                        className="flex items-baseline gap-3 py-1.5 text-[13px] text-[#525252] transition-colors hover:text-[#090909] dark:text-[#A3A3A3] dark:hover:text-white"
                      >
                        <span className="w-5 shrink-0 text-[12px] font-medium tabular-nums text-[#8A8A8A] dark:text-[#666666]">
                          {formatIndex(idx)}
                        </span>
                        <span className="leading-snug">{section.title}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {/* Desktop quiet sticky Contents rail */}
            <aside className="hidden lg:col-span-4 lg:block">
              <nav
                aria-label="Table of contents"
                className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-4 no-scrollbar"
              >
                <p className="mb-4 text-[12px] font-semibold text-[#090909] dark:text-white">
                  Contents
                </p>
                <ol className="space-y-1 border-t border-[#EBEBEB] pt-3 dark:border-[#1E1E1E]">
                  {sections.map((section, idx) => {
                    const isActive = currentActiveId === section.id;
                    return (
                      <li key={section.id}>
                        <a
                          href={`#${section.id}`}
                          onClick={(e) => handleAnchorJump(e, section.id)}
                          aria-current={isActive ? 'location' : undefined}
                          className={`group flex items-baseline gap-3 rounded-lg px-2 py-1.5 text-[13px] leading-snug transition-colors duration-150 ${
                            isActive
                              ? 'bg-[#F5F5F5] font-semibold text-[#090909] dark:bg-[#161616] dark:text-white'
                              : 'text-[#666666] hover:bg-[#FAFAFA] hover:text-[#090909] dark:text-[#8E8E8E] dark:hover:bg-[#121212] dark:hover:text-white'
                          }`}
                        >
                          <span
                            className={`w-5 shrink-0 text-[11px] font-medium tabular-nums ${
                              isActive
                                ? 'text-[#090909] dark:text-white'
                                : 'text-[#A3A3A3] group-hover:text-[#525252] dark:text-[#5E5E5E] dark:group-hover:text-[#A3A3A3]'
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
            <article className="max-w-[68ch] lg:col-span-8">
              <div className="divide-y divide-[#EBEBEB] dark:divide-[#1E1E1E]">
                {sections.map((section, idx) => (
                  <section
                    key={section.id}
                    id={section.id}
                    className="scroll-mt-24 py-8 first:pt-0 last:pb-0 sm:py-10 sm:first:pt-0"
                  >
                    <div className="flex items-baseline gap-3.5">
                      <span className="shrink-0 text-[13px] font-medium tabular-nums text-[#8A8A8A] dark:text-[#6B6B6B]">
                        {formatIndex(idx)}
                      </span>
                      <h2 className="font-display text-[19px] font-semibold leading-[1.3] tracking-[-0.015em] text-[#090909] sm:text-[21px] dark:text-white">
                        {section.title}
                      </h2>
                    </div>
                    <div className="mt-4 space-y-4 pl-0 text-[15px] leading-[1.8] text-[#3F3F3F] sm:pl-[34px] dark:text-[#C2C2C2]">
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
            className="page-enter w-full max-w-sm rounded-[24px] border border-[#E5E5E5] bg-white p-6 shadow-xl dark:border-[#242424] dark:bg-[#141414]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="terms-doc-info-title"
                  className="font-display text-[17px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white"
                >
                  Document Details
                </h2>
                <p className="mt-1 text-[12px] text-[#737373] dark:text-[#8A8A8A]">
                  Legal Document · Version {doc.version || '1.0'} · Updated{' '}
                  {doc.lastUpdated || '2026-12-24'} · {sections.length} sections
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                aria-label="Close document details"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:bg-[#222222] dark:text-white dark:hover:bg-[#2E2E2E]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-5 divide-y divide-[#EBEBEB] border-t border-[#EBEBEB] text-[13px] dark:divide-[#242424] dark:border-[#242424]">
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-[#737373] dark:text-[#8A8A8A]">Type</dt>
                <dd className="font-medium text-[#090909] dark:text-white">Legal Document</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-[#737373] dark:text-[#8A8A8A]">Version</dt>
                <dd className="font-medium tabular-nums text-[#090909] dark:text-white">
                  {doc.version || '1.0'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-[#737373] dark:text-[#8A8A8A]">Updated</dt>
                <dd className="font-medium tabular-nums text-[#090909] dark:text-white">
                  {doc.lastUpdated || '2026-12-24'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-[#737373] dark:text-[#8A8A8A]">Sections</dt>
                <dd className="font-medium tabular-nums text-[#090909] dark:text-white">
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
