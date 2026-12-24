import type { FaqItem, StoreSystemConfig } from '../types/store';

export interface SupportTemplateQuestion {
  id: string;
  label: string;
  question: string;
}

export const SUPPORT_TEMPLATE_QUESTIONS: SupportTemplateQuestion[] = [
  {
    id: 'otp',
    label: 'OTP code not received',
    question: 'I did not receive my 8-digit email OTP code. What should I do?',
  },
  {
    id: 'download',
    label: 'Download issue',
    question: 'My download is not starting or failed. How can I fix it?',
  },
  {
    id: 'install',
    label: 'How to install apps',
    question: 'How do I install downloaded apps or games?',
  },
  {
    id: 'updates',
    label: 'App updates',
    question: 'How do I check for updates to my downloaded products?',
  },
  {
    id: 'account',
    label: 'Account & sign in',
    question: 'How do sign in and new account creation work?',
  },
  {
    id: 'delete',
    label: 'Delete account',
    question: 'How can I delete my Cloud Store account?',
  },
  {
    id: 'privacy',
    label: 'Privacy & data',
    question: 'What data does Cloud Store collect and how is it protected?',
  },
  {
    id: 'terms',
    label: 'Licensing & terms',
    question: 'What license applies to products I download?',
  },
];

interface KnowledgeEntry {
  id: string;
  keywords: string[];
  phrases: string[];
  answer: (ctx: BotContext) => string;
  followUps?: string[];
  suggestTicket?: boolean;
}

interface BotContext {
  faqItems: FaqItem[];
  storeConfig: StoreSystemConfig;
}

export interface OfflineBotReply {
  text: string;
  followUps: string[];
  suggestTicket: boolean;
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'i', 'me', 'my', 'mine', 'you', 'your', 'yours', 'we', 'our', 'it', 'its',
  'to', 'of', 'in', 'on', 'at', 'by', 'for', 'with', 'about', 'into', 'from',
  'and', 'or', 'but', 'if', 'so', 'not', 'no', 'can', 'could', 'would', 'should',
  'do', 'does', 'did', 'have', 'has', 'had', 'what', 'how', 'why', 'when', 'where',
  'which', 'who', 'this', 'that', 'these', 'those', 'please', 'help', 'tell', 'give',
]);

