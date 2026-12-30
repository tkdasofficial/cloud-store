import type { Metadata, Viewport } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import '../index.css';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  applicationName: 'Cloud Store',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/cloud-store-icon.png',
    shortcut: '/cloud-store-icon.png',
    apple: '/cloud-store-icon.png',
  },
  appleWebApp: {
    capable: true,
    title: 'Cloud Store',
  },
  other: {
    'mobile-web-app-capable': 'yes',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${plusJakartaSans.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var raw=localStorage.getItem('heaven_store_settings_v1');var t=raw?(JSON.parse(raw)||{}).theme:'system';var dark=t==='dark'||((!t||t==='system')&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',Boolean(dark));}catch(e){}})();`,
          }}
        />
      </head>
      <body className="bg-white text-[#1D1D1F] dark:bg-black dark:text-[#F5F5F7] antialiased selection:bg-[#0071E3] selection:text-white dark:selection:bg-[#0A84FF] dark:selection:text-white">
        {children}
      </body>
    </html>
  );
}
