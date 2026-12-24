-- HEAVEN Cloud Store — Unified 8-Digit Email OTP Auth, Consent Records, Legal Docs, FAQ & Support Schema

-- 1. Extend public.profiles for profile completion, DOB, and registration consent tracking
alter table public.profiles
  add column if not exists date_of_birth date,
  add column if not exists profile_completed boolean not null default false,
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists terms_version text,
  add column if not exists privacy_accepted_at timestamptz,
  add column if not exists privacy_version text;

-- Mark any pre-existing admin or named accounts as profile-completed so existing users are not forced to onboarding
update public.profiles
set profile_completed = true
where profile_completed = false
  and (role = 'admin' or nullif(trim(full_name), '') is not null);

-- Update handle_new_user so newly created accounts start with profile_completed = false unless admin
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  assigned_role text;
  is_admin_email boolean;
  user_name text;
begin
  is_admin_email := lower(coalesce(new.email, '')) = 'tusharkantidasofficial@gmail.com';
  if is_admin_email then
    assigned_role := 'admin';
  else
    assigned_role := 'user';
  end if;

  user_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), '');

  insert into public.profiles (
    id,
    full_name,
    email,
    role,
    verified,
    admin_2fa_required,
    profile_completed,
    created_at
  )
  values (
    new.id,
    case when user_name <> '' then user_name else case when is_admin_email then 'Administrator' else '' end end,
    lower(coalesce(new.email, '')),
    assigned_role,
    new.email_confirmed_at is not null,
    true,
    is_admin_email or (user_name <> ''),
    coalesce(new.created_at, now())
  )
  on conflict (id) do update
    set email = lower(excluded.email),
        role = case
          when lower(excluded.email) = 'tusharkantidasofficial@gmail.com' then 'admin'
          else public.profiles.role
        end,
        verified = public.profiles.verified or excluded.verified,
        admin_2fa_required = true;

  return new;
end;
$$;

-- Tighten RLS policy for self profile updates (still prevents role/email/status/2FA mutation)
drop policy if exists "profiles_update_self_name" on public.profiles;
create policy "profiles_update_self_name"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
    and lower(email) = (select lower(p.email) from public.profiles p where p.id = auth.uid())
    and admin_2fa_required = (select p.admin_2fa_required from public.profiles p where p.id = auth.uid())
    and status = (select p.status from public.profiles p where p.id = auth.uid())
  );

