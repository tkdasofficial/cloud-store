import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Mail,
  Send,
  X,
} from 'lucide-react';
import { SUPABASE_LINK_CONFIG, supabase } from '../../supabase/config/index.ts';
import { useStore } from '../context/StoreContext';
import { GlobalHeader } from '../components/GlobalHeader';
import type { SupportRequestCategory } from '../types/store';
import {
  SUPPORT_TEMPLATE_QUESTIONS,
  generateOfflineSupportReply,
} from '../utils/offlineSupportBot';

export const SUPPORT_CATEGORIES: SupportRequestCategory[] = [
  'General Support',
  'Account and Authentication Issues',
  'OTP and Email Verification',
  'Product Download Problems',
  'Purchase and Payment Assistance',
  'Product Information and Version Issues',
  'Privacy Requests',
  'Copyright and Intellectual Property Complaints',
  'Security Reports',
  'Account Deletion Requests',
];

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  timestamp: string;
  followUps?: string[];
  suggestTicket?: boolean;
}

function formatTime(): string {
  try {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const SupportPage: React.FC = () => {
  const { storeConfig, faqItems, currentUser, showToast, goBack } = useStore();

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hi! Ask anything about your account, 8-digit email OTP codes, downloads, installations, updates, or store policies. Responses work instantly offline.',
      timestamp: formatTime(),
    },
  ]);
  const [draft, setDraft] = useState('');
  const [isReplying, setIsReplying] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const replyTimerRef = useRef<number | null>(null);

  // Support ticket modal state (for escalations to real backend inbox)
  const [ticketOpen, setTicketOpen] = useState(false);
  const [name, setName] = useState(currentUser?.fullName ?? '');
  const [email, setEmail] = useState(currentUser?.email ?? '');
  const [category, setCategory] = useState<SupportRequestCategory>('General Support');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const supportEmail = useMemo(
    () => String(storeConfig.supportEmail ?? '').trim(),
    [storeConfig.supportEmail]
  );

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, isReplying]);

  useEffect(() => {
    return () => {
      if (replyTimerRef.current !== null) {
        window.clearTimeout(replyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!ticketOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTicketOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ticketOpen]);

  const sendMessage = (rawText: string) => {
    const text = rawText.trim();
    if (!text) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text,
      timestamp: formatTime(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setDraft('');
    setIsReplying(true);

    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    replyTimerRef.current = window.setTimeout(
      () => {
        const reply = generateOfflineSupportReply(text, { faqItems, storeConfig });
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            role: 'assistant',
            text: reply.text,
            timestamp: formatTime(),
            followUps: reply.followUps,
            suggestTicket: reply.suggestTicket,
          },
        ]);
        setIsReplying(false);
        replyTimerRef.current = null;
      },
      reducedMotion ? 0 : 220
    );
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(draft);
    inputRef.current?.focus();
  };

  const handleTemplateSelect = (templateText: string) => {
    const matched = SUPPORT_TEMPLATE_QUESTIONS.find(
      (t) => t.label.toLowerCase() === templateText.toLowerCase()
    );
    sendMessage(matched ? matched.question : templateText);
  };

  const handleCopyEmail = async () => {
    if (!supportEmail) return;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(supportEmail);
      }
      setCopied(true);
      showToast('Support email copied.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast(supportEmail);
    }
  };

  const handleTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        apikey: SUPABASE_LINK_CONFIG.anonKey,
      };
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }

      const res = await fetch(`${SUPABASE_LINK_CONFIG.url}/functions/v1/submit-support`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          category,
          subject: subject.trim(),
          message: message.trim(),
        }),
      });

      const parsed = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        id?: string;
        requestId?: string;
        error?: string;
      };

      if (!res.ok || parsed.ok === false) {
        setError(parsed.error || 'Could not submit your request. Please try again.');
        setSubmitting(false);
        return;
      }

      setTicketId(parsed.requestId || parsed.id || 'submitted');
      setSubject('');
      setMessage('');
      showToast('Support request received.');
    } catch {
      setError('Unable to reach support service right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex h-[100dvh] flex-col bg-[#F5F5F7] text-[#1D1D1F] dark:bg-black dark:text-[#F5F5F7]">
      <GlobalHeader
        title="Support"
        onBack={goBack}
        backAriaLabel="Go back"
        maxWidthClassName="max-w-3xl"
        rightSlot={
          <button
            type="button"
            onClick={() => {
              setError(null);
              setTicketOpen(true);
            }}
            aria-label="Submit support ticket"
            title="Submit support ticket"
            className="flex h-9 w-9 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full text-[#0071E3] transition-colors hover:bg-black/[0.05] dark:text-[#0A84FF] dark:hover:bg-white/[0.1]"
          >
            <Mail className="h-[19px] w-[19px]" strokeWidth={2} />
          </button>
        }
      />

      {/* Scrollable Chat Messages */}
      <div
        ref={scrollContainerRef}
        className="page-enter flex-1 overflow-y-auto px-4 py-6 sm:px-6"
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          <h1 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            Cloud Store Support
          </h1>
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-[14px] leading-[1.6] whitespace-pre-line sm:max-w-[75%] ${
                    isUser
                      ? 'rounded-tr-md bg-[#0071E3] text-white shadow-sm dark:bg-[#0A84FF]'
                      : 'rounded-tl-md bg-white text-[#1D1D1F] shadow-xs dark:bg-[#1C1C1E] dark:text-[#F5F5F7]'
                  }`}
                >
                  {msg.text}
                </div>

                {msg.timestamp && (
                  <span className="mt-1 px-1 text-[11px] tabular-nums text-[#8E8E93] dark:text-[#636366]">
                    {msg.timestamp}
                  </span>
                )}

                {!isUser &&
                  ((msg.followUps && msg.followUps.length > 0) || msg.suggestTicket) && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {msg.followUps?.map((label) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => handleTemplateSelect(label)}
                          className="rounded-full bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#0071E3] shadow-xs transition-colors hover:bg-[#0071E3]/10 dark:bg-[#1C1C1E] dark:text-[#0A84FF] dark:hover:bg-[#0A84FF]/20"
                        >
                          {label}
                        </button>
                      ))}
                      {msg.suggestTicket && storeConfig.supportFormEnabled && (
                        <button
                          type="button"
                          onClick={() => {
                            setError(null);
                            setTicketOpen(true);
                          }}
                          className="rounded-full bg-gradient-to-br from-[#D95BFF] to-[#8F24C7] px-3.5 py-1.5 text-[12px] font-semibold text-white shadow-sm transition-opacity hover:opacity-90"
                        >
                          Send a ticket
                        </button>
                      )}
                    </div>
                  )}
              </div>
            );
          })}

          {isReplying && (
            <div className="flex items-start">
              <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-md bg-white px-4 py-3 text-[13px] text-[#6E6E73] shadow-xs dark:bg-[#1C1C1E] dark:text-[#98989D]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0071E3] dark:text-[#0A84FF]" />
                <span>Checking...</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Dock: Templates + Chat Input */}
      <div className="store-glass shrink-0 border-t border-black/[0.08] pb-safe dark:border-white/[0.1]">
        <div className="mx-auto max-w-3xl px-4 pb-3 pt-2.5 sm:px-6">
          <div
            aria-label="Quick support questions"
            className="mb-2.5 flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar"
          >
            {SUPPORT_TEMPLATE_QUESTIONS.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => sendMessage(tpl.question)}
                className="shrink-0 whitespace-nowrap rounded-full bg-black/[0.05] px-3.5 py-1.5 text-[12px] font-medium text-[#515154] transition-colors hover:bg-[#0071E3]/12 hover:text-[#0071E3] dark:bg-white/[0.09] dark:text-[#D1D1D6] dark:hover:bg-[#0A84FF]/20 dark:hover:text-[#0A84FF]"
              >
                {tpl.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleChatSubmit} className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask a support question..."
              aria-label="Support message"
              maxLength={600}
              className="h-11 min-w-0 flex-1 rounded-full border border-black/[0.08] bg-white px-4 text-[14px] text-[#1D1D1F] placeholder-[#6E6E73] transition-colors focus:border-[#0071E3] focus:outline-none dark:border-white/[0.12] dark:bg-[#1C1C1E] dark:text-[#F5F5F7] dark:placeholder-[#8E8E93] dark:focus:border-[#0A84FF]"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              aria-label="Send message"
              className="flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#0071E3] text-white shadow-sm transition-colors hover:bg-[#0077ED] disabled:opacity-35 dark:bg-[#0A84FF] dark:hover:bg-[#2D95FF]"
            >
              <Send className="h-4 w-4" strokeWidth={2} />
            </button>
          </form>
        </div>
      </div>

      {/* Support Ticket Escalation Modal */}
      {ticketOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4 dark:bg-black/70"
          onClick={() => setTicketOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="support-ticket-title"
            onClick={(e) => e.stopPropagation()}
            className="store-card-shadow page-enter max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-[24px] bg-white p-5 sm:rounded-[24px] sm:p-6 dark:bg-[#1C1C1E]"
          >
            <div className="flex items-start justify-between gap-3">
              <h2
                id="support-ticket-title"
                className="font-display text-[19px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]"
              >
                Submit a support request
              </h2>
              <button
                type="button"
                onClick={() => setTicketOpen(false)}
                aria-label="Close support request dialog"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black/[0.06] text-[#515154] transition-colors hover:bg-black/[0.1] dark:bg-white/[0.12] dark:text-[#A1A1A6] dark:hover:bg-white/[0.18]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {(supportEmail || storeConfig.supportAvailability) && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F5F5F7] px-4 py-3 text-[12px] dark:bg-[#2C2C2E]">
                <div className="min-w-0">
                  {supportEmail && (
                    <p className="truncate font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {supportEmail}
                    </p>
                  )}
                  {storeConfig.supportAvailability && (
                    <p className="text-[#6E6E73] dark:text-[#98989D]">
                      {storeConfig.supportAvailability}
                    </p>
                  )}
                </div>
                {supportEmail && (
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-white px-3 font-semibold text-[#1D1D1F] shadow-sm transition-colors hover:bg-black/[0.04] dark:bg-[#3A3A3C] dark:text-[#F5F5F7] dark:hover:bg-[#48484A]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-[#0B8F5F] dark:text-[#30D158]" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
              </div>
            )}

            {!storeConfig.supportFormEnabled ? (
              <p className="mt-5 text-[14px] text-[#515154] dark:text-[#A1A1A6]">
                New support form submissions are temporarily disabled
                {supportEmail ? `. You can email ${supportEmail}.` : '.'}
              </p>
            ) : ticketId ? (
              <div className="mt-5">
                <div className="flex h-11 w-11 items-center justify-center rounded-[13px] bg-gradient-to-br from-[#30D158] to-[#0B8F5F] text-white shadow-sm">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <p className="mt-3 text-[14px] leading-relaxed text-[#515154] dark:text-[#A1A1A6]">
                  Your request has been saved for administrator review. Reference ID:
                </p>
                <p className="mt-2 inline-block rounded-lg bg-[#0071E3]/10 px-3 py-1.5 font-mono-tabular text-[12px] font-bold text-[#0071E3] dark:bg-[#0A84FF]/18 dark:text-[#66B0FF]">
                  {ticketId}
                </p>
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setTicketId(null)}
                    className="min-h-[40px] rounded-full bg-black/[0.06] px-4 text-[12px] font-semibold text-[#1D1D1F] transition-colors hover:bg-black/[0.1] dark:bg-white/[0.12] dark:text-[#F5F5F7] dark:hover:bg-white/[0.18]"
                  >
                    New Request
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTicketId(null);
                      setTicketOpen(false);
                    }}
                    className="min-h-[40px] rounded-full bg-[#0071E3] px-5 text-[12px] font-bold text-white transition-colors hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#2D95FF]"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleTicketSubmit} className="mt-5 space-y-3.5">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="support-name"
                      className="block text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                    >
                      Your name
                    </label>
                    <input
                      id="support-name"
                      type="text"
                      maxLength={120}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Optional"
                      className="mt-1 h-10 w-full rounded-xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 text-[14px] text-[#1D1D1F] placeholder:text-[#86868B] focus:border-[#0071E3] focus:bg-white focus:outline-none dark:border-white/[0.12] dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:placeholder:text-[#8E8E93] dark:focus:border-[#0A84FF] dark:focus:bg-[#333336]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="support-email"
                      className="block text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                    >
                      Email address *
                    </label>
                    <input
                      id="support-email"
                      type="email"
                      required
                      maxLength={254}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="mt-1 h-10 w-full rounded-xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 text-[14px] text-[#1D1D1F] placeholder:text-[#86868B] focus:border-[#0071E3] focus:bg-white focus:outline-none dark:border-white/[0.12] dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:placeholder:text-[#8E8E93] dark:focus:border-[#0A84FF] dark:focus:bg-[#333336]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="support-category"
                    className="block text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    Category *
                  </label>
                  <select
                    id="support-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as SupportRequestCategory)}
                    className="mt-1 h-10 w-full rounded-xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 text-[14px] text-[#1D1D1F] focus:border-[#0071E3] focus:bg-white focus:outline-none dark:border-white/[0.12] dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:focus:border-[#0A84FF] dark:focus:bg-[#333336]"
                  >
                    {SUPPORT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="support-subject"
                    className="block text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    Subject *
                  </label>
                  <input
                    id="support-subject"
                    type="text"
                    required
                    minLength={4}
                    maxLength={160}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Brief summary of your issue"
                    className="mt-1 h-10 w-full rounded-xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 text-[14px] text-[#1D1D1F] placeholder:text-[#86868B] focus:border-[#0071E3] focus:bg-white focus:outline-none dark:border-white/[0.12] dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:placeholder:text-[#8E8E93] dark:focus:border-[#0A84FF] dark:focus:bg-[#333336]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="support-message"
                    className="block text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    Message *
                  </label>
                  <textarea
                    id="support-message"
                    required
                    rows={4}
                    minLength={15}
                    maxLength={4000}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Include product name, version, and device details."
                    className="mt-1 w-full rounded-xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-[14px] text-[#1D1D1F] placeholder:text-[#86868B] focus:border-[#0071E3] focus:bg-white focus:outline-none dark:border-white/[0.12] dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:placeholder:text-[#8E8E93] dark:focus:border-[#0A84FF] dark:focus:bg-[#333336]"
                  />
                </div>

                {error && (
                  <p
                    role="alert"
                    className="rounded-xl bg-[#EF4444]/12 px-4 py-2.5 text-[12px] font-medium text-[#DC2626] dark:bg-[#EF4444]/20 dark:text-[#FCA5A5]"
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#0071E3] px-6 text-[13px] font-bold text-white transition-colors hover:bg-[#0077ED] disabled:opacity-60 dark:bg-[#0A84FF] dark:hover:bg-[#2D95FF]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" />
                      <span>Send Request</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SupportPage;
