import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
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
    <div className="flex h-[100dvh] flex-col bg-white text-[#090909] dark:bg-[#090909] dark:text-white">
      <header className="shrink-0 border-b border-[#EBEBEB] bg-white/95 backdrop-blur-md dark:border-[#1E1E1E] dark:bg-[#090909]/95 pt-safe">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={goBack}
              aria-label="Go back"
              className="flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] transition-colors duration-150 hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-white dark:hover:bg-[#222222]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={2} />
            </button>
            <h1 className="truncate font-display text-[17px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white">
              Support
            </h1>
          </div>

          <button
            type="button"
            onClick={() => {
              setError(null);
              setTicketOpen(true);
            }}
            aria-label="Submit support ticket"
            title="Submit support ticket"
            className="flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] transition-colors duration-150 hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-white dark:hover:bg-[#222222]"
          >
            <Mail className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>
      </header>

      {/* Scrollable Chat Messages */}
      <div
        ref={scrollContainerRef}
        className="page-enter flex-1 overflow-y-auto px-4 py-6 sm:px-6"
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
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
                      ? 'rounded-tr-md bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                      : 'rounded-tl-md bg-[#F5F5F5] text-[#090909] dark:bg-[#141414] dark:text-[#EDEDED]'
                  }`}
                >
                  {msg.text}
                </div>

                {msg.timestamp && (
                  <span className="mt-1 px-1 text-[11px] tabular-nums text-[#8A8A8A] dark:text-[#666666]">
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
                          className="rounded-full border border-[#E5E5E5] bg-white px-3 py-1.5 text-[12px] font-medium text-[#090909] transition-colors hover:bg-[#F5F5F5] dark:border-[#262626] dark:bg-[#0F0F0F] dark:text-[#E5E5E5] dark:hover:bg-[#1A1A1A]"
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
                          className="rounded-full bg-[#090909] px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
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
              <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-md bg-[#F5F5F5] px-4 py-3 text-[13px] text-[#737373] dark:bg-[#141414] dark:text-[#8A8A8A]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Checking...</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Dock: Templates + Chat Input */}
      <div className="shrink-0 border-t border-[#EBEBEB] bg-white pb-safe dark:border-[#1E1E1E] dark:bg-[#090909]">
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
                className="shrink-0 whitespace-nowrap rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-1.5 text-[12px] font-medium text-[#3F3F3F] transition-colors hover:border-[#090909] hover:text-[#090909] dark:border-[#242424] dark:bg-[#141414] dark:text-[#C4C4C4] dark:hover:border-white dark:hover:text-white"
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
              className="h-11 min-w-0 flex-1 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-4 text-[14px] text-[#090909] placeholder-[#737373] transition-colors focus:border-[#090909] focus:bg-white focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white dark:placeholder-[#808080] dark:focus:border-white dark:focus:bg-[#1C1C1C]"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              aria-label="Send message"
              className="flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#090909] text-white transition-colors hover:bg-[#262626] disabled:opacity-35 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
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
            className="page-enter max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-[24px] border border-[#E5E5E5] bg-white p-5 shadow-xl sm:rounded-[24px] sm:p-6 dark:border-[#242424] dark:bg-[#141414]"
          >
            <div className="flex items-start justify-between gap-3">
              <h2
                id="support-ticket-title"
                className="font-display text-[18px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white"
              >
                Submit a support request
              </h2>
              <button
                type="button"
                onClick={() => setTicketOpen(false)}
                aria-label="Close support request dialog"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:bg-[#222222] dark:text-white dark:hover:bg-[#2E2E2E]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {(supportEmail || storeConfig.supportAvailability) && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EBEBEB] bg-[#FAFAFA] px-4 py-3 text-[12px] dark:border-[#242424] dark:bg-[#0F0F0F]">
                <div className="min-w-0">
                  {supportEmail && (
                    <p className="truncate font-semibold text-[#090909] dark:text-white">
                      {supportEmail}
                    </p>
                  )}
                  {storeConfig.supportAvailability && (
                    <p className="text-[#737373] dark:text-[#8A8A8A]">
                      {storeConfig.supportAvailability}
                    </p>
                  )}
                </div>
                {supportEmail && (
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-3 font-semibold text-[#090909] dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:text-white"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
              </div>
            )}

            {!storeConfig.supportFormEnabled ? (
              <p className="mt-5 text-[14px] text-[#525252] dark:text-[#B3B3B3]">
                New support form submissions are temporarily disabled
                {supportEmail ? `. You can email ${supportEmail}.` : '.'}
              </p>
            ) : ticketId ? (
              <div className="mt-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#090909] text-white dark:bg-white dark:text-[#090909]">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <p className="mt-3 text-[14px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]">
                  Your request has been saved for administrator review. Reference ID:
                </p>
                <p className="mt-2 inline-block rounded-lg bg-[#F5F5F5] px-3 py-1.5 font-mono-tabular text-[12px] font-bold text-[#090909] dark:bg-[#222222] dark:text-white">
                  {ticketId}
                </p>
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setTicketId(null)}
                    className="min-h-[40px] rounded-full border border-[#E5E5E5] px-4 text-[12px] font-semibold text-[#090909] dark:border-[#2E2E2E] dark:text-white"
                  >
                    New Request
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTicketId(null);
                      setTicketOpen(false);
                    }}
                    className="min-h-[40px] rounded-full bg-[#090909] px-5 text-[12px] font-bold text-white dark:bg-white dark:text-[#090909]"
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
                      className="block text-[12px] font-semibold text-[#090909] dark:text-white"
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
                      className="mt-1 h-10 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 text-[14px] text-[#090909] focus:border-[#090909] focus:bg-white focus:outline-none dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:text-white dark:focus:border-white dark:focus:bg-[#262626]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="support-email"
                      className="block text-[12px] font-semibold text-[#090909] dark:text-white"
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
                      className="mt-1 h-10 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 text-[14px] text-[#090909] focus:border-[#090909] focus:bg-white focus:outline-none dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:text-white dark:focus:border-white dark:focus:bg-[#262626]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="support-category"
                    className="block text-[12px] font-semibold text-[#090909] dark:text-white"
                  >
                    Category *
                  </label>
                  <select
                    id="support-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as SupportRequestCategory)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 text-[14px] text-[#090909] focus:border-[#090909] focus:bg-white focus:outline-none dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:text-white dark:focus:border-white dark:focus:bg-[#262626]"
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
                    className="block text-[12px] font-semibold text-[#090909] dark:text-white"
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
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 text-[14px] text-[#090909] focus:border-[#090909] focus:bg-white focus:outline-none dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:text-white dark:focus:border-white dark:focus:bg-[#262626]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="support-message"
                    className="block text-[12px] font-semibold text-[#090909] dark:text-white"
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
                    className="mt-1 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-2.5 text-[14px] text-[#090909] focus:border-[#090909] focus:bg-white focus:outline-none dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:text-white dark:focus:border-white dark:focus:bg-[#262626]"
                  />
                </div>

                {error && (
                  <p
                    role="alert"
                    className="rounded-xl bg-[#090909] px-4 py-2.5 text-[12px] font-medium text-white dark:bg-white dark:text-[#090909]"
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#090909] px-6 text-[13px] font-bold text-white transition-colors hover:bg-[#262626] disabled:opacity-60 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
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