function tokenize(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

const KNOWLEDGE_BASE: KnowledgeEntry[] = [
  {
    id: 'greeting',
    keywords: ['hi', 'hello', 'hey', 'greetings', 'morning', 'evening', 'afternoon'],
    phrases: ['good morning', 'good evening', 'good afternoon', 'hi there', 'hello there'],
    answer: () =>
      'Hello. I can help right away offline with sign-in, 8-digit email OTP codes, downloads, installations, updates, account management, privacy, and licensing. Pick a template below or type your question.',
    followUps: ['OTP code not received', 'Download issue', 'How to install apps'],
  },
  {
    id: 'otp',
    keywords: [
      'otp', 'code', 'verification', 'verify', 'email', 'resend', 'expired',
      'invalid', 'spam', 'junk', 'digit', 'digits', '8-digit', 'cooldown',
    ],
    phrases: [
      'not receiving', 'did not receive', 'never received', 'code expired',
      'verification code', 'email code', 'otp code', 'invalid code', 'wrong code',
    ],
    answer: () =>
      'Cloud Store uses a single-use 8-digit email OTP instead of passwords.\n\nIf the code did not arrive:\n1. Check your Spam, Junk, or Promotions folder.\n2. Confirm you entered the exact email address with no extra spaces.\n3. Wait for the resend countdown timer to finish, then tap Resend Code.\n4. Always enter the newest 8-digit code—requesting a new code invalidates older ones.\n\nIf you hit a temporary attempt or rate limit, wait a few minutes and try again.',
    followUps: ['Account & sign in', 'Download issue'],
    suggestTicket: true,
  },
  {
    id: 'account',
    keywords: [
      'login', 'signin', 'sign', 'signup', 'register', 'account', 'create',
      'profile', 'password', 'dob', 'birthday', 'age', 'getting-started', 'onboarding',
    ],
    phrases: [
      'sign in', 'log in', 'sign up', 'create account', 'new account',
      'forgot password', 'reset password', 'getting started', 'minimum age', 'date of birth',
    ],
    answer: ({ storeConfig }) =>
      `Cloud Store uses one unified sign-in flow—there are no passwords to remember.\n\n1. Open Sign In and enter your email address.\n2. Enter the 8-digit OTP sent to your inbox.\n3. Existing members go straight to the store.\n4. New members complete Getting Started with their full name and date of birth (minimum age ${storeConfig.minimumAgeYears || 13}).\n\nExisting accounts are never asked to repeat Getting Started.`,
    followUps: ['OTP code not received', 'Delete account'],
  },
  {
    id: 'download',
    keywords: [
      'download', 'downloads', 'downloading', 'failed', 'stuck', 'slow',
      'retry', 'unavailable', 'guest', 'history', 'link', 'broken', 'file',
    ],
    phrases: [
      'not starting', 'cannot download', 'cant download', 'download failed',
      'download issue', 'download error', 'guest download', 'download history',
    ],
    answer: ({ storeConfig }) =>
      `If a download does not start or fails:\n1. Check your internet connection and available device storage.\n2. Retry the download from the product page or Account → Download History.\n3. ${
        storeConfig.allowGuestDownloads
          ? 'Free listings can be downloaded as a guest; paid or protected items require signing in.'
          : 'Downloads currently require signing in to your Cloud Store account.'
      }\n4. If a listing shows Unavailable, the package file is temporarily missing or being updated by the administrator.`,
    followUps: ['How to install apps', 'App updates'],
    suggestTicket: true,
  },
  {
    id: 'install',
    keywords: [
      'install', 'installation', 'apk', 'xapk', 'aab', 'windows', 'macos',
      'exe', 'msi', 'dmg', 'zip', 'epub', 'pdf', 'glb', 'obj', 'stl', 'open', 'run',
    ],
    phrases: [
      'how to install', 'install app', 'install game', 'cant install', 'cannot install',
      'unknown sources', 'open book', 'open asset',
    ],
    answer: () =>
      'Installation depends on the product type:\n• Android (APK / XAPK): Open the downloaded file and allow installation from your browser or file manager if prompted. Make sure you have enough free storage.\n• Windows / macOS: Extract the archive if zipped, then run the installer or move the app into Applications.\n• Books (EPUB / PDF): Open with any standard reader app on your device.\n• Digital Assets (GLB / OBJ / STL / ZIP): Extract ZIP archives first and import into your 3D or design tool.',
    followUps: ['Download issue', 'App updates'],
  },
  {
    id: 'updates',
    keywords: ['update', 'updates', 'version', 'upgrade', 'release', 'changelog', 'latest', 'new'],
    phrases: ['check for updates', 'new version', 'latest version', 'update app'],
    answer: () =>
      'To check for updates:\n1. Open the product page and compare the listed Version with the one you installed.\n2. Review the version notes for changes and compatibility.\n3. Download the latest release package and install it over your existing copy (or extract the updated files).\n4. You can also toggle update checks in Settings → Downloads.',
    followUps: ['Download issue', 'How to install apps'],
  },
  {
    id: 'purchases',
    keywords: ['purchase', 'purchases', 'buy', 'paid', 'free', 'price', 'refund', 'wishlist', 'library', 'saved'],
    phrases: ['my purchases', 'my library', 'save item', 'payment issue', 'buy app'],
    answer: () =>
      'Signed-in members can view saved items under Wishlist, past downloads under Download History, and any recorded orders under Purchases (from the Account page). If you have an issue with a specific product purchase or order record, tap the ticket icon in the top right to send a support request.',
    followUps: ['Account & sign in', 'Download issue'],
    suggestTicket: true,
  },
  {
    id: 'delete',
    keywords: ['delete', 'deletion', 'remove', 'close', 'erase', 'deactivate', 'gdpr'],
    phrases: [
      'delete account',
      'delete my account',
      'remove account',
      'remove my account',
      'close account',
      'close my account',
      'account deletion',
      'delete my data',
    ],
    answer: () =>
      'To delete your Cloud Store account:\n1. Sign in and open Settings.\n2. Scroll to Privacy and Security.\n3. Tap Request Account Deletion and confirm.\n\nThis removes your account and synced library data permanently. You can also submit an Account Deletion Request ticket if you cannot access your session.',
    followUps: ['Privacy & data', 'Account & sign in'],
    suggestTicket: true,
  },
  {
    id: 'privacy',
    keywords: ['privacy', 'data', 'security', 'safe', 'secure', 'collect', 'store', 'cookies', 'tracking'],
    phrases: ['privacy policy', 'what data', 'my data', 'data protection', 'is it safe'],
    answer: () =>
      'Cloud Store stores only the information needed to run the store: your email and profile details (name, date of birth), authentication verification records, wishlist/download/purchase history, and any support requests you submit.\n\nYou can read the complete policy anytime on the Privacy Policy page from Settings.',
    followUps: ['Licensing & terms', 'Delete account'],
  },
  {
    id: 'terms',
    keywords: ['terms', 'license', 'licensing', 'copyright', 'ownership', 'legal', 'dmca', 'policy', 'rules'],
    phrases: ['terms of service', 'product license', 'who owns', 'copyright complaint'],
    answer: ({ storeConfig }) =>
      `Cloud Store owns the storefront platform and branding. Each listed product remains the intellectual property of its respective developer, author, or studio and is governed by its stated license (default: ${
        storeConfig.defaultLicenseType || 'HEAVEN Standard Digital License'
      }).\n\nFor copyright or legal concerns, please submit a support ticket under "Copyright and Intellectual Property Complaints".`,
    followUps: ['Privacy & data'],
    suggestTicket: true,
  },
  {
    id: 'settings',
    keywords: ['dark', 'light', 'theme', 'mode', 'appearance', 'settings', 'metered', 'wifi', 'maintenance'],
    phrases: ['dark mode', 'light mode', 'system default', 'change theme', 'under maintenance'],
    answer: () =>
      'You can switch between Light, Dark, and System Default themes in Settings → Appearance. Download preferences (metered connection warning and update checks) are right below under Settings → Downloads.',
    followUps: ['App updates', 'Delete account'],
  },
  {
    id: 'human',
    keywords: ['human', 'agent', 'person', 'team', 'contact', 'ticket', 'admin', 'staff', 'representative', 'email'],
    phrases: ['talk to human', 'contact support', 'submit ticket', 'real person', 'need more help', 'support email'],
    answer: ({ storeConfig }) => {
      const email = String(storeConfig.supportEmail ?? '').trim();
      const extra = email ? ` You can also reach out directly at ${email}.` : '';
      return `To reach the Cloud Store team, tap the ticket icon in the top-right corner of this header and submit a support request with your email, category, and issue details.${extra}`;
    },
    followUps: [],
    suggestTicket: true,
  },
  {
    id: 'thanks',
    keywords: ['thanks', 'thank', 'thx', 'awesome', 'great', 'perfect', 'helpful', 'bye', 'goodbye'],
    phrases: ['thank you', 'thanks a lot', 'that helped', 'got it'],
    answer: () =>
      'Glad that helped. Feel free to ask another question anytime or pick a template below.',
    followUps: ['OTP code not received', 'Download issue', 'App updates'],
  },
];

function scoreTextOverlap(
  normalizedQuery: string,
  queryTokens: string[],
  targetText: string
): number {
  if (!targetText) return 0;
  const targetLower = targetText.toLowerCase();
  const targetTokens = new Set(tokenize(targetLower));
  let score = 0;

  if (targetLower.includes(normalizedQuery) && normalizedQuery.length >= 4) {
    score += 6;
  }
  for (const token of queryTokens) {
    if (targetTokens.has(token)) {
      score += 2.5;
    } else if (token.length >= 4 && targetLower.includes(token)) {
      score += 1;
    }
  }
  return score;
}

export function generateOfflineSupportReply(
  userMessage: string,
  ctx: BotContext
): OfflineBotReply {
  const normalized = userMessage.trim().toLowerCase();
  const queryTokens = tokenize(normalized);

  if (!normalized) {
    return {
      text: 'Type your question or choose one of the template options below.',
      followUps: ['OTP code not received', 'Download issue', 'How to install apps'],
      suggestTicket: false,
    };
  }

  // 1. Score built-in offline knowledge base
  let bestKb: KnowledgeEntry | null = null;
  let bestKbScore = 0;

  for (const entry of KNOWLEDGE_BASE) {
    let score = 0;
    for (const phrase of entry.phrases) {
      if (normalized.includes(phrase)) {
        score += 6;
      }
    }
    const kwSet = new Set(entry.keywords);
    for (const token of queryTokens) {
      if (kwSet.has(token)) {
        score += 3;
      } else if (token.length >= 4) {
        for (const kw of entry.keywords) {
          if (kw.length >= 4 && (kw.startsWith(token) || token.startsWith(kw))) {
            score += 1.5;
            break;
          }
        }
      }
    }
    if (score > bestKbScore) {
      bestKbScore = score;
      bestKb = entry;
    }
  }

  // 2. Also score live published FAQ items from Supabase (already loaded in memory)
  let bestFaq: FaqItem | null = null;
  let bestFaqScore = 0;

  for (const item of ctx.faqItems) {
    if (!item.isPublished) continue;
    const qScore = scoreTextOverlap(normalized, queryTokens, item.question) * 1.4;
    const aScore = scoreTextOverlap(normalized, queryTokens, item.answer) * 0.5;
    const cScore = scoreTextOverlap(normalized, queryTokens, item.category) * 0.4;
    const total = qScore + aScore + cScore;
    if (total > bestFaqScore) {
      bestFaqScore = total;
      bestFaq = item;
    }
  }

  // Prefer high-confidence FAQ match when it directly addresses the question
  if (bestFaq && bestFaqScore >= 5 && bestFaqScore >= bestKbScore) {
    return {
      text: `${bestFaq.question}\n\n${bestFaq.answer}`,
      followUps: bestKb?.followUps ?? ['OTP code not received', 'Download issue'],
      suggestTicket: bestFaqScore < 8,
    };
  }

  if (bestKb && bestKbScore >= 2.5) {
    return {
      text: bestKb.answer(ctx),
      followUps: bestKb.followUps ?? [],
      suggestTicket: Boolean(bestKb.suggestTicket),
    };
  }

  if (bestFaq && bestFaqScore >= 3) {
    return {
      text: `Closest match from our FAQ:\n\n${bestFaq.question}\n\n${bestFaq.answer}`,
      followUps: ['OTP code not received', 'Download issue', 'Account & sign in'],
      suggestTicket: true,
    };
  }

  const email = String(ctx.storeConfig.supportEmail ?? '').trim();
  const emailNote = email ? ` or email ${email}` : '';
  return {
    text: `I could not find an exact offline answer for that. Try rephrasing with keywords like "OTP", "download", "install", "update", "account", "privacy", or "delete".\n\nIf you need direct help from the team, tap the ticket icon in the top right to submit a support request${emailNote}.`,
    followUps: ['OTP code not received', 'Download issue', 'How to install apps'],
    suggestTicket: true,
  };
}
