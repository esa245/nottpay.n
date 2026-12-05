import type { Metadata, Viewport } from 'next';
import { Hind_Siliguri, Poppins } from 'next/font/google';
import './globals.css';

const hindSiliguri = Hind_Siliguri({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-hind',
  display: 'swap',
});

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-poppins',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'NOTTPAY',
  description: 'Global Mobile Recharge, Offers & Digital Wallet Platform',
  applicationName: 'NOTTPAY',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'NOTTPAY',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    title: 'NOTTPAY',
    description: 'Global Mobile Recharge, Offers & Digital Wallet Platform',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NOTTPAY',
    description: 'Global Mobile Recharge, Offers & Digital Wallet Platform',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#3500B8',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${hindSiliguri.variable} ${poppins.variable}`}>
      <body suppressHydrationWarning className="min-h-screen antialiased selection:bg-[var(--p)] selection:text-white">
        {children}
      </body>
    </html>
  );
}
