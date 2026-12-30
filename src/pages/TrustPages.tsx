import React from 'react';
import { GlobalHeader } from '../components/GlobalHeader';
import { PublicFooter } from '../components/PublicFooter';
import { useStore } from '../context/StoreContext';

interface TrustPageShellProps {
  headerTitle: string;
  heading: string;
  subtitle: string;
  breadcrumbLabel: string;
  children: React.ReactNode;
}

const TrustPageShell: React.FC<TrustPageShellProps> = ({
  headerTitle,
  heading,
  subtitle,
  breadcrumbLabel,
  children,
}) => {
  const { goBack, navigate } = useStore();

  const onLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigate(href);
  };

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] dark:bg-black dark:text-[#F5F5F7]">
      <GlobalHeader
        title={headerTitle}
        onBack={goBack}
        backAriaLabel="Go back"
        maxWidthClassName="max-w-4xl"
      />

      <main className="mx-auto max-w-4xl px-4 pt-6 sm:px-6 sm:pt-8">
        <nav aria-label="Breadcrumb" className="mb-4 text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
          <ol className="flex items-center gap-1.5">
            <li>
              <a
                href="/"
                onClick={(e) => onLinkClick(e, '/')}
                className="transition-colors hover:text-[#0071E3] dark:hover:text-[#0A84FF]"
              >
                Home
              </a>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <span aria-current="page" className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                {breadcrumbLabel}
              </span>
            </li>
          </ol>
        </nav>

        <article className="store-card-shadow rounded-[24px] bg-white p-6 dark:bg-[#1C1C1E] sm:p-10">
          <h1 className="font-display text-[26px] font-bold leading-tight tracking-[-0.025em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[32px]">
            {heading}
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[#515154] dark:text-[#A1A1A6]">
            {subtitle}
          </p>

          <div className="mt-8 space-y-6 text-[14.5px] leading-relaxed text-[#3A3A3C] dark:text-[#D1D1D6]">
            {children}
          </div>
        </article>
      </main>

      <PublicFooter />
    </div>
  );
};

export const AboutHeavenPage: React.FC = () => {
  const { navigate } = useStore();
  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigate(href);
  };

  return (
    <TrustPageShell
      headerTitle="About HEAVEN"
      heading="About HEAVEN & Cloud Store"
      subtitle="Cloud Store by HEAVEN is a direct digital download store for curated apps, games, eBooks, and creative assets — not a cloud storage or file-backup service."
      breadcrumbLabel="About"
    >
      <section>
        <h2 className="font-display text-[19px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
          What Cloud Store Offers
        </h2>
        <p className="mt-2">
          We publish and distribute downloadable software and digital media across Android, Windows,
          and macOS. Every listing displays verified version details, file size, format
          compatibility, licensing terms, and platform support so you know exactly what you are
          downloading before you click GET.
        </p>
      </section>

      <section>
        <h2 className="font-display text-[19px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
          Four Focused Catalogs
        </h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          <li>
            <a href="/apps" onClick={(e) => handleNav(e, '/apps')} className="font-medium text-[#0071E3] hover:underline dark:text-[#0A84FF]">
              Apps
            </a>{' '}
            — productivity tools, utilities, and desktop/mobile software.
          </li>
          <li>
            <a href="/games" onClick={(e) => handleNav(e, '/games')} className="font-medium text-[#0071E3] hover:underline dark:text-[#0A84FF]">
              Games
            </a>{' '}
            — free and paid games for mobile and desktop platforms.
          </li>
          <li>
            <a href="/books" onClick={(e) => handleNav(e, '/books')} className="font-medium text-[#0071E3] hover:underline dark:text-[#0A84FF]">
              eBooks
            </a>{' '}
            — digital books, guides, and technical monographs.
          </li>
          <li>
            <a href="/assets" onClick={(e) => handleNav(e, '/assets')} className="font-medium text-[#0071E3] hover:underline dark:text-[#0A84FF]">
              Digital Assets
            </a>{' '}
            — 3D models, UI kits, textures, and game development resources.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="font-display text-[19px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
          Direct Downloads & Security
        </h2>
        <p className="mt-2">
          User accounts are verified with 8-digit email codes, uploaded packages are validated by
          file header and format before publishing, and every download endpoint is isolated from
          search indexing. Paid downloads remain gated behind server-verified purchase records.
        </p>
      </section>
    </TrustPageShell>
  );
};

export const ContactPage: React.FC = () => {
  const { storeConfig, navigate } = useStore();
  const supportEmail = String(storeConfig.supportEmail ?? '').trim();

  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigate(href);
  };

  return (
    <TrustPageShell
      headerTitle="Contact"
      heading="Contact Cloud Store by HEAVEN"
      subtitle="Get in touch for download assistance, account questions, publisher inquiries, privacy requests, or legal notices."
      breadcrumbLabel="Contact"
    >
      <section>
        <h2 className="font-display text-[19px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
          Support Desk
        </h2>
        <p className="mt-2">
          For the fastest response, submit a categorized request through our{' '}
          <a
            href="/support"
            onClick={(e) => handleNav(e, '/support')}
            className="font-medium text-[#0071E3] hover:underline dark:text-[#0A84FF]"
          >
            Support page
          </a>
          . Include the product name, version, and device platform for download or installation
          issues.
        </p>
        {supportEmail && (
          <p className="mt-3">
            Direct email:{' '}
            <a
              href={`mailto:${supportEmail}`}
              className="font-semibold text-[#0071E3] hover:underline dark:text-[#0A84FF]"
            >
              {supportEmail}
            </a>
          </p>
        )}
      </section>

      <section>
        <h2 className="font-display text-[19px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
          Specific Inquiries
        </h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          <li>
            <strong>Copyright or DMCA notices:</strong> review{' '}
            <a href="/copyright-takedown" onClick={(e) => handleNav(e, '/copyright-takedown')} className="text-[#0071E3] hover:underline dark:text-[#0A84FF]">
              Copyright Takedown
            </a>
            .
          </li>
          <li>
            <strong>Refund requests:</strong> review{' '}
            <a href="/refunds" onClick={(e) => handleNav(e, '/refunds')} className="text-[#0071E3] hover:underline dark:text-[#0A84FF]">
              Refund Policy
            </a>
            .
          </li>
          <li>
            <strong>Licensing questions:</strong> review{' '}
            <a href="/licensing" onClick={(e) => handleNav(e, '/licensing')} className="text-[#0071E3] hover:underline dark:text-[#0A84FF]">
              Licensing
            </a>
            .
          </li>
        </ul>
      </section>
    </TrustPageShell>
  );
};