-- 2. Server-only 8-digit Universal Email OTP Challenges (never readable/writable by anon or authenticated clients)
create table if not exists public.auth_email_otps (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code_hash text not null,
  flow text not null check (flow in ('signin', 'signup')),
  expires_at timestamptz not null,
  resend_available_at timestamptz not null,
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  used boolean not null default false,
  terms_consent_version text,
  terms_consent_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_auth_email_otps_email_created
  on public.auth_email_otps (lower(email), created_at desc);

alter table public.auth_email_otps enable row level security;
revoke all on public.auth_email_otps from anon, authenticated;
grant all privileges on public.auth_email_otps to service_role;

-- 3. Public Support Requests Table (submissions handled by submit-support Edge Function or authenticated insert)
create table if not exists public.support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  email text not null,
  category text not null,
  subject text not null,
  message text not null,
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  admin_note text,
  resolved_by text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_support_requests_status_created
  on public.support_requests (status, created_at desc);

create index if not exists idx_support_requests_email_created
  on public.support_requests (lower(email), created_at desc);

alter table public.support_requests enable row level security;

drop policy if exists "support_requests_select_owner_or_admin" on public.support_requests;
create policy "support_requests_select_owner_or_admin"
  on public.support_requests for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "support_requests_admin_manage" on public.support_requests;
create policy "support_requests_admin_manage"
  on public.support_requests for all
  using (public.is_admin())
  with check (public.is_admin());

-- Direct public writes are disabled; submissions go through the rate-limited Edge Function
revoke insert on public.support_requests from anon, authenticated;
grant select on public.support_requests to authenticated;
grant update, delete on public.support_requests to authenticated;
grant all privileges on public.support_requests to service_role;

-- 4. Dynamic FAQ Items Table (Admin-managed, publicly readable when published)
create table if not exists public.faq_items (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  question text not null,
  answer text not null,
  display_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_faq_items_order
  on public.faq_items (is_published, display_order asc, created_at asc);

alter table public.faq_items enable row level security;

drop policy if exists "faq_items_public_select" on public.faq_items;
create policy "faq_items_public_select"
  on public.faq_items for select
  using (is_published = true or public.is_admin());

drop policy if exists "faq_items_admin_write" on public.faq_items;
create policy "faq_items_admin_write"
  on public.faq_items for all
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.faq_items to anon, authenticated;
grant insert, update, delete on public.faq_items to authenticated;
grant all privileges on public.faq_items to service_role;

-- 5. Expand store_settings defaults in store_config (preserving any existing values)
insert into public.store_config (key, value)
values (
  'store_settings',
  '{
    "storeName": "HEAVEN Cloud Store",
    "storeTagline": "Apps, games, books, and digital assets.",
    "logoUrl": "https://dmefngokavfhliyzxqjm.supabase.co/functions/v1/drive-media?brand=heaven-logo",
    "supportEmail": "",
    "supportAvailability": "Responses are handled as promptly as possible by the HEAVEN team.",
    "supportInstructions": "Include your account email, product name, version number, and device or browser details when reporting an issue.",
    "supportFormEnabled": true,
    "minimumAgeYears": 13,
    "allowGuestDownloads": true,
    "maintenanceMode": false,
    "defaultLicenseType": "HEAVEN Standard Digital License",
    "featuredLimit": 8,
    "showFeaturedCollections": true,
    "requireSignedInPaidDownloads": true
  }'::jsonb
)
on conflict (key) do update
  set value = jsonb_build_object(
    'storeName', coalesce(public.store_config.value->>'storeName', 'HEAVEN Cloud Store'),
    'storeTagline', coalesce(public.store_config.value->>'storeTagline', 'Apps, games, books, and digital assets.'),
    'logoUrl', coalesce(public.store_config.value->>'logoUrl', 'https://dmefngokavfhliyzxqjm.supabase.co/functions/v1/drive-media?brand=heaven-logo'),
    'supportEmail', case when coalesce(public.store_config.value->>'supportEmail', '') = 'support@heaven.cloud' then '' else coalesce(public.store_config.value->>'supportEmail', '') end,
    'supportAvailability', coalesce(public.store_config.value->>'supportAvailability', 'Responses are handled as promptly as possible by the HEAVEN team.'),
    'supportInstructions', coalesce(public.store_config.value->>'supportInstructions', 'Include your account email, product name, version number, and device or browser details when reporting an issue.'),
    'supportFormEnabled', coalesce((public.store_config.value->>'supportFormEnabled')::boolean, true),
    'minimumAgeYears', coalesce((public.store_config.value->>'minimumAgeYears')::int, 13),
    'allowGuestDownloads', coalesce((public.store_config.value->>'allowGuestDownloads')::boolean, true),
    'maintenanceMode', coalesce((public.store_config.value->>'maintenanceMode')::boolean, false),
    'defaultLicenseType', coalesce(public.store_config.value->>'defaultLicenseType', 'HEAVEN Standard Digital License'),
    'featuredLimit', coalesce((public.store_config.value->>'featuredLimit')::int, 8),
    'showFeaturedCollections', coalesce((public.store_config.value->>'showFeaturedCollections')::boolean, true),
    'requireSignedInPaidDownloads', coalesce((public.store_config.value->>'requireSignedInPaidDownloads')::boolean, true)
  ),
  updated_at = now();

-- 6. Seed official HEAVEN Legal Documents in store_config (editable in Admin Settings)
insert into public.store_config (key, value)
values (
  'legal_terms',
  '{
    "title": "Terms of Service",
    "subtitle": "Terms governing access to HEAVEN Cloud Store, accounts, digital downloads, and platform-wide licensing rules.",
    "version": "1.0",
    "lastUpdated": "December 24, 2026",
    "status": "published",
    "sections": [
      {
        "id": "introduction-and-acceptance",
        "number": "1",
        "title": "Introduction and Acceptance",
        "paragraphs": [
          "These Terms of Service govern your access to and use of HEAVEN Cloud Store, operated under the HEAVEN brand. By browsing the store, creating an account, or downloading digital products, you agree to these Terms and our Privacy Policy.",
          "If you do not agree to these Terms, please do not create an account or download products from HEAVEN Cloud Store."
        ]
      },
      {
        "id": "about-heaven-cloud-store",
        "number": "2",
        "title": "About HEAVEN Cloud Store",
        "paragraphs": [
          "HEAVEN Cloud Store is an admin-managed digital product storefront providing access to apps, games, books, and digital assets.",
          "HEAVEN provides the storefront platform, unified authentication, official policies, and support channel. Individual products listed on the store may be created and owned by third-party developers, authors, or studios."
        ]
      },
      {
        "id": "eligibility",
        "number": "3",
        "title": "Eligibility",
        "paragraphs": [
          "You may browse public catalog listings without an account. To register an account, you must be at least 13 years old (or the minimum digital consent age required in your jurisdiction, if higher) and provide accurate information, including your date of birth during setup."
        ]
      },
      {
        "id": "user-accounts-and-registration",
        "number": "4",
        "title": "User Accounts and Registration",
        "paragraphs": [
          "HEAVEN Cloud Store uses a single email-based authentication flow powered by one-time 8-digit verification codes delivered by email.",
          "New users must verify their email address, explicitly accept these Terms and the Privacy Policy, and complete Getting Started by providing their full name and date of birth. You agree not to create duplicate or misleading accounts."
        ]
      },
      {
        "id": "account-security",
        "number": "5",
        "title": "Account Security",
        "paragraphs": [
          "You are responsible for maintaining access to your registered email account and for activity performed under your signed-in session. Never share your one-time verification codes with anyone.",
          "Administrator accounts require additional mandatory two-factor verification before any management controls become accessible."
        ]
      },
      {
        "id": "product-listings-and-availability",
        "number": "6",
        "title": "Product Listings and Availability",
        "paragraphs": [
          "Each product page displays metadata supplied for that release, including version number, supported platforms, file formats, file size, requirements, and applicable licensing notes.",
          "Availability may change if an item is updated, unpublished, archived, or placed under review. Maintenance mode may temporarily pause storefront access and downloads while updates are applied."
        ]
      },
      {
        "id": "product-downloads-and-distribution",
        "number": "7",
        "title": "Product Downloads and Distribution",
        "paragraphs": [
          "Downloadable release packages are delivered through HEAVEN server-side endpoints. Depending on store policy settings configured by the administrator, certain downloads require a signed-in account.",
          "Only published items with verified release files are eligible for download."
        ]
      },
      {
        "id": "product-licenses-and-usage-rights",
        "number": "8",
        "title": "Product Licenses and Usage Rights",
        "paragraphs": [
          "Digital products accessed through HEAVEN Cloud Store are licensed, not sold. Your right to use a product is governed by the license information specified on its product details page or the default platform license label where noted.",
          "These platform Terms do not override legitimate product-specific license terms or restrictions established by the product owner."
        ]
      },
      {
        "id": "digital-assets-and-intellectual-property",
        "number": "9",
        "title": "Digital Assets and Intellectual Property",
        "paragraphs": [
          "The HEAVEN name, brand identity, logo, storefront interface, and original platform materials belong to HEAVEN.",
          "HEAVEN does not claim ownership over every listed app, game, book, or digital asset. Copyright and intellectual property rights in third-party products remain with their respective developers, authors, or rights holders."
        ]
      },
      {
        "id": "purchases-and-payments",
        "number": "10",
        "title": "Purchases and Payments",
        "paragraphs": [
          "Where a product is listed with a price above zero, download access requires a verified purchase record tied to your authenticated account.",
          "An automated online payment processor is not currently integrated in this storefront build; paid product checkout remains gated until payment processing is configured."
        ]
      },
      {
        "id": "refunds-and-cancellations",
        "number": "11",
        "title": "Refunds and Cancellations",
        "paragraphs": [
          "If a paid order is recorded and a billing issue, duplicate charge, or non-functional package occurs, please contact HEAVEN through the official Support page with your account email and receipt reference so an administrator can review and record an adjustment where warranted."
        ]
      },
      {
        "id": "prohibited-activities",
        "number": "12",
        "title": "Prohibited Activities",
        "paragraphs": ["You agree not to:"],
        "bullets": [
          "Redistribute, mirror, or resell downloaded products outside the permissions granted by the applicable product license.",
          "Attempt to bypass authentication, OTP verification, purchase checks, or protected download endpoints.",
          "Submit automated abuse, spam, false copyright notices, or unauthorized security probing.",
          "Impersonate HEAVEN administrators, creators, or other users."
        ]
      },
      {
        "id": "copyright-and-ip-complaints",
        "number": "13",
        "title": "Copyright and Intellectual Property Complaints",
        "paragraphs": [
          "If you believe a listing infringes your copyright, trademark, or licensing rights, submit a detailed complaint through the Support page using the Copyright and Intellectual Property Complaints category, including the product URL, proof of ownership, and your contact information."
        ]
      },
      {
        "id": "product-updates-and-version-availability",
        "number": "14",
        "title": "Product Updates and Version Availability",
        "paragraphs": [
          "Newer releases may replace prior versions as products are updated. Prior versions may be unpublished or archived at any time and are not guaranteed to remain permanently downloadable."
        ]
      },
      {
        "id": "account-suspension-and-termination",
        "number": "15",
        "title": "Account Suspension and Termination",
        "paragraphs": [
          "HEAVEN may restrict or suspend account access when reasonable evidence indicates a violation of these Terms, misuse of download services, or security risk.",
          "Non-admin users may delete their own account from Settings at any time."
        ]
      },
      {
        "id": "third-party-services",
        "number": "16",
        "title": "Third-Party Services",
        "paragraphs": [
          "HEAVEN Cloud Store operates using Supabase for database and authentication services, Google Drive for file and media storage accessed server-side, and email delivery infrastructure for authentication codes."
        ]
      },
      {
        "id": "disclaimer-of-warranties",
        "number": "17",
        "title": "Disclaimer of Warranties",
        "paragraphs": [
          "To the extent permitted by applicable law, HEAVEN Cloud Store and listed digital products are provided on an \"as is\" and \"as available\" basis without warranties of uninterrupted availability or fitness for a particular purpose."
        ]
      },
      {
        "id": "limitation-of-liability",
        "number": "18",
        "title": "Limitation of Liability",
        "paragraphs": [
          "To the maximum extent permitted by applicable law, HEAVEN is not liable for indirect, incidental, consequential, or data-loss damages arising from your use of the storefront or downloaded products."
        ]
      },
      {
        "id": "changes-to-these-terms",
        "number": "19",
        "title": "Changes to These Terms",
        "paragraphs": [
          "We may update these Terms as platform features evolve. Changes will be posted on this page with an updated version and Last Updated date."
        ]
      },
      {
        "id": "contact-and-support",
        "number": "20",
        "title": "Contact and Support",
        "paragraphs": [
          "Questions about these Terms or listed products can be submitted through the official HEAVEN Cloud Store Support page at /support."
        ]
      }
    ]
  }'::jsonb
)
on conflict (key) do nothing;

