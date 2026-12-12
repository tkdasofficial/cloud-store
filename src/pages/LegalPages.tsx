import React from 'react';
import { ArrowLeft, Check, Copy, Mail } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SITE_SEO_CONFIG } from '../config/siteSeo';

const LEGAL_LAST_UPDATED = 'December 11, 2026';

interface LegalSection {
  id: string;
  number: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

interface LegalDocumentLayoutProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  sections: LegalSection[];
  extraTopContent?: React.ReactNode;
}

const LegalDocumentLayout: React.FC<LegalDocumentLayoutProps> = ({
  eyebrow,
  title,
  subtitle,
  sections,
  extraTopContent,
}) => {
  const { goBack, navigate, pathname } = useStore();

  const handleRouteLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    navigate(path);
  };

  const handleAnchorJump = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (window.location.hash !== `#${id}`) {
      window.history.replaceState(window.history.state, '', `${pathname}#${id}`);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#090909] dark:bg-[#090909] dark:text-white">
      <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#242424] dark:bg-[#090909]/95 pt-safe">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={goBack}
              aria-label="Go back"
              className="flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-white dark:hover:bg-[#262626]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={2} />
            </button>
            <a
              href="/"
              onClick={(e) => handleRouteLink(e, '/')}
              className="truncate font-display text-[13px] font-bold tracking-[0.14em] uppercase text-[#090909] dark:text-white"
            >
              {SITE_SEO_CONFIG.brandName}
            </a>
          </div>

          <nav aria-label="Legal navigation" className="flex items-center gap-1.5 text-[12px]">
            <a
              href="/privacy-policy"
              onClick={(e) => handleRouteLink(e, '/privacy-policy')}
              aria-current={pathname === '/privacy-policy' ? 'page' : undefined}
              className={`rounded-full px-3 py-1.5 font-semibold transition-colors ${
                pathname === '/privacy-policy'
                  ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                  : 'text-[#525252] hover:bg-[#F5F5F5] hover:text-[#090909] dark:text-[#B3B3B3] dark:hover:bg-[#141414] dark:hover:text-white'
              }`}
            >
              Privacy
            </a>
            <a
              href="/terms-of-service"
              onClick={(e) => handleRouteLink(e, '/terms-of-service')}
              aria-current={pathname === '/terms-of-service' ? 'page' : undefined}
              className={`rounded-full px-3 py-1.5 font-semibold transition-colors ${
                pathname === '/terms-of-service'
                  ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                  : 'text-[#525252] hover:bg-[#F5F5F5] hover:text-[#090909] dark:text-[#B3B3B3] dark:hover:bg-[#141414] dark:hover:text-white'
              }`}
            >
              Terms
            </a>
            <a
              href="/contact"
              onClick={(e) => handleRouteLink(e, '/contact')}
              aria-current={pathname === '/contact' ? 'page' : undefined}
              className={`rounded-full px-3 py-1.5 font-semibold transition-colors ${
                pathname === '/contact'
                  ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                  : 'text-[#525252] hover:bg-[#F5F5F5] hover:text-[#090909] dark:text-[#B3B3B3] dark:hover:bg-[#141414] dark:hover:text-white'
              }`}
            >
              Contact
            </a>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-20 pt-8 sm:px-6 sm:pt-10">
        <div className="border-b border-[#E5E5E5] pb-6 dark:border-[#242424]">
          <span className="inline-flex items-center rounded-full bg-[#EBEBEB] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-[#090909] dark:bg-[#262626] dark:text-white">
            {eyebrow}
          </span>
          <h1 className="mt-3 font-display text-[26px] font-bold tracking-[-0.025em] text-[#090909] dark:text-white sm:text-[32px]">
            {title}
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]">
            {subtitle}
          </p>
          <p className="mt-4 font-mono-tabular text-[12px] font-medium text-[#737373] dark:text-[#808080]">
            Last updated: {LEGAL_LAST_UPDATED}
          </p>
        </div>

        {extraTopContent}

        <nav
          aria-label="Table of contents"
          className="mt-6 rounded-[24px] bg-[#F5F5F5] p-5 dark:bg-[#141414]"
        >
          <h2 className="font-display text-[12px] font-bold uppercase tracking-[0.1em] text-[#090909] dark:text-white">
            Contents
          </h2>
          <ol className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-[13px] sm:grid-cols-2">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  onClick={(e) => handleAnchorJump(e, section.id)}
                  className="inline-flex items-baseline gap-2 text-[#090909] transition-colors hover:underline dark:text-white"
                >
                  <span className="font-mono-tabular text-[11px] font-bold text-[#737373] dark:text-[#B3B3B3]">
                    {section.number}.
                  </span>
                  <span>{section.title}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-8 space-y-8">
          {sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-20 border-b border-[#E5E5E5] pb-7 last:border-b-0 dark:border-[#242424]"
            >
              <h2 className="flex items-center gap-2.5 font-display text-[18px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white">
                <span className="font-mono-tabular inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EBEBEB] text-[12px] font-bold text-[#090909] dark:bg-[#262626] dark:text-white">
                  {section.number}
                </span>
                <span>{section.title}</span>
              </h2>
              <div className="mt-3 space-y-3 text-[14px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]">
                {section.paragraphs.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
              {section.bullets && section.bullets.length > 0 && (
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[14px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]">
                  {section.bullets.map((bullet, idx) => (
                    <li key={idx}>{bullet}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </main>
    </div>
  );
};

const PRIVACY_SECTIONS: LegalSection[] = [
  {
    id: 'introduction',
    number: '1',
    title: 'Introduction',
    paragraphs: [
      'This Privacy Policy explains how HEAVEN Cloud Store ("HEAVEN", "we", "our") handles personal information and technical records when you browse our catalog, create or access an account, save items, verify purchases, or download apps, games, books, and digital assets.',
      'We only collect and process the information needed to operate the marketplace, authenticate accounts, deliver digital files, and protect platform security.',
    ],
  },
  {
    id: 'information-we-collect',
    number: '2',
    title: 'Information We Collect',
    paragraphs: [
      'Depending on how you interact with HEAVEN Cloud Store, we process the following categories of data:',
    ],
    bullets: [
      'Account details: your email address, display name, account role, and account timestamps provided when registering or signing in.',
      'Library and marketplace records: saved wishlist items, recorded product downloads (product identifier, version, filename, file size, timestamp), and verified purchase order records.',
      'Preferences and settings: appearance theme choice and download notification preferences.',
      'User submissions: product issue or policy reports and listing reviews you explicitly submit.',
      'Browser local storage entries: recent search history, active theme preference, signed-out download log entries, and authentication session tokens.',
    ],
  },
  {
    id: 'how-we-use-information',
    number: '3',
    title: 'How We Use Information',
    paragraphs: ['We use collected information strictly for marketplace operation and safety:'],
    bullets: [
      'Creating, verifying, and maintaining user accounts and password recovery workflows.',
      'Synchronizing your saved wishlist, download history, preferences, and verified purchase entitlements across sessions.',
      'Delivering requested software binaries, books, games, and asset archives and displaying product update availability.',
      'Investigating reported listings, licensing complaints, and abusive or automated misuse.',
      'Enforcing rate limits, one-time verification code checks, and administrative access controls.',
    ],
  },
  {
    id: 'account-and-authentication-data',
    number: '4',
    title: 'Account & Authentication Data',
    paragraphs: [
      'Account authentication is managed using email-based sign-up, password sign-in, email verification codes, and password recovery links.',
      'Administrative accounts require mandatory two-factor authentication using single-use, time-limited 8-digit verification codes delivered by email. Verification codes are stored as cryptographic hashes rather than plain text and expire automatically after use or timeout.',
    ],
  },
  {
    id: 'file-storage-and-media-delivery',
    number: '5',
    title: 'File Storage & Media Delivery',
    paragraphs: [
      'Public product artwork and screenshots, along with private downloadable release packages, are stored in connected Google Drive storage and served through HEAVEN server-side backend functions.',
      'Credentials and access tokens used to retrieve files from storage remain strictly on the server and are never exposed to client browsers. When you request a package download, the backend verifies product availability and, for paid items, purchase verification before streaming or issuing delivery.',
    ],
  },
  {
    id: 'payment-and-purchase-records',
    number: '6',
    title: 'Payment & Purchase Records',
    paragraphs: [
      'For paid listings, the marketplace verifies purchase completion records associated with your account before unlocking package downloads.',
      'HEAVEN Cloud Store records order identifiers, purchased product references, amounts, and order status (such as paid or refunded) in its database for entitlement and support purposes. Raw payment card credentials are not stored in browser storage.',
    ],
  },
  {
    id: 'cookies-and-local-storage',
    number: '7',
    title: 'Cookies & Local Storage',
    paragraphs: [
      'HEAVEN Cloud Store uses essential browser storage rather than third-party advertising trackers. Specifically, local storage retains your selected theme (light, dark, or system), recent search terms, guest download entries prior to sign-in, and your active authentication session token.',
      'You can clear local preferences and recent searches directly within the application or through your browser settings at any time.',
    ],
  },
  {
    id: 'analytics-logs-and-security-monitoring',
    number: '8',
    title: 'Analytics, Logs & Security Monitoring',
    paragraphs: [
      'The backend records operational events such as download counts, version release metadata, user-submitted product reports, verification attempt counters, and administrative audit trails for catalog or security updates.',
      'These records are used to maintain accurate Top Charts counts, resolve broken packages, prevent brute-force OTP or authentication attempts, and verify administrative actions.',
    ],
  },
  {
    id: 'third-party-services-and-infrastructure',
    number: '9',
    title: 'Third-Party Services & Infrastructure Providers',
    paragraphs: [
      'HEAVEN Cloud Store relies on trusted cloud infrastructure providers to deliver core platform capabilities:',
    ],
    bullets: [
      'Database, authentication, and server-side Edge Function infrastructure (Supabase) for account sessions, data storage, and protected API endpoints.',
      'Cloud file storage (Google Drive) accessed server-side for product artwork, media previews, and downloadable release packages.',
      'Transactional email delivery providers used to dispatch confirmation links, password resets, security alerts, and 2FA codes.',
    ],
  },
  {
    id: 'data-sharing-and-disclosure',
    number: '10',
    title: 'Data Sharing & Disclosure',
    paragraphs: [
      'We do not sell or rent personal information to advertisers or data brokers.',
      'Information is shared only with the essential infrastructure services required to operate authentication, database persistence, email delivery, and file delivery, or when required to comply with valid legal process or protect platform integrity and user safety.',
    ],
  },
  {
    id: 'data-retention',
    number: '11',
    title: 'Data Retention',
    paragraphs: [
      'Account profiles, wishlists, preferences, and download history are retained while your account remains active or until deleted.',
      'Certain transaction, report, or security audit records may be retained where necessary to preserve verified order integrity, prevent abuse, or fulfill legal obligations.',
    ],
  },
  {
    id: 'account-deletion-and-user-rights',
    number: '12',
    title: 'Account Deletion & User Rights',
    paragraphs: [
      'Signed-in users can initiate permanent account deletion directly from Settings under Privacy and Security, which removes their account and synced profile/library records from active storage.',
      `You may also contact ${SITE_SEO_CONFIG.supportEmail} to request access, correction, or deletion assistance regarding data associated with your email address.`,
    ],
  },
  {
    id: 'data-security-practices',
    number: '13',
    title: 'Data Security Practices',
    paragraphs: [
      'We apply access-controlled database policies, server-side role verification, hashed one-time passcodes, rate-limited verification checks, and authenticated proxy routes for private file delivery.',
      'While we implement safeguards appropriate to the service, no internet transmission or electronic storage system can be guaranteed completely risk-free.',
    ],
  },
  {
    id: 'childrens-privacy',
    number: '14',
    title: "Children's Privacy",
    paragraphs: [
      'HEAVEN Cloud Store is intended for general audiences capable of forming an online account under applicable law and is not directed to children below the minimum digital consent age without appropriate guardian authorization.',
      `If you believe a child has submitted personal data without required consent, contact ${SITE_SEO_CONFIG.supportEmail} so we can review and remove the account.`,
    ],
  },
  {
    id: 'changes-to-this-privacy-policy',
    number: '15',
    title: 'Changes to This Privacy Policy',
    paragraphs: [
      'We may update this Privacy Policy as marketplace features or infrastructure requirements evolve. Any revisions will appear on this page alongside an updated revision date.',
    ],
  },
  {
    id: 'privacy-contact-information',
    number: '16',
    title: 'Contact Information',
    paragraphs: [
      `For privacy questions, account data requests, or policy inquiries, email ${SITE_SEO_CONFIG.supportEmail} or visit our Contact page.`,
    ],
  },
];

const TERMS_SECTIONS: LegalSection[] = [
  {
    id: 'acceptance-of-terms',
    number: '1',
    title: 'Acceptance of Terms',
    paragraphs: [
      'By accessing, browsing, creating an account on, or downloading digital items from HEAVEN Cloud Store ("HEAVEN", "the Marketplace"), you agree to be bound by these Terms of Service and our Privacy Policy.',
      'If you do not agree to these Terms, do not access or download products from the platform.',
    ],
  },
  {
    id: 'overview-of-heaven-cloud-store',
    number: '2',
    title: 'Overview of HEAVEN Cloud Store',
    paragraphs: [
      'HEAVEN Cloud Store is a digital product marketplace offering applications, games, digital books and monographs, and creative digital assets such as 3D models, textures, and design kits.',
    ],
  },
  {
    id: 'eligibility-and-account-registration',
    number: '3',
    title: 'Eligibility & Account Registration',
    paragraphs: [
      'Public catalog pages may be browsed without signing in. Certain actions—such as syncing libraries across sessions, saving preferences to your profile, managing purchases, or submitting product reports—require a registered account.',
      'You agree to provide an accurate email address, maintain up-to-date account details, and ensure you meet the legal age of consent in your jurisdiction.',
    ],
  },
  {
    id: 'account-security-and-admin-access',
    number: '4',
    title: 'Account Security & Administrator Access',
    paragraphs: [
      'You are responsible for safeguarding your login credentials and all activity carried out through your account.',
      'Administrative consoles and privileged endpoints are strictly restricted to authorized administrators verified via mandatory two-factor authentication. Attempting to access restricted administrative routes, forge roles, or bypass OTP controls is strictly prohibited.',
    ],
  },
  {
    id: 'digital-products-and-listings',
    number: '5',
    title: 'Digital Products & Marketplace Listings',
    paragraphs: [
      'Each published listing presents product metadata including version number, supported platforms, file formats, file size, compatibility requirements, and licensing notes.',
      'Only published listings with verified downloadable assets are available for delivery. Draft, archived, or unavailable packages may not be accessed or downloaded.',
    ],
  },
  {
    id: 'licenses-and-permitted-use',
    number: '6',
    title: 'Licenses & Permitted Use',
    paragraphs: [
      'Digital products downloaded or purchased through HEAVEN Cloud Store are licensed, not sold. Each item is governed by the specific license terms indicated on its product details page.',
      'Unless expressly stated in an item’s license notes, your download grants a limited, non-exclusive, non-transferable license for permitted personal or studio evaluation use and does not transfer copyright or ownership.',
    ],
  },
  {
    id: 'intellectual-property-rights',
    number: '7',
    title: 'Intellectual Property Rights',
    paragraphs: [
      'The HEAVEN name, official logo, marketplace design, interface code, and curated presentation remain the property of HEAVEN Cloud Store and its licensors.',
      'All apps, games, books, 3D assets, artwork, and software packages remain the intellectual property of their respective developers, authors, or publishers.',
    ],
  },
  {
    id: 'prohibited-conduct-and-acceptable-use',
    number: '8',
    title: 'Prohibited Conduct & Acceptable Use',
    paragraphs: ['When using HEAVEN Cloud Store, you must not:'],
    bullets: [
      'Redistribute, repackage, mirror, or resell downloaded files except as explicitly permitted by the applicable asset license.',
      'Bypass payment verification checks or attempt unauthorized access to private download endpoints.',
      'Use automated scrapers, bots, or excessive requests that degrade platform or file-delivery performance.',
      'Submit false copyright claims, abusive product reports, or malicious payloads.',
      'Impersonate HEAVEN staff, publishers, or other marketplace users.',
    ],
  },
  {
    id: 'paid-products-and-verification',
    number: '9',
    title: 'Paid Products & Verification',
    paragraphs: [
      'Paid digital items display their price on the product listing and require server-verified purchase completion before binary package downloads unlock for your account.',
    ],
  },
  {
    id: 'refunds-and-order-adjustments',
    number: '10',
    title: 'Refunds & Order Adjustments',
    paragraphs: [
      'Because digital files can be accessed immediately upon delivery, purchases are generally final once a package has been unlocked or downloaded.',
      `If you experience a verified billing error, duplicate order, or non-functional package that cannot be resolved, contact ${SITE_SEO_CONFIG.supportEmail} with your account email and order details so an administrator can review and, where warranted, process a refund adjustment on the recorded order.`,
    ],
  },
  {
    id: 'file-availability-updates-and-versioning',
    number: '11',
    title: 'File Availability, Updates & Versioning',
    paragraphs: [
      'Publishers and administrators may release updated package versions or temporarily mark a product unavailable while correcting broken archives, format mismatches, or security issues.',
      'Where a newer version is published for a product in your library, you may re-download the updated release subject to the product’s ongoing availability.',
    ],
  },
  {
    id: 'user-submissions-reviews-and-reports',
    number: '12',
    title: 'User Submissions, Reviews & Reports',
    paragraphs: [
      'Users may submit product reports or reviews to flag broken packages, licensing concerns, or policy issues. Submissions must be accurate, lawful, and free of harassment or spam.',
      'HEAVEN Cloud Store reserves the right to review, moderate, or remove user submissions that violate these rules.',
    ],
  },
  {
    id: 'third-party-content-and-publisher-ownership',
    number: '13',
    title: 'Third-Party Content & Publisher Ownership',
    paragraphs: [
      'Third-party developers, authors, and studios listed on product pages are responsible for the accuracy, compatibility, permissions disclosures, and software behavior of their respective releases.',
    ],
  },
  {
    id: 'suspension-and-termination',
    number: '14',
    title: 'Suspension & Termination',
    paragraphs: [
      'HEAVEN Cloud Store may suspend or terminate account access or disable product downloads if we reasonably determine a violation of these Terms, license misuse, or security abuse has occurred.',
      'You may stop using the service or permanently delete your account at any time through Settings.',
    ],
  },
  {
    id: 'platform-availability-and-maintenance',
    number: '15',
    title: 'Platform Availability & Maintenance',
    paragraphs: [
      'We aim to keep catalog browsing and file delivery dependable, but service availability depends on cloud database, authentication, and storage systems that may undergo maintenance or experience unexpected interruptions.',
    ],
  },
  {
    id: 'disclaimer-of-warranties',
    number: '16',
    title: 'Disclaimer of Warranties',
    paragraphs: [
      'To the fullest extent permitted by applicable law, HEAVEN Cloud Store and all listed digital items are provided on an "as is" and "as available" basis without warranties of merchantability, fitness for a particular purpose, or uninterrupted operation.',
    ],
  },
  {
    id: 'limitation-of-liability',
    number: '17',
    title: 'Limitation of Liability',
    paragraphs: [
      'To the maximum extent permitted by applicable law, HEAVEN Cloud Store is not liable for indirect, incidental, special, consequential, or lost-data damages arising from your use of the marketplace or downloaded files.',
    ],
  },
  {
    id: 'indemnification',
    number: '18',
    title: 'Indemnification',
    paragraphs: [
      'You agree to indemnify and hold HEAVEN Cloud Store harmless from claims, liabilities, or expenses arising out of your breach of these Terms, violation of product license restrictions, or infringement of third-party rights.',
    ],
  },
  {
    id: 'modifications-to-these-terms',
    number: '19',
    title: 'Modifications to These Terms',
    paragraphs: [
      'We may revise these Terms of Service from time to time. Updated terms become effective when published on this page with an updated effective date, and continued use of the store indicates acceptance of the revised Terms.',
    ],
  },
  {
    id: 'terms-contact-information',
    number: '20',
    title: 'Contact Information',
    paragraphs: [
      `Questions regarding these Terms of Service, licensing notices, or marketplace enforcement may be sent to ${SITE_SEO_CONFIG.supportEmail} or via our Contact page.`,
    ],
  },
];

const CONTACT_SECTIONS: LegalSection[] = [
  {
    id: 'general-support',
    number: '1',
    title: 'General Support',
    paragraphs: [
      `For help browsing HEAVEN Cloud Store, reporting broken downloads, clarifying supported file formats, or troubleshooting product listings, email ${SITE_SEO_CONFIG.supportEmail}.`,
      'Please include the product name, version number, and device/platform details so our team can investigate efficiently.',
    ],
  },
  {
    id: 'account-assistance',
    number: '2',
    title: 'Account Assistance',
    paragraphs: [
      'If you cannot sign in or did not receive an account confirmation or password recovery message, check your spam folder first and confirm the exact email address used during registration.',
      `For locked accounts, email verification issues, or manual account assistance, contact ${SITE_SEO_CONFIG.supportEmail} from your registered email address.`,
    ],
    bullets: [
      'Password resets can be initiated directly on the Forgot Password screen.',
      'Signed-in users can update passwords or delete their account directly in Settings.',
    ],
  },
  {
    id: 'privacy-related-requests',
    number: '3',
    title: 'Privacy-Related Requests',
    paragraphs: [
      `To ask questions about our Privacy Policy or request access, correction, or deletion assistance for personal information associated with your account, email ${SITE_SEO_CONFIG.supportEmail} with the subject line "Privacy Request".`,
      'Please write from the email address linked to your HEAVEN account so we can verify ownership before taking action.',
    ],
  },
  {
    id: 'copyright-and-ip-complaints',
    number: '4',
    title: 'Copyright and Intellectual Property Complaints',
    paragraphs: [
      'HEAVEN Cloud Store respects intellectual property rights and reviews reported listings promptly. If you believe a product distributed on the platform infringes copyright, trademark, or licensing rights, please send a detailed notice to our support address.',
    ],
    bullets: [
      'Exact product name and direct listing URL (/product/...).',
      'Identification of the copyrighted work or trademark claimed to be infringed.',
      'Your full name, organization (if applicable), and verifiable contact email.',
      'A clear statement confirming your good-faith belief and authority to act on behalf of the rights holder.',
    ],
  },
  {
    id: 'security-related-reports',
    number: '5',
    title: 'Security-Related Reports',
    paragraphs: [
      `If you discover a potential vulnerability affecting authentication, download authorization, administrative protections, or stored assets, please report it responsibly to ${SITE_SEO_CONFIG.supportEmail} with the subject "Security Report".`,
      'Include clear reproduction steps without exploiting user accounts or exposing private data publicly so we can inspect and remediate the issue cleanly.',
    ],
  },
];

export const PrivacyPolicyPage: React.FC = () => (
  <LegalDocumentLayout
    eyebrow="Legal Documentation"
    title="Privacy Policy"
    subtitle="How HEAVEN Cloud Store collects, processes, stores, and protects information across authentication, marketplace browsing, and digital file delivery."
    sections={PRIVACY_SECTIONS}
  />
);

export const TermsOfServicePage: React.FC = () => (
  <LegalDocumentLayout
    eyebrow="Legal Documentation"
    title="Terms of Service"
    subtitle="Rules, licensing principles, acceptable use obligations, and marketplace terms governing HEAVEN Cloud Store."
    sections={TERMS_SECTIONS}
  />
);

export const ContactSupportPage: React.FC = () => {
  const { showToast } = useStore();
  const [copied, setCopied] = React.useState(false);

  const handleCopyEmail = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(SITE_SEO_CONFIG.supportEmail);
      }
      setCopied(true);
      showToast('Support email copied.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast(SITE_SEO_CONFIG.supportEmail);
    }
  };

  const contactCard = (
    <div className="mt-6 rounded-[24px] bg-[#F5F5F5] p-5 dark:bg-[#141414]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-[#EBEBEB] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#090909] dark:bg-[#262626] dark:text-white">
            Official Support Channel
          </span>
          <p className="mt-2 font-mono-tabular text-[15px] font-bold text-[#090909] dark:text-white">
            {SITE_SEO_CONFIG.supportEmail}
          </p>
          <p className="mt-1 text-[12px] text-[#737373] dark:text-[#B3B3B3]">
            Automated authentication emails are send-only. Direct all support, privacy, legal, and
            security inquiries to this address.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <a
            href={`mailto:${SITE_SEO_CONFIG.supportEmail}`}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#090909] px-5 py-2 text-[12px] font-bold text-white transition-colors hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            <Mail className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Email Support</span>
          </a>
          <button
            type="button"
            onClick={handleCopyEmail}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#E5E5E5] bg-white px-5 py-2 text-[12px] font-bold text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:border-[#2E2E2E] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5" strokeWidth={2} />
            ) : (
              <Copy className="h-3.5 w-3.5" strokeWidth={2} />
            )}
            <span>{copied ? 'Copied' : 'Copy Address'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <LegalDocumentLayout
      eyebrow="Support & Legal Contact"
      title="Contact & Legal Support"
      subtitle="Reach HEAVEN Cloud Store for general marketplace assistance, account support, privacy inquiries, intellectual property notices, and security reports."
      sections={CONTACT_SECTIONS}
      extraTopContent={contactCard}
    />
  );
};