export const RefundsPage: React.FC = () => {
  const { navigate } = useStore();
  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigate(href);
  };

  return (
    <TrustPageShell
      headerTitle="Refund Policy"
      heading="Refund Policy"
      subtitle="Clear eligibility guidelines for paid apps, games, eBooks, and digital assets purchased on Cloud Store by HEAVEN."
      breadcrumbLabel="Refunds"
    >
      <section>
        <h2 className="font-display text-[19px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
          Digital Download Eligibility
        </h2>
        <p className="mt-2">
          Because digital files can be copied immediately upon download, completed downloads are
          generally non-refundable unless the package is defective, materially misdescribed,
          corrupted, or unavailable as listed.
        </p>
      </section>

      <section>
        <h2 className="font-display text-[19px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
          How to Request a Review
        </h2>
        <p className="mt-2">
          Submit a ticket under <strong>Purchase and Payment Assistance</strong> on the{' '}
          <a href="/support" onClick={(e) => handleNav(e, '/support')} className="font-medium text-[#0071E3] hover:underline dark:text-[#0A84FF]">
            Support page
          </a>{' '}
          with your account email, receipt code, product name, and a brief explanation of the issue.
        </p>
      </section>

      <section>
        <h2 className="font-display text-[19px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
          Resolutions
        </h2>
        <p className="mt-2">
          When an issue is verified, HEAVEN will offer a replacement download link, an updated
          package, or a refund through the original payment provider where supported.
        </p>
      </section>
    </TrustPageShell>
  );
};

export const LicensingPage: React.FC = () => {
  const { storeConfig, navigate } = useStore();
  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigate(href);
  };

  return (
    <TrustPageShell
      headerTitle="Licensing"
      heading="Digital Licensing Terms"
      subtitle="Usage permissions covering apps, games, eBooks, and creative assets downloaded from Cloud Store by HEAVEN."
      breadcrumbLabel="Licensing"
    >
      <section>
        <h2 className="font-display text-[19px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
          Default License
        </h2>
        <p className="mt-2">
          Unless a specific listing states otherwise, downloads are covered by the store&apos;s
          standard license:{' '}
          <strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">
            {storeConfig.defaultLicenseType}
          </strong>
          . Always verify the License and Usage Rights fields shown on each product details page.
        </p>
      </section>

      <section>
        <h2 className="font-display text-[19px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
          Apps, Games & eBooks
        </h2>
        <p className="mt-2">
          Software packages and eBooks are licensed for your personal use on compatible devices you
          own or control. Redistribution, re-uploading, reselling, or bypassing purchase checks is
          not permitted.
        </p>
      </section>

      <section>
        <h2 className="font-display text-[19px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
          Digital & Game Assets
        </h2>
        <p className="mt-2">
          Game assets, 3D models, UI kits, and textures may be used according to the usage rights
          specified on the listing. Raw resale or standalone redistribution of unmodified asset
          files is prohibited. For custom licensing questions, contact us via{' '}
          <a href="/support" onClick={(e) => handleNav(e, '/support')} className="font-medium text-[#0071E3] hover:underline dark:text-[#0A84FF]">
            Support
          </a>
          .
        </p>
      </section>
    </TrustPageShell>
  );
};

export const CopyrightTakedownPage: React.FC = () => {
  const { navigate } = useStore();
  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigate(href);
  };

  return (
    <TrustPageShell
      headerTitle="Copyright Takedown"
      heading="Copyright & Takedown Notices"
      subtitle="How copyright owners or authorized representatives can report infringing content on Cloud Store by HEAVEN."
      breadcrumbLabel="Copyright Takedown"
    >
      <section>
        <h2 className="font-display text-[19px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
          What to Include in a Notice
        </h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          <li>Your full name, role, and reliable contact email address.</li>
          <li>Identification of the copyrighted work you claim is infringed.</li>
          <li>The exact URL or product ID on Cloud Store of the listing in question.</li>
          <li>
            A good-faith statement that the reported use is not authorized by the rights holder,
            agent, or law.
          </li>
          <li>
            A statement confirming the information provided is accurate and that you are authorized
            to act on behalf of the rights holder.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="font-display text-[19px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
          Where to Submit
        </h2>
        <p className="mt-2">
          Submit your notice through our{' '}
          <a href="/support" onClick={(e) => handleNav(e, '/support')} className="font-medium text-[#0071E3] hover:underline dark:text-[#0A84FF]">
            Support page
          </a>{' '}
          and select <strong>Copyright and Intellectual Property Complaints</strong> as the request
          category. Verified notices are reviewed promptly and qualifying listings are removed or
          disabled.
        </p>
      </section>
    </TrustPageShell>
  );
};