insert into public.store_config (key, value)
values (
  'legal_privacy',
  '{
    "title": "Privacy Policy",
    "subtitle": "How HEAVEN Cloud Store collects, stores, uses, and protects information based on our actual platform implementation.",
    "version": "1.0",
    "lastUpdated": "December 24, 2026",
    "status": "published",
    "sections": [
      {
        "id": "introduction",
        "number": "1",
        "title": "Introduction",
        "paragraphs": [
          "This Privacy Policy explains what information HEAVEN Cloud Store actually collects, stores, and processes when you browse the storefront, sign in with email OTP, complete your profile, download files, or submit a support request."
        ]
      },
      {
        "id": "information-we-collect",
        "number": "2",
        "title": "Information We Collect",
        "paragraphs": [
          "We collect only the data needed to run accounts, catalog features, downloads, moderation, and support:"
        ],
        "bullets": [
          "Email address used for authentication and account identification.",
          "Profile fields provided during Getting Started: full name and date of birth.",
          "Consent records: accepted Terms of Service and Privacy Policy version and timestamp.",
          "Library records: downloads (product, version, file name, size, status, timestamp), wishlists, and purchase order records if applicable.",
          "User submissions: support requests, product reports, and reviews you submit.",
          "Preferences: theme selection, metered-connection warning preference, update-check preference, and recent search terms."
        ]
      },
      {
        "id": "email-and-account-information",
        "number": "3",
        "title": "Email and Account Information",
        "paragraphs": [
          "Your email address identifies your account in Supabase Auth and in your user profile record. It is used to send 8-digit verification codes and link your library records."
        ]
      },
      {
        "id": "profile-information",
        "number": "4",
        "title": "Profile Information",
        "paragraphs": [
          "When you complete Getting Started, your full name and profile completion state are saved in public.profiles and linked to your authenticated user ID."
        ]
      },
      {
        "id": "date-of-birth-and-personal-information",
        "number": "5",
        "title": "Date of Birth and Personal Information",
        "paragraphs": [
          "Date of birth is collected during new-account setup to check eligibility against our minimum age requirement defined in the Terms of Service. It is stored in your account profile record and is visible only to you and authorized administrators."
        ]
      },
      {
        "id": "authentication-and-otp-verification",
        "number": "6",
        "title": "Authentication and OTP Verification",
        "paragraphs": [
          "One-time 8-digit verification codes are generated server-side, stored as HMAC-SHA256 hashes (not plaintext), expire after 5 minutes, and are marked used after a single successful verification. Attempt counts and resend cooldowns are enforced server-side."
        ]
      },
      {
        "id": "automatically-collected-information",
        "number": "7",
        "title": "Automatically Collected Information",
        "paragraphs": [
          "The platform records basic operational timestamps (such as account creation, download times, support submission times, and admin audit events). We do not integrate third-party advertising trackers."
        ]
      },
      {
        "id": "cookies-and-similar-technologies",
        "number": "8",
        "title": "Cookies and Similar Technologies",
        "paragraphs": [
          "HEAVEN Cloud Store uses browser localStorage and sessionStorage for essential functions: maintaining your Supabase authentication session, theme preference, recent searches, guest download entries (when applicable), and safe navigation state."
        ]
      },
      {
        "id": "how-we-use-information",
        "number": "9",
        "title": "How We Use Information",
        "paragraphs": ["Information is used solely to:"],
        "bullets": [
          "Authenticate users via email OTP and maintain valid sessions.",
          "Enforce eligibility and consent records on new registrations.",
          "Sync account library data (downloads, wishlist, settings) across sessions.",
          "Deliver requested files through server-side backend endpoints.",
          "Respond to support requests, product reports, and security inquiries.",
          "Prevent OTP abuse, brute-force attempts, and unauthorized access."
        ]
      },
      {
        "id": "supabase-database-and-data-processing",
        "number": "10",
        "title": "Supabase Database and Data Processing",
        "paragraphs": [
          "Application data, authentication sessions, profiles, support requests, FAQs, and store configuration are stored in Supabase PostgreSQL with Row-Level Security (RLS) policies controlling access by role and ownership."
        ]
      },
      {
        "id": "google-drive-and-file-storage",
        "number": "11",
        "title": "Google Drive and File Storage",
        "paragraphs": [
          "Product artwork, screenshots, and downloadable release packages are stored in connected Google Drive storage. All access credentials stay strictly on the server inside Supabase Edge Functions and are never exposed to client browsers."
        ]
      },
      {
        "id": "downloads-and-product-delivery",
        "number": "12",
        "title": "Downloads and Product Delivery",
        "paragraphs": [
          "When you download a product, our backend checks product publication status, storefront maintenance mode, guest-download settings, and purchase entitlement (for paid items) before streaming the file."
        ]
      },
      {
        "id": "purchases-and-payment-information",
        "number": "13",
        "title": "Purchases and Payment Information",
        "paragraphs": [
          "When purchase records exist, HEAVEN stores order references, product IDs, prices, and payment status (pending, paid, refunded, or failed). Raw payment card numbers are not collected or stored by HEAVEN Cloud Store."
        ]
      },
      {
        "id": "data-sharing-and-third-party-services",
        "number": "14",
        "title": "Data Sharing and Third-Party Services",
        "paragraphs": [
          "We do not sell personal information. Data is processed only by infrastructure required to operate the store: Supabase (database, auth, Edge Functions), Google Drive (media and package storage), and Google/SMTP mail transport (delivering OTP emails)."
        ]
      },
      {
        "id": "data-security",
        "number": "15",
        "title": "Data Security",
        "paragraphs": [
          "Safeguards implemented in this platform include Row-Level Security policies, server-side role verification, HMAC-hashed single-use OTPs, resend cooldowns and attempt limits, mandatory Admin 2FA, and server-side proxy routes for Google Drive files.",
          "No online system can guarantee absolute security."
        ]
      },
      {
        "id": "data-retention",
        "number": "16",
        "title": "Data Retention",
        "paragraphs": [
          "Account profiles, preferences, wishlists, and download logs remain stored while your account is active or until you delete your account. Expired OTP records and operational records remain in the database until cleaned up by administrators."
        ]
      },
      {
        "id": "account-deletion-and-user-rights",
        "number": "17",
        "title": "Account Deletion and User Rights",
        "paragraphs": [
          "Signed-in non-admin users can permanently delete their account from Settings. Deleting your account removes your auth record and cascades removal of synced profile, settings, wishlist, and download rows.",
          "You may also submit a privacy or deletion inquiry via the Support page at /support."
        ]
      },
      {
        "id": "childrens-privacy",
        "number": "18",
        "title": "Children''s Privacy",
        "paragraphs": [
          "New accounts must meet the minimum age requirement stated in our Terms of Service (13 years by default, configurable by administrators). If you believe an ineligible child has registered, contact us through the Support page so we can review and remove the account."
        ]
      },
      {
        "id": "external-links",
        "number": "19",
        "title": "External Links",
        "paragraphs": [
          "If a listing or message references an external site, that destination is governed by its own policies and is outside HEAVEN Cloud Store''s control."
        ]
      },
      {
        "id": "privacy-policy-updates",
        "number": "20",
        "title": "Privacy Policy Updates",
        "paragraphs": [
          "Updates to this Privacy Policy will be published on this page with an updated version and Last Updated date."
        ]
      },
      {
        "id": "contact-information",
        "number": "21",
        "title": "Contact Information",
        "paragraphs": [
          "For privacy questions or data requests, visit the official HEAVEN Cloud Store Support page at /support."
        ]
      }
    ]
  }'::jsonb
)
on conflict (key) do nothing;

-- 7. Seed default honest FAQ items covering all 10 categories (only when table is empty)
insert into public.faq_items (category, question, answer, display_order, is_published)
select * from (values
  ('Getting Started', 'What is HEAVEN Cloud Store?', 'HEAVEN Cloud Store is a digital marketplace where you can browse apps, games, books, and digital assets without an account, and sign in with your email to manage downloads, wishlists, and account features.', 1, true),
  ('Getting Started', 'Do I need an account to browse the store?', 'No. All public catalog pages, product details, previews, search, categories, Terms of Service, Privacy Policy, Support, and FAQ are accessible without signing in.', 2, true),
  ('Accounts and Authentication', 'How do I sign in or create an account?', 'Open /auth and enter your email address. HEAVEN automatically detects whether you already have an account or are registering a new one and sends an 8-digit verification code to your email.', 3, true),
  ('Accounts and Authentication', 'Why do new users see Getting Started?', 'New accounts complete a one-time setup step asking for Full Name and Date of Birth after email verification. Existing users are never sent back to Getting Started after signing in again.', 4, true),
  ('Email OTP', 'How long is an 8-digit verification code valid?', 'Each 8-digit OTP expires after 5 minutes, can only be used once, and allows up to 5 verification attempts before requiring a new code.', 5, true),
  ('Email OTP', 'What if I did not receive the verification email?', 'Check your spam or junk folder and verify you entered the correct email address. After the resend cooldown finishes, you can request a fresh 8-digit code from the verification screen.', 6, true),
  ('Browsing Products', 'How can I find specific products or formats?', 'Use the Search page or category filter chips on Apps, Games, Books, and Assets to narrow results by category, pricing, format, platform, or sort order.', 7, true),
  ('Apps and Games', 'How do I know which platforms an app or game supports?', 'Each product detail page lists supported platforms, package formats, version details, file size, and system requirements under App & package info.', 8, true),
  ('Books and Digital Assets', 'Can I preview books or inspect asset details before downloading?', 'Listings include descriptions, format lists, page counts or polygon details when provided, screenshots, and reading previews where available.', 9, true),
  ('Downloads and Updates', 'Why am I asked to sign in before downloading?', 'When guest downloads are disabled in Store Settings—or when a product is paid—authentication is required before the backend streams the file.', 10, true),
  ('Downloads and Updates', 'How do I get newer versions of a product?', 'Check the product page for the current release version and changelog notes. Your signed-in download history shows the versions you previously downloaded.', 11, true),
  ('Purchases and Payments', 'How are paid products handled?', 'Paid listings require a verified purchase record attached to your account before downloads unlock. Automated online checkout is not enabled until a payment provider is configured.', 12, true),
  ('Security and Privacy', 'Are verification codes stored safely?', 'Yes. OTP codes are generated server-side, stored only as HMAC-SHA256 hashes, expire automatically, and are invalidated after a single successful use.', 13, true),
  ('Security and Privacy', 'How can I delete my account?', 'Signed-in non-admin users can permanently delete their account and synced library records from Settings under Privacy and Security.', 14, true),
  ('HEAVEN Cloud Store Support', 'How do I report a broken download, copyright concern, or account issue?', 'Submit a request through the public Support page (/support) with the matching category, subject, and details. All requests are stored securely for administrator review.', 15, true)
) as v(category, question, answer, display_order, is_published)
where not exists (select 1 from public.faq_items limit 1);
